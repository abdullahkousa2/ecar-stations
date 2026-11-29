import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from './api'
import { useAuth } from '../providers/AuthProvider'

/**
 * Active charging sessions, polled every 5 s (the simulator ticks every 10 s).
 * Shared by the Overview and the sidebar's live widget — one request serves both.
 */
export function useActiveSessions() {
  const { can } = useAuth()
  const query = useQuery({
    queryKey: ['sessions', 'active'],
    queryFn: () => unwrap(api.get('/admin/charging-sessions', { params: { status: 'active' } })),
    enabled: can('sessions.view'),
    refetchInterval: 5_000,
  })
  const list = query.data?.charging_sessions?.data ?? []
  const totalKw = list.reduce((sum, s) => sum + Number(s.charging_power_kw || 0), 0)
  return { ...query, list, count: query.data?.charging_sessions?.total ?? list.length, totalKw }
}

export function useDashboard() {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => unwrap(api.get('/admin/dashboard')),
    enabled: can('reports.view'),
    refetchInterval: 30_000,
  })
}
