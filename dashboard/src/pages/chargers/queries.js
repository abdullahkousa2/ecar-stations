import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../../lib/api'
import { useAuth } from '../../providers/AuthProvider'

export const useChargingTypes = () => {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['charging-types'],
    queryFn: () => unwrap(api.get('/admin/charging-types')).then((d) => d.charging_types),
    enabled: can('chargers.view'),
    staleTime: Infinity,
  })
}

export const useConnectors = () => {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['connectors'],
    queryFn: () => unwrap(api.get('/admin/connectors')).then((d) => d.connectors),
    enabled: can('chargers.view'),
  })
}

/** Station names for pickers/filters (first page is plenty for this network). */
export const useStationOptions = () => {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['stations', 'options'],
    queryFn: () => unwrap(api.get('/admin/stations')).then((d) => d.stations.data),
    enabled: can('stations.view'),
  })
}

/** Every charger (all pages) — for network summaries and the reservations schedule. */
export const useAllChargers = () => {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['chargers', 'all'],
    queryFn: async () => {
      const first = await unwrap(api.get('/admin/chargers', { params: { page: 1 } })).then((d) => d.chargers)
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.last_page - 1) }, (_, i) =>
          unwrap(api.get('/admin/chargers', { params: { page: i + 2 } })).then((d) => d.chargers.data),
        ),
      )
      return [...first.data, ...rest.flat()]
    },
    enabled: can('chargers.view'),
    refetchInterval: 15_000,
  })
}
