import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../middleware/requireAuth.js'

export const ordersRouter = Router()
ordersRouter.use(requireAuth)

const MAX_LINES = 50
const MAX_QTY = 20

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

// Body: { items: [{ productId, quantity }], shippingName, shippingAddress }
// Prices and totals come from the DB, never from the client.
function parseBody(body) {
  const items = body?.items
  if (!Array.isArray(items) || items.length === 0) throw httpError(400, 'Your cart is empty')
  if (items.length > MAX_LINES) throw httpError(400, 'Too many items in one order')

  const merged = new Map()
  for (const it of items) {
    if (typeof it?.productId !== 'string' || !it.productId) throw httpError(400, 'Invalid product')
    if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > MAX_QTY) {
      throw httpError(400, `Quantity must be a whole number from 1 to ${MAX_QTY}`)
    }
    merged.set(it.productId, (merged.get(it.productId) || 0) + it.quantity)
  }
  for (const q of merged.values()) if (q > MAX_QTY) throw httpError(400, `At most ${MAX_QTY} of one item per order`)

  const name = typeof body.shippingName === 'string' ? body.shippingName.trim() : ''
  const address = typeof body.shippingAddress === 'string' ? body.shippingAddress.trim() : ''
  if (!name || name.length > 100) throw httpError(400, 'Enter the name for delivery (max 100 characters)')
  if (!address || address.length > 300) throw httpError(400, 'Enter a delivery address (max 300 characters)')

  return { lines: [...merged.entries()].sort(([a], [b]) => (a < b ? -1 : 1)), name, address }
}

ordersRouter.post('/', async (req, res, next) => {
  let parsed
  try {
    parsed = parseBody(req.body)
  } catch (err) {
    return err.status ? res.status(err.status).json({ error: err.message }) : next(err)
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const ids = parsed.lines.map(([id]) => id)
    const { rows: found } = await client.query('SELECT id, name, price FROM products WHERE id = ANY($1)', [ids])
    const byId = new Map(found.map((p) => [p.id, p]))

    let totalCents = 0
    const lines = []
    for (const [id, qty] of parsed.lines) {
      const p = byId.get(id)
      if (!p) throw httpError(404, 'A product in your cart no longer exists')
      // Atomic guard: only decrements if enough stock remains, even under concurrent orders.
      const upd = await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1', [qty, id])
      if (upd.rowCount === 0) throw httpError(409, `Not enough stock for ${p.name}`)
      const unitCents = Math.round(Number(p.price) * 100)
      totalCents += unitCents * qty
      lines.push({ id, name: p.name, unitPrice: unitCents / 100, qty })
    }

    const { rows } = await client.query(
      `INSERT INTO orders (user_id, total, shipping_name, shipping_address)
       VALUES ($1,$2,$3,$4) RETURNING id`,
      [req.user.id, totalCents / 100, parsed.name, parsed.address]
    )
    const orderId = rows[0].id
    for (const l of lines) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, name, unit_price, quantity) VALUES ($1,$2,$3,$4,$5)',
        [orderId, l.id, l.name, l.unitPrice, l.qty]
      )
    }
    await client.query('COMMIT')
    res.status(201).json({ orderId, total: totalCents / 100 })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err.status) return res.status(err.status).json({ error: err.message })
    next(err)
  } finally {
    client.release()
  }
})

ordersRouter.get('/mine', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.total, o.shipping_name, o.shipping_address,
              to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
              COALESCE(json_agg(json_build_object(
                'productId', i.product_id, 'name', i.name,
                'unitPrice', i.unit_price, 'quantity', i.quantity) ORDER BY i.id)
                FILTER (WHERE i.id IS NOT NULL), '[]') AS items
       FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id ORDER BY o.created_at DESC, o.id DESC`,
      [req.user.id]
    )
    res.json(
      rows.map((r) => ({
        id: r.id,
        total: Number(r.total),
        shippingName: r.shipping_name,
        shippingAddress: r.shipping_address,
        createdAt: r.created_at,
        items: r.items.map((i) => ({ ...i, unitPrice: Number(i.unitPrice) })),
      }))
    )
  } catch (err) {
    next(err)
  }
})
