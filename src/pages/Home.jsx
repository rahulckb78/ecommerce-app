import { useEffect, useMemo, useState } from 'react'
import ProductCard from '../components/ProductCard'
import { getProducts } from '../api/client'

export default function Home() {
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')

  useEffect(() => {
    getProducts()
      .then((data) => {
        setProducts(data)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  const categories = useMemo(() => ['All', ...new Set(products.map((p) => p.category))], [products])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter(
      (p) => (category === 'All' || p.category === category) && p.name.toLowerCase().includes(q)
    )
  }, [products, category, search])

  return (
    <div className="page">
      <div className="hero">
        <h1>Playwright App</h1>
        <p>Everyday electronics, delivered.</p>
      </div>

      <div className="toolbar">
        <input
          type="text"
          placeholder="Search products..."
          aria-label="Search products"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="pills">
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`pill ${category === c ? 'pill-active' : ''}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {status === 'loading' && <p className="empty-state">Loading...</p>}
      {status === 'error' && <p className="empty-state">Couldn't load products. Is the server running?</p>}
      {status === 'ready' && filtered.length === 0 && <p className="empty-state">No products match your search.</p>}
      {status === 'ready' && filtered.length > 0 && (
        <div className="grid">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
