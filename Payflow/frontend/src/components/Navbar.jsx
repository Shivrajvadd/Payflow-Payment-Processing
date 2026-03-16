import { Link, useNavigate } from 'react-router-dom'

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}') } catch { return {} }
}

export default function Navbar() {
  const navigate = useNavigate()
  const user = getUser()
  const isAdmin = user.role === 'ROLE_ADMIN'

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  return (
    <nav className="bg-indigo-700 shadow">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to={isAdmin ? '/admin' : '/'} className="text-white font-bold text-xl tracking-tight">
            PayFlow
          </Link>

          {isAdmin ? (
            <>
              <Link to="/admin" className="text-indigo-200 hover:text-white text-sm">Overview</Link>
              <Link to="/admin/payments" className="text-indigo-200 hover:text-white text-sm">Payments</Link>
              <Link to="/admin/users" className="text-indigo-200 hover:text-white text-sm">Users</Link>
            </>
          ) : (
            <>
              <Link to="/" className="text-indigo-200 hover:text-white text-sm">Dashboard</Link>
              <Link to="/send" className="text-indigo-200 hover:text-white text-sm">Send</Link>
              <Link to="/history" className="text-indigo-200 hover:text-white text-sm">History</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          {isAdmin && (
            <span className="bg-purple-500 text-white text-xs px-2 py-0.5 rounded-full font-medium">Admin</span>
          )}
          <span className="text-indigo-200 text-sm">{user.fullName || user.email}</span>
          <button onClick={logout} className="text-indigo-200 hover:text-white text-sm underline">Logout</button>
        </div>
      </div>
    </nav>
  )
}
