import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getMyOrders } from '../api/client'
import { money } from '../utils/format'

export default function MyOrders() {
  const location = useLocation()
  const [state, setState] = useState({ status: 'loading', orders: [] })

  useEffect(() => {
    getMyOrders()
      .then((orders) => setState({ status: 'ready', orders }))
      .catch(() => setState({ status: 'error', orders: [] }))
  }, [])

  return (
    <div className="page">
      <h1>My orders</h1>
      {location.state?.placed && <p role="status" className="success">Thanks! Your order has been placed.</p>}
      {state.status === 'loading' && <p className="empty-state">Loading...</p>}
      {state.status === 'error' && <p className="empty-state">Couldn't load your orders. Is the server running?</p>}
      {state.status === 'ready' && state.orders.length === 0 && (
        <p className="empty-state">No orders yet. <Link className="inline-link" to="/">Start shopping</Link></p>
      )}
      <ul className="row-list">
        {state.orders.map((o) => (
          <li key={o.id} className="row-item order">
            <div>
              <strong>Order #{o.id}</strong>
              <div className="card-meta">{new Date(o.createdAt).toLocaleString()} · ship to {o.shippingName}</div>
              <ul className="summary">
                {o.items.map((i) => (
                  <li key={i.productId}>{i.quantity} × {i.name} <span>{money(i.unitPrice * i.quantity)}</span></li>
                ))}
              </ul>
            </div>
            <strong>{money(o.total)}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}
