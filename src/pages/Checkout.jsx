import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createOrder } from '../api/client'
import { useSession } from '../lib/auth-client'
import { useCart } from '../context/cart-context'
import { money } from '../utils/format'

export default function Checkout() {
  const { lines, subtotal, clear } = useCart()
  const { data: session } = useSession()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (lines.length === 0) {
    return (
      <div className="page">
        <p className="empty-state">Your cart is empty. <Link className="inline-link" to="/">Browse products</Link></p>
      </div>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await createOrder({
        items: lines.map((l) => ({ productId: l.id, quantity: l.quantity })),
        shippingName: name || session?.user?.name || '',
        shippingAddress: address,
      })
      clear()
      navigate('/orders', { replace: true, state: { placed: true } })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page auth-page">
      <h1>Checkout</h1>
      <ul className="summary">
        {lines.map((l) => (
          <li key={l.id}>{l.quantity} × {l.name} <span>{money(l.price * l.quantity)}</span></li>
        ))}
      </ul>
      <p className="cart-total">Total: <strong>{money(subtotal)}</strong></p>
      <form onSubmit={handleSubmit} className="stack-form">
        <label>
          Name for delivery
          <input value={name} placeholder={session?.user?.name || ''} maxLength={100} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Delivery address
          <input required value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-wide" disabled={submitting}>
          {submitting ? 'Placing order...' : 'Place order'}
        </button>
        <p className="card-meta">No payment is taken in this version.</p>
      </form>
    </div>
  )
}
