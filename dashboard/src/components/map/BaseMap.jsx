import { useEffect } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { cn } from '../../lib/cn'

export const DAMASCUS = [33.5138, 36.2765]

// Standard OpenStreetMap tiles: free, no API key, run by the OpenStreetMap Foundation.
// They only come in one (light) style, so index.css tints them per theme with CSS
// filters (.map-themed) — dark mode gets an inverted, desaturated "night" look.
const OSM = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}

/** Leaflet re-measures when its container resizes (sidebar collapse, grid changes). */
function AutoResize() {
  const map = useMap()
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(map.getContainer())
    return () => ro.disconnect()
  }, [map])
  return null
}

export function BaseMap({ center = DAMASCUS, zoom = 13, className, children, ...props }) {
  return (
    <div dir="ltr" className="size-full">
    <MapContainer
      center={center}
      zoom={zoom}
      zoomControl
      scrollWheelZoom
      className={cn('map-themed isolate size-full', className)}
      {...props}
    >
      <TileLayer url={OSM.url} attribution={OSM.attribution} maxZoom={19} />
      <AutoResize />
      {children}
    </MapContainer>
    </div>
  )
}
