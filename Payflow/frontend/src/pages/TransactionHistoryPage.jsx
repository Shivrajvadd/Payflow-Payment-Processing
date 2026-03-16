import { useState } from 'react'
import { useAccount } from '../hooks/useAccount'
import { usePayments } from '../hooks/usePayments'
import TransactionTable from '../components/TransactionTable'

export default function TransactionHistoryPage() {
  const [page, setPage] = useState(0)
  const { data: account } = useAccount()
  const { data: paymentsPage, isLoading } = usePayments(page, 20)

  const totalPages = paymentsPage?.totalPages || 1

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Transaction History</h2>
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        {isLoading ? (
          <div className="p-8 space-y-2">
            {[1,2,3,4,5].map(i => <div key={i} className="h-8 bg-gray-100 animate-pulse rounded" />)}
          </div>
        ) : (
          <TransactionTable
            payments={paymentsPage?.content || []}
            currentAccount={account?.accountNumber}
          />
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-gray-500">
            Page {page + 1} of {totalPages} · {paymentsPage?.totalElements} total
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => p - 1)}
              disabled={page === 0}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={page >= totalPages - 1}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
