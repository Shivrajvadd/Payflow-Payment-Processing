import { useState } from 'react'
import { useAdminPayments, useAdminPayment } from '../hooks/useAdmin'
import { useQueryClient } from '@tanstack/react-query'
import StatusBadge from '../components/StatusBadge'

function PaymentDetailModal({ id, onClose }) {
  const { data, isLoading, refetch, isFetching } = useAdminPayment(id)

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">Payment Detail</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold">×</button>
        </div>
        {isLoading ? (
          <div className="space-y-2 animate-pulse">
            {[1,2,3,4].map(i => <div key={i} className="h-5 bg-gray-100 rounded" />)}
          </div>
        ) : data ? (
          <div className="space-y-2 text-sm">
            <Row label="ID" value={<span className="font-mono text-xs break-all">{data.id}</span>} />
            <Row label="Status" value={<StatusBadge status={data.status} />} />
            <Row label="Amount" value={`${data.amount} ${data.currency}`} />
            <Row label="From" value={data.senderAccountNumber} />
            <Row label="To" value={data.receiverAccountNumber} />
            <Row label="Idempotency Key" value={<span className="font-mono text-xs break-all">{data.idempotencyKey}</span>} />
            {data.failureReason && <Row label="Failure Reason" value={<span className="text-red-600">{data.failureReason}</span>} />}
            <Row label="Created" value={new Date(data.createdAt).toLocaleString()} />
            <Row label="Updated" value={new Date(data.updatedAt).toLocaleString()} />
          </div>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1 px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            <svg className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {isFetching ? 'Refreshing…' : 'Refresh Status'}
          </button>
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-500 shrink-0 w-36">{label}</span>
      <span className="text-gray-800 text-right">{value}</span>
    </div>
  )
}

export default function AdminPaymentsPage() {
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const { data: paymentsPage, isLoading, isFetching, refetch } = useAdminPayments(page, 20)
  const queryClient = useQueryClient()

  function refreshAll() {
    queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] })
  }

  const totalPages = paymentsPage?.totalPages || 1

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">All Payments</h2>
        <button
          onClick={refreshAll}
          disabled={isFetching}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          <svg className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
        {isLoading ? (
          <div className="p-8 space-y-2">
            {[1,2,3,4,5].map(i => <div key={i} className="h-8 bg-gray-100 animate-pulse rounded" />)}
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {['ID', 'From', 'To', 'Amount', 'Status', 'Created', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {(paymentsPage?.content || []).map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-xs font-mono text-gray-500">{p.id.slice(0, 8)}…</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{p.senderAccountNumber}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{p.receiverAccountNumber}</td>
                  <td className="px-4 py-3 text-sm font-medium">{Number(p.amount).toFixed(2)} {p.currency}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-sm text-gray-500">{new Date(p.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelectedId(p.id)}
                      className="text-indigo-600 hover:underline text-sm"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-gray-500">
            Page {page + 1} of {totalPages} · {paymentsPage?.totalElements} total
          </p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => p - 1)} disabled={page === 0}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40">
              Previous
            </button>
            <button onClick={() => setPage(p => p + 1)} disabled={page >= totalPages - 1}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}

      {selectedId && (
        <PaymentDetailModal id={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  )
}
