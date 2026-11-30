import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getProduct } from '../api/client'
import { useCart } from '../context/cart-context'
import { money } from '../utils/format'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { add } = useCart()
  // Results are tagged with the id they belong to, so a stale response is ignored.
  const [result, setResult] = useState({ id: null, product: null, error: '' })
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let live = true
    getProduct(id)
      .then((product) => live && setResult({ id, product, error: '' }))
      .catch((err) => live && setResult({ id, product: null, error: err.message }))
    return () => {
      live = false
    }
  }, [id])

  if (result.id !== id) return <div className="page"><p className="empty-state">Loading...</p></div>
  if (result.error) return <div className="page"><p className="empty-state">{result.error}</p></div>

  const p = result.product
  const maxQty = Math.min(p.stock, 20)

  const handleAdd = () => {
    add(p, quantity)
    setAdded(true)
  }

  return (
    <div className="page">
      <button className="back-link" onClick={() => navigate(-1)}>← Back</button>
      <div className="detail">
        <div className="product-art product-art-large" aria-hidden="true">{p.emoji}</div>
        <div>
          <span className="category-tag">{p.category}</span>
          <h1>{p.name}</h1>
          <p>★ {p.rating.toFixed(1)}</p>
          <p className="price">{money(p.price)}</p>
          <p>{p.description}</p>
          {p.stock === 0 ? (
            <p className="out-of-stock">Out of stock</p>
          ) : (
            <div className="stack-form">
              <label>
                Quantity
                <select value={quantity} onChange={(e) => { setQuantity(Number(e.target.value)); setAdded(false) }}>
                  {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button className="btn btn-primary" onClick={handleAdd}>Add to cart</button>
              {added && <p role="status">Added to your cart. <a className="inline-link" href="/cart" onClick={(e) => { e.preventDefault(); navigate('/cart') }}>View cart</a></p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
