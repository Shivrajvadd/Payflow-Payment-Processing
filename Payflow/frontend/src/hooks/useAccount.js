import { useQuery } from '@tanstack/react-query'
import axiosClient from '../api/axiosClient'

export function useAccount() {
  return useQuery({
    queryKey: ['account'],
    queryFn: () => axiosClient.get('/accounts/me').then(r => r.data),
    staleTime: 30_000
  })
}
