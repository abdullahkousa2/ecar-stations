import { useEffect, useMemo } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { BaseMap, DAMASCUS } from './BaseMap'
import { useT } from '../../i18n'

/** The pin shown while placing a station; `label` is the translated "Here". */
const pinIcon = (label) =>
  L.divIcon({
    className: 'station-pin-wrap',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="station-pin is-free is-selected">
      <span class="station-pin__pulse"></span>
      <span class="station-pin__body"><span class="station-pin__icon"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.5l.5-7Z"/></svg></span>${label}</span>
      <span class="station-pin__tip"></span>
    </div>`,
  })

function ClickToPlace({ onChange }) {
  useMapEvents({
    click: (e) => onChange({ lat: +e.latlng.lat.toFixed(7), lng: +e.latlng.lng.toFixed(7) }),
  })
  return null
}

/** Re-centre when the coordinates are typed in by hand. */
function Follow({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.panTo(position, { animate: true })
  }, [position, map])
  return null
}

/** Click the map (or drag the pin) to set a station's latitude/longitude. */
export function LocationPicker({ lat, lng, onChange, className }) {
  const t = useT()
  const icon = useMemo(() => pinIcon(t('Here')), [t])
  const position = useMemo(
    () => (lat !== '' && lng !== '' && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng)) ? [Number(lat), Number(lng)] : null),
    [lat, lng],
  )
  return (
    <BaseMap center={position ?? DAMASCUS} zoom={position ? 15 : 12} className={className}>
      <ClickToPlace onChange={onChange} />
      <Follow position={position} />
      {position && (
        <Marker
          position={position}
          icon={icon}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const p = e.target.getLatLng()
              onChange({ lat: +p.lat.toFixed(7), lng: +p.lng.toFixed(7) })
            },
          }}
        />
      )}
    </BaseMap>
  )
}
