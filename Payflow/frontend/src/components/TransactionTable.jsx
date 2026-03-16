import StatusBadge from './StatusBadge'

export default function TransactionTable({ payments, currentAccount }) {
  if (!payments || payments.length === 0) {
    return <p className="text-gray-500 text-sm text-center py-8">No transactions yet.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {['Type', 'Amount', 'Currency', 'From / To', 'Status', 'Date'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-100">
          {payments.map(p => {
            const isSender = p.senderAccountNumber === currentAccount
            return (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm">
                  <span className={`font-medium ${isSender ? 'text-red-600' : 'text-green-600'}`}>
                    {isSender ? 'Sent' : 'Received'}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm font-semibold">
                  <span className={isSender ? 'text-red-600' : 'text-green-600'}>
                    {isSender ? '-' : '+'}{Number(p.amount).toFixed(2)}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">{p.currency}</td>
                <td className="px-4 py-3 text-sm text-gray-600">
                  {isSender ? p.receiverAccountNumber : p.senderAccountNumber}
                </td>
                <td className="px-4 py-3 text-sm"><StatusBadge status={p.status} /></td>
                <td className="px-4 py-3 text-sm text-gray-500">
                  {new Date(p.createdAt).toLocaleString()}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
