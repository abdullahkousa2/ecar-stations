import { useEffect, useMemo, useRef } from 'react'
import { Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import { BaseMap } from './BaseMap'
import { useI18n } from '../../i18n'

const BOLT =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.5l.5-7Z"/></svg>'


/** Pin state: free chargers → lime + pulse, all in use → amber, inactive/maintenance → grey. */
export function pinState(station) {
  if (station.status !== 'active') return 'is-off'
  return (station.available_chargers_count ?? 0) > 0 ? 'is-free' : 'is-busy'
}

function stationIcon(station, selected) {
  const total = station.chargers_count ?? 0
  const free = station.available_chargers_count ?? 0
  return L.divIcon({
    className: 'station-pin-wrap',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="station-pin ${pinState(station)} ${selected ? 'is-selected' : ''}">
        <span class="station-pin__pulse"></span>
        <span class="station-pin__body"><span class="station-pin__icon">${BOLT}</span>${free}/${total}</span>
        <span class="station-pin__tip"></span>
      </div>`,
  })
}

/** Fits all stations on first load, then flies to the selected one. */
function Controller({ stations, selectedId }) {
  const map = useMap()
  const fitted = useRef(false)

  useEffect(() => {
    if (fitted.current || !stations.length) return
    fitted.current = true
    const points = stations.map((s) => [Number(s.latitude), Number(s.longitude)])
    if (points.length === 1) map.setView(points[0], 15)
    else map.fitBounds(points, { padding: [70, 70], maxZoom: 15 })
  }, [stations, map])

  useEffect(() => {
    const s = stations.find((x) => x.id === selectedId)
    if (!s) return
    map.flyTo([Number(s.latitude), Number(s.longitude)], Math.max(map.getZoom(), 15), { duration: 1.1 })
  }, [selectedId, stations, map])

  return null
}

export function StationMap({ stations = [], selectedId, onSelect, className }) {
  const { t, lang } = useI18n()
  const withCoords = useMemo(() => stations.filter((s) => s.latitude != null && s.longitude != null), [stations])
  return (
    <BaseMap className={className}>
      <Controller stations={withCoords} selectedId={selectedId} />
      {/* Leaflet reads `title` only when a marker is created, so markers are re-created when the language changes. */}
      {withCoords.map((s) => (
        <Marker
          key={`${s.id}-${lang}`}
          position={[Number(s.latitude), Number(s.longitude)]}
          icon={stationIcon(s, s.id === selectedId)}
          title={t('{name} — {free} of {total} chargers free', {
            name: s.name,
            free: s.available_chargers_count ?? 0,
            total: s.chargers_count ?? 0,
          })}
          alt={s.name}
          keyboard
          zIndexOffset={s.id === selectedId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect?.(s.id) }}
        />
      ))}
    </BaseMap>
  )
}
