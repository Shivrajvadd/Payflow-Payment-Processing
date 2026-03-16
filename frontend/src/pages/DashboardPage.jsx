import { Link } from 'react-router-dom'
import { useAccount } from '../hooks/useAccount'
import { usePayments } from '../hooks/usePayments'
import TransactionTable from '../components/TransactionTable'

export default function DashboardPage() {
  const { data: account, isLoading: loadingAccount } = useAccount()
  const { data: paymentsPage, isLoading: loadingPayments } = usePayments(0, 5)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <p className="text-sm text-gray-500">Account Number</p>
          {loadingAccount ? (
            <div className="h-6 bg-gray-200 animate-pulse rounded mt-1" />
          ) : (
            <p className="text-lg font-semibold text-gray-800 mt-1">{account?.accountNumber}</p>
          )}
        </div>
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <p className="text-sm text-gray-500">Balance</p>
          {loadingAccount ? (
            <div className="h-6 bg-gray-200 animate-pulse rounded mt-1" />
          ) : (
            <p className="text-2xl font-bold text-indigo-700 mt-1">
              {Number(account?.balance).toLocaleString('en-US', { style: 'currency', currency: account?.currency || 'USD' })}
            </p>
          )}
        </div>
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 flex items-center justify-center">
          <Link
            to="/send"
            className="w-full text-center bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition font-medium"
          >
            Send Payment
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-800">Recent Transactions</h2>
          <Link to="/history" className="text-sm text-indigo-600 hover:underline">View all</Link>
        </div>
        <div className="p-4">
          {loadingPayments ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-8 bg-gray-100 animate-pulse rounded" />)}
            </div>
          ) : (
            <TransactionTable
              payments={paymentsPage?.content || []}
              currentAccount={account?.accountNumber}
            />
          )}
        </div>
      </div>
    </div>
  )
}
