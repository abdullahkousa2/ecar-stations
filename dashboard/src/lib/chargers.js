/** Charger statuses as the backend uses them, with the words staff see. */
export const CHARGER_STATUS = {
  available: { label: 'Available', tone: 'ok', hint: 'Ready for the next driver' },
  reserved: { label: 'Reserved', tone: 'info', hint: 'Held for a reservation' },
  busy: { label: 'Charging', tone: 'volt', hint: 'A session is running' },
  charging_completed: { label: 'Awaiting departure', tone: 'info', hint: 'Charging finished — confirm the car has left' },
  maintenance: { label: 'Maintenance', tone: 'warn', hint: 'Temporarily unavailable' },
  out_of_service: { label: 'Out of service', tone: 'bad', hint: 'Not usable until repaired' },
}

/** Statuses an admin may set by hand (the rest are driven by sessions/reservations). */
export const EDITABLE_CHARGER_STATUS = ['available', 'maintenance', 'out_of_service']

/** Charger is in use — the API refuses edits in these states. */
export const isChargerInUse = (status) => ['busy', 'reserved', 'charging_completed'].includes(status)

export const STATION_STATUS = {
  active: { label: 'Active', tone: 'ok' },
  maintenance: { label: 'Maintenance', tone: 'warn' },
  inactive: { label: 'Inactive', tone: 'neutral' },
}

export const FACILITY_SUGGESTIONS = ['Parking', 'WiFi', 'Restroom', 'Cafe', 'Shop', 'Lounge', 'Accessible', 'Security', 'Car wash']
