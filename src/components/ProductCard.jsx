import { Link } from 'react-router-dom'
import { money } from '../utils/format'

export default function ProductCard({ product }) {
  return (
    <Link to={`/product/${product.id}`} className="card">
      <div className="product-art" aria-hidden="true">{product.emoji}</div>
      <div className="card-body">
        <span className="category-tag">{product.category}</span>
        <h2>{product.name}</h2>
        <p className="card-meta">
          ★ {product.rating.toFixed(1)} · <strong>{money(product.price)}</strong>
        </p>
        {product.stock === 0 && <p className="card-meta out-of-stock">Out of stock</p>}
        {product.stock > 0 && product.stock <= 10 && <p className="card-meta low-stock">Only {product.stock} left</p>}
      </div>
    </Link>
  )
}
