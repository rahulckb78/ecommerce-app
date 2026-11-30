import { Link, NavLink, useNavigate } from 'react-router-dom'
import { signOut, useSession } from '../lib/auth-client'
import { useCart } from '../context/cart-context'

export default function Navbar() {
  const { data: session } = useSession()
  const navigate = useNavigate()
  const { count } = useCart()

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          Playwright App
        </Link>
        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
            Products
          </NavLink>
          <NavLink to="/orders" className={({ isActive }) => (isActive ? 'active' : '')}>
            My orders
          </NavLink>
          <NavLink to="/cart" className={({ isActive }) => (isActive ? 'active' : '')}>
            Cart{count > 0 ? ` (${count})` : ''}
          </NavLink>
          {session ? (
            <>
              <span className="nav-user">{session.user.name || session.user.email}</span>
              <button onClick={handleSignOut} className="btn btn-small btn-secondary">
                Sign out
              </button>
            </>
          ) : (
            <Link to="/sign-in" className="btn btn-small btn-secondary">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
