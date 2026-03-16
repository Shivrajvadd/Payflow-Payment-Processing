import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { v4 as uuidv4 } from 'uuid'
import PaymentForm from '../components/PaymentForm'
import StatusBadge from '../components/StatusBadge'
import { useSendPayment } from '../hooks/usePayments'
import axiosClient from '../api/axiosClient'

const INTERVAL_OPTIONS = [
  { label: '3s',  value: 3000 },
  { label: '5s',  value: 5000 },
  { label: '10s', value: 10000 },
  { label: '30s', value: 30000 },
]

export default function SendPaymentPage() {
  const navigate = useNavigate()
  const [submittedId, setSubmittedId]   = useState(null)
  const [apiError, setApiError]         = useState('')
  const [payment, setPayment]           = useState(null)
  const [polling, setPolling]           = useState(false)       // auto-poll on/off
  const [interval, setInterval_]        = useState(5000)        // poll interval ms
  const [fetching, setFetching]         = useState(false)
  const [lastChecked, setLastChecked]   = useState(null)
  const timerRef                        = useRef(null)
  const sendPayment                     = useSendPayment()

  const isDone = payment?.status === 'SUCCESS' || payment?.status === 'FAILED'

  async function fetchStatus(id) {
    if (fetching) return
    setFetching(true)
    try {
      const { data } = await axiosClient.get(`/payments/${id}`)
      setPayment(data)
      setLastChecked(new Date())
      if (data.status === 'SUCCESS' || data.status === 'FAILED') {
        stopPolling()
      }
    } catch {
      // silent — user can retry manually
    } finally {
      setFetching(false)
    }
  }

  function startPolling(id, ms) {
    stopPolling()
    timerRef.current = setInterval(() => fetchStatus(id), ms)
  }

  function stopPolling() {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  // React to auto-poll toggle
  useEffect(() => {
    if (!submittedId || isDone) return
    if (polling) {
      startPolling(submittedId, interval)
    } else {
      stopPolling()
    }
    return stopPolling
  }, [polling, interval, submittedId])

  // Stop polling when payment is done
  useEffect(() => {
    if (isDone) {
      setPolling(false)
      stopPolling()
    }
  }, [isDone])

  // Cleanup on unmount
  useEffect(() => () => stopPolling(), [])

  async function handleSubmit(formData) {
    setApiError('')
    const idempotencyKey = uuidv4()
    try {
      const result = await sendPayment.mutateAsync({
        idempotencyKey,
        payload: {
          receiverAccountNumber: formData.receiverAccountNumber,
          amount: parseFloat(formData.amount),
          currency: formData.currency
        }
      })
      setPayment(result)
      setSubmittedId(result.id)
      setLastChecked(new Date())
    } catch (err) {
      setApiError(err.response?.data?.error || 'Payment failed. Please try again.')
    }
  }

  if (submittedId) {
    return (
      <div className="max-w-lg mx-auto space-y-4">
        {/* Status card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">Payment Status</h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400 mb-1">Current status</p>
              {payment?.status
                ? <StatusBadge status={payment.status} />
                : <span className="text-sm text-gray-400">Unknown</span>}
            </div>
            {lastChecked && (
              <p className="text-xs text-gray-400">
                Checked: {lastChecked.toLocaleTimeString()}
              </p>
            )}
          </div>

          {payment && (
            <div className="text-sm text-gray-600 space-y-1">
              <p><span className="text-gray-400">Amount:</span> {payment.amount} {payment.currency}</p>
              <p><span className="text-gray-400">To:</span> {payment.receiverAccountNumber}</p>
              <p className="font-mono text-xs text-gray-400 break-all">ID: {payment.id}</p>
            </div>
          )}

          {payment?.failureReason && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{payment.failureReason}</p>
          )}

          {/* Manual poll button */}
          {!isDone && (
            <button
              onClick={() => fetchStatus(submittedId)}
              disabled={fetching}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 border border-indigo-300 text-indigo-700 rounded-lg hover:bg-indigo-50 disabled:opacity-50 transition text-sm font-medium"
            >
              <svg className={`w-4 h-4 ${fetching ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {fetching ? 'Checking…' : 'Check Status'}
            </button>
          )}
        </div>

        {/* Auto-poll control */}
        {!isDone && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-medium text-gray-700">Auto-Poll</p>
                <p className="text-xs text-gray-400">Automatically check status at interval</p>
              </div>
              <button
                onClick={() => setPolling(p => !p)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  polling ? 'bg-indigo-600' : 'bg-gray-200'
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  polling ? 'translate-x-6' : 'translate-x-1'
                }`} />
              </button>
            </div>
            {polling && (
              <div className="flex items-center gap-2">
                <p className="text-xs text-gray-500">Interval:</p>
                <div className="flex gap-1">
                  {INTERVAL_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setInterval_(opt.value)}
                      className={`px-2 py-1 text-xs rounded-md border transition ${
                        interval === opt.value
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-gray-400 animate-pulse ml-2">● polling</span>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        {isDone && (
          <div className="flex gap-3">
            <button
              onClick={() => { setSubmittedId(null); setPayment(null); setApiError(''); setPolling(false) }}
              className="flex-1 px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Send Another
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex-1 px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-6">Send Payment</h2>
        {apiError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">{apiError}</div>
        )}
        <PaymentForm onSubmit={handleSubmit} loading={sendPayment.isPending} />
      </div>
    </div>
  )
}
