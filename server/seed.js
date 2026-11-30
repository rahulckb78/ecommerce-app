import { pool } from './db.js'
import { products } from './data/products.js'

// Upsert by stable id, so re-seeding updates the catalog instead of failing or duplicating.
// Stock is reset to the seed value on every run; do not run this against a live store with real orders.
async function seed() {
  for (const p of products) {
    await pool.query(
      `INSERT INTO products (id, name, category, description, emoji, price, rating, stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET
         name=EXCLUDED.name, category=EXCLUDED.category, description=EXCLUDED.description,
         emoji=EXCLUDED.emoji, price=EXCLUDED.price, rating=EXCLUDED.rating, stock=EXCLUDED.stock`,
      [p.id, p.name, p.category, p.description, p.emoji, p.price, p.rating, p.stock]
    )
  }
  console.log(`Seeded ${products.length} products.`)
  await pool.end()
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
