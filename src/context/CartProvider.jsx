import { useEffect, useMemo, useReducer } from 'react'
import { loadFromStorage, saveToStorage } from '../utils/storage'
import { CartContext } from './cart-context'

const KEY = 'playwrigt-app-cart'
const MAX_QTY = 20

// Lines are display snapshots; the server re-reads prices and stock when the order is placed.
function reducer(lines, action) {
  switch (action.type) {
    case 'add': {
      const { product, quantity = 1 } = action
      const cap = Math.min(product.stock, MAX_QTY)
      const existing = lines.find((l) => l.id === product.id)
      if (existing) {
        return lines.map((l) => (l.id === product.id ? { ...l, stock: product.stock, quantity: Math.min(l.quantity + quantity, cap) } : l))
      }
      if (cap < 1) return lines
      return [...lines, { id: product.id, name: product.name, emoji: product.emoji, price: product.price, stock: product.stock, quantity: Math.min(quantity, cap) }]
    }
    case 'set':
      return lines.map((l) => (l.id === action.id ? { ...l, quantity: Math.max(1, Math.min(action.quantity, l.stock, MAX_QTY)) } : l))
    case 'remove':
      return lines.filter((l) => l.id !== action.id)
    case 'clear':
      return []
    default:
      return lines
  }
}

function init() {
  const saved = loadFromStorage(KEY, [])
  return Array.isArray(saved)
    ? saved.filter((l) => l && typeof l.id === 'string' && Number.isInteger(l.quantity) && l.quantity > 0 && typeof l.price === 'number')
    : []
}

export function CartProvider({ children }) {
  const [lines, dispatch] = useReducer(reducer, undefined, init)

  useEffect(() => saveToStorage(KEY, lines), [lines])

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0) / 100,
      add: (product, quantity) => dispatch({ type: 'add', product, quantity }),
      setQuantity: (id, quantity) => dispatch({ type: 'set', id, quantity }),
      remove: (id) => dispatch({ type: 'remove', id }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [lines]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
