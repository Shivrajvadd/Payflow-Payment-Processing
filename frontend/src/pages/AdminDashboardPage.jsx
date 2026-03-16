import { useAdminStats } from '../hooks/useAdmin'
import { useQueryClient } from '@tanstack/react-query'

function StatCard({ label, value, color = 'text-gray-800', sub }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value ?? '—'}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

export default function AdminDashboardPage() {
  const { data: stats, isLoading, dataUpdatedAt } = useAdminStats()
  const queryClient = useQueryClient()

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] })
  }

  const successRate = stats && stats.totalPayments > 0
    ? ((stats.successPayments / stats.totalPayments) * 100).toFixed(1)
    : null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">Admin Dashboard</h2>
        <div className="flex items-center gap-3">
          {dataUpdatedAt > 0 && (
            <span className="text-xs text-gray-400">
              Last updated: {new Date(dataUpdatedAt).toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={refresh}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            <svg className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh Stats
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Payments" value={stats?.totalPayments} />
        <StatCard label="Successful" value={stats?.successPayments} color="text-green-600" />
        <StatCard label="Failed" value={stats?.failedPayments} color="text-red-600" />
        <StatCard label="Pending / Processing"
          value={stats ? (stats.pendingPayments + stats.processingPayments) : null}
          color="text-yellow-600" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard
          label="Total Volume (SUCCESS)"
          value={stats ? `$${Number(stats.totalVolume).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : null}
          color="text-indigo-700"
        />
        <StatCard label="Total Users" value={stats?.totalUsers} />
        <StatCard
          label="Success Rate"
          value={successRate ? `${successRate}%` : null}
          color={successRate >= 90 ? 'text-green-600' : 'text-orange-500'}
          sub={stats ? `${stats.successPayments} of ${stats.totalPayments} payments` : null}
        />
      </div>

      {isLoading && (
        <div className="text-center text-sm text-gray-400 animate-pulse py-4">Loading stats...</div>
      )}
    </div>
  )
}
