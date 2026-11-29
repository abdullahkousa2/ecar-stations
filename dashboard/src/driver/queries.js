import { useQuery } from '@tanstack/react-query'
import { dget, rows } from './driverApi'

export const useVehicles = () =>
  useQuery({ queryKey: ['driver', 'vehicles'], queryFn: () => dget('/vehicles').then((d) => rows(d.vehicles)) })

export const useWallet = () =>
  useQuery({ queryKey: ['driver', 'wallet'], queryFn: () => dget('/wallet').then((d) => d.wallet) })

/** The running session. The API recalculates it on every read, so polling gives live numbers. */
export const useActiveSession = (interval = 4000) =>
  useQuery({
    queryKey: ['driver', 'active-session'],
    queryFn: () => dget('/charging-sessions/active').then((d) => d.charging_session),
    refetchInterval: interval,
  })

/** Can this vehicle plug into this charger? Same rule the API enforces. */
export const vehicleFits = (vehicle, charger) =>
  !!vehicle?.connectors?.some((c) => c.id === charger?.connector?.id || c.id === charger?.connector_id)

/** Actual power = MIN(charger kW, the vehicle's AC or DC maximum), exactly like the simulator. */
export function estimate({ vehicle, charger, startSoc, targetSoc, price }) {
  if (!vehicle || !charger) return null
  const current = charger.charging_type?.current
  const vehicleMax = Number(current === 'AC' ? vehicle.ac_max_power_kw : vehicle.dc_max_power_kw)
  const power = Math.min(Number(charger.power_kw), vehicleMax)
  const energy = (Number(vehicle.battery_capacity_kwh) * (Number(targetSoc) - Number(startSoc))) / 100
  if (!(power > 0) || !(energy > 0)) return null
  return { power, energy, minutes: (energy / power) * 60, cost: energy * Number(price ?? 0) }
}
