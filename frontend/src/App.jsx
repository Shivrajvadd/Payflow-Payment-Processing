import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SendPaymentPage from './pages/SendPaymentPage'
import TransactionHistoryPage from './pages/TransactionHistoryPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AdminPaymentsPage from './pages/AdminPaymentsPage'
import AdminUsersPage from './pages/AdminUsersPage'
import Navbar from './components/Navbar'

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}') } catch { return {} }
}

function PrivateRoute({ children }) {
  return localStorage.getItem('token') ? children : <Navigate to="/login" replace />
}

function AdminRoute({ children }) {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  // role is stored in localStorage after login
  const user = getUser()
  if (user.role !== 'ROLE_ADMIN') return <Navigate to="/" replace />
  return children
}

function Layout({ children }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Regular user routes */}
        <Route path="/" element={<PrivateRoute><Layout><DashboardPage /></Layout></PrivateRoute>} />
        <Route path="/send" element={<PrivateRoute><Layout><SendPaymentPage /></Layout></PrivateRoute>} />
        <Route path="/history" element={<PrivateRoute><Layout><TransactionHistoryPage /></Layout></PrivateRoute>} />

        {/* Admin routes */}
        <Route path="/admin" element={<AdminRoute><Layout><AdminDashboardPage /></Layout></AdminRoute>} />
        <Route path="/admin/payments" element={<AdminRoute><Layout><AdminPaymentsPage /></Layout></AdminRoute>} />
        <Route path="/admin/users" element={<AdminRoute><Layout><AdminUsersPage /></Layout></AdminRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
