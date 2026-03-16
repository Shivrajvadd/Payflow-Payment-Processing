import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axiosClient from '../api/axiosClient'

export function usePayments(page = 0, size = 20) {
  return useQuery({
    queryKey: ['payments', page, size],
    queryFn: () => axiosClient.get(`/payments?page=${page}&size=${size}`).then(r => r.data),
    staleTime: 30_000
  })
}

export function usePayment(id) {
  return useQuery({
    queryKey: ['payment', id],
    queryFn: () => axiosClient.get(`/payments/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 0,
    refetchInterval: (data) => {
      if (!data) return 3000
      return data.status === 'PENDING' || data.status === 'PROCESSING' ? 3000 : false
    }
  })
}

export function useSendPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ idempotencyKey, payload }) =>
      axiosClient.post('/payments', payload, {
        headers: { 'X-Idempotency-Key': idempotencyKey }
      }).then(r => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['account'] })
    }
  })
}
