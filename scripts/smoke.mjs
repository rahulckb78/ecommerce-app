// End-to-end smoke test against a RUNNING server (npm run dev, or a deployed URL).
//   npm run smoke                       -> http://localhost:3001
//   BASE_URL=https://app.onrender.com npm run smoke
// Creates a throwaway user, places an order, proves stock/validation rules, and lists it.
import 'dotenv/config'

const BASE = (process.env.BASE_URL || `http://localhost:${process.env.PORT || 3001}`).replace(/\/$/, '')
const ORIGIN = process.env.CLIENT_URL || BASE
let cookie = ''
let failures = 0

function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`)
  if (!ok) failures++
}

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Origin: ORIGIN, // mirror a browser: send the trusted origin
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const setCookie = res.headers.getSetCookie?.() ?? []
  if (setCookie.length) cookie = setCookie.map((c) => c.split(';')[0]).join('; ')
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

const health = await call('/api/health')
check('health endpoint', health.status === 200, JSON.stringify(health))

const list = await call('/api/products')
check('list products', list.status === 200 && Array.isArray(list.data) && list.data.length > 0, JSON.stringify(list).slice(0, 200))
const inStock = list.data?.find((p) => p.stock >= 2)
const outOfStock = list.data?.find((p) => p.stock === 0)

const one = await call(`/api/products/${inStock?.id}`)
check('product detail', one.status === 200 && one.data?.id === inStock?.id)
const missing = await call('/api/products/does-not-exist')
check('unknown product 404', missing.status === 404, `status ${missing.status}`)

const anon = await call('/api/orders/mine')
check('protected route rejects anonymous', anon.status === 401, `status ${anon.status}`)
const anonOrder = await call('/api/orders', { method: 'POST', body: {} })
check('anonymous order rejected', anonOrder.status === 401, `status ${anonOrder.status}`)

const email = `smoke+${Date.now()}@example.com`
const signUp = await call('/api/auth/sign-up/email', {
  method: 'POST',
  body: { name: 'Smoke Test', email, password: 'smoke-test-pass-1' },
})
check('sign up', signUp.status === 200 && cookie.includes('session'), JSON.stringify(signUp))

const ship = { shippingName: 'Smoke Test', shippingAddress: '1 Test Street' }
const empty = await call('/api/orders', { method: 'POST', body: { ...ship, items: [] } })
check('empty cart rejected with 400', empty.status === 400, JSON.stringify(empty))
const badQty = await call('/api/orders', { method: 'POST', body: { ...ship, items: [{ productId: inStock?.id, quantity: 0 }] } })
check('zero quantity rejected with 400', badQty.status === 400, JSON.stringify(badQty))
const noAddr = await call('/api/orders', { method: 'POST', body: { shippingName: 'x', items: [{ productId: inStock?.id, quantity: 1 }] } })
check('missing address rejected with 400', noAddr.status === 400, JSON.stringify(noAddr))
const ghost = await call('/api/orders', { method: 'POST', body: { ...ship, items: [{ productId: 'nope', quantity: 1 }] } })
check('unknown product rejected with 404', ghost.status === 404, JSON.stringify(ghost))
if (outOfStock) {
  const oos = await call('/api/orders', { method: 'POST', body: { ...ship, items: [{ productId: outOfStock.id, quantity: 1 }] } })
  check('out-of-stock rejected with 409', oos.status === 409, JSON.stringify(oos))
}

// The client sends a price; the server must ignore it and charge the DB price.
const placed = await call('/api/orders', {
  method: 'POST',
  body: { ...ship, items: [{ productId: inStock?.id, quantity: 2, price: 0.01 }] },
})
const expected = Math.round(inStock?.price * 100 * 2) / 100
check('order placed at DB price', placed.status === 201 && placed.data?.total === expected, `${JSON.stringify(placed)} expected total ${expected}`)

const after = await call(`/api/products/${inStock?.id}`)
check('stock decremented by 2', after.data?.stock === inStock?.stock - 2, `${after.data?.stock} vs ${inStock?.stock - 2}`)

// Overselling: ask for more than remains. Must 409 and leave stock untouched.
const over = await call('/api/orders', { method: 'POST', body: { ...ship, items: [{ productId: inStock?.id, quantity: 20 }] } })
const afterOver = await call(`/api/products/${inStock?.id}`)
const overExpected = inStock?.stock - 2 < 20 ? 409 : 201
check(`oversell handled (${overExpected})`, over.status === overExpected, JSON.stringify(over))
if (overExpected === 409) check('failed order leaves stock unchanged', afterOver.data?.stock === inStock?.stock - 2)

const mine = await call('/api/orders/mine')
const found = mine.data?.find((o) => o.id === placed.data?.orderId)
check('my orders lists it with line snapshot', !!found && found.items?.[0]?.quantity === 2 && found.items[0].unitPrice === inStock?.price, JSON.stringify(mine).slice(0, 300))

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
