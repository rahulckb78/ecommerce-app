import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/cart-context'
import { money } from '../utils/format'

export default function Cart() {
  const { lines, subtotal, setQuantity, remove } = useCart()
  const navigate = useNavigate()

  if (lines.length === 0) {
    return (
      <div className="page">
        <h1>Your cart</h1>
        <p className="empty-state">Your cart is empty. <Link className="inline-link" to="/">Browse products</Link></p>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>Your cart</h1>
      <ul className="row-list">
        {lines.map((l) => (
          <li key={l.id} className="row-item">
            <div>
              <strong>{l.emoji} {l.name}</strong>
              <div className="card-meta">{money(l.price)} each</div>
            </div>
            <div className="line-actions">
              <select
                aria-label={`Quantity for ${l.name}`}
                value={l.quantity}
                onChange={(e) => setQuantity(l.id, Number(e.target.value))}
              >
                {Array.from({ length: Math.min(l.stock, 20) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <strong>{money(l.price * l.quantity)}</strong>
              <button className="btn btn-small btn-secondary" onClick={() => remove(l.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="cart-total">Subtotal: <strong>{money(subtotal)}</strong></p>
      <button className="btn btn-primary" onClick={() => navigate('/checkout')}>Checkout</button>
    </div>
  )
}
