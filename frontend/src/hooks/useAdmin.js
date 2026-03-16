import { useQuery } from '@tanstack/react-query'
import axiosClient from '../api/axiosClient'

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => axiosClient.get('/admin/stats').then(r => r.data),
    staleTime: 15_000
  })
}

export function useAdminPayments(page = 0, size = 20) {
  return useQuery({
    queryKey: ['admin', 'payments', page, size],
    queryFn: () => axiosClient.get(`/admin/payments?page=${page}&size=${size}&sort=createdAt,desc`).then(r => r.data),
    staleTime: 0
  })
}

export function useAdminPayment(id) {
  return useQuery({
    queryKey: ['admin', 'payment', id],
    queryFn: () => axiosClient.get(`/admin/payments/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 0
  })
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => axiosClient.get('/admin/users').then(r => r.data),
    staleTime: 30_000
  })
}
