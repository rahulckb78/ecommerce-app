import { Router } from 'express'
import { pool } from '../db.js'

export const productsRouter = Router()

// price/rating come back from pg as strings (NUMERIC): convert here.
export function toProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    emoji: row.emoji,
    price: Number(row.price),
    rating: Number(row.rating),
    stock: row.stock,
  }
}

productsRouter.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY category, name')
    res.json(rows.map(toProduct))
  } catch (err) {
    next(err)
  }
})

productsRouter.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE id = $1', [req.params.id])
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' })
    res.json(toProduct(rows[0]))
  } catch (err) {
    next(err)
  }
})
