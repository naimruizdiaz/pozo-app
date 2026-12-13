import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import outputs from '../../amplify_outputs.json'
import type { Schema } from '../../amplify/data/resource'

type Report = Schema['Report']['type']

const custom = (outputs as { custom?: { mapRegion?: string; mapApiKey?: string } }).custom
const STYLE_URL = custom?.mapApiKey
  ? `https://maps.geo.${custom.mapRegion}.amazonaws.com/v2/styles/Standard/descriptor?key=${custom.mapApiKey}&color-scheme=Light`
  : null

// General José de San Martín, Chaco: centro por defecto hasta tener la ubicación del vecino
const DEFAULT_CENTER: [number, number] = [-59.342, -26.5364]

export const STATUS_COLOR: Record<string, string> = {
  abierto: '#E5484D',
  en_proceso: '#F5A524',
  resuelto: '#30A46C',
}

function daysOpen(createdAt: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000))
}

export default function MapView({
  reports,
  onSelect,
}: {
  reports: Report[]
  onSelect: (r: Report) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])

  useEffect(() => {
    if (!container.current || !STYLE_URL) return
    const m = new maplibregl.Map({
      container: container.current,
      style: STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 14,
      attributionControl: { compact: true },
    })
    const geo = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: false,
    })
    m.addControl(geo, 'top-right')
    m.on('load', () => geo.trigger())
    map.current = m
    if (import.meta.env.DEV) (window as unknown as { __map: maplibregl.Map }).__map = m
    return () => m.remove()
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    markers.current.forEach((mk) => mk.remove())
    markers.current = reports.map((r) => {
      const el = document.createElement('button')
      el.className = 'pin'
      el.style.setProperty('--pin', STATUS_COLOR[r.status ?? 'abierto'])
      el.setAttribute('aria-label', `${r.category ?? 'Reporte'}, ${daysOpen(r.createdAt)} días abierto`)
      const label = document.createElement('span')
      label.textContent = r.status === 'resuelto' ? '✓' : String(daysOpen(r.createdAt))
      el.appendChild(label)
      el.addEventListener('click', () => onSelect(r))
      return new maplibregl.Marker({ element: el }).setLngLat([r.lng, r.lat]).addTo(m)
    })
  }, [reports, onSelect])

  if (!STYLE_URL) return <div className="map map--empty">Falta la clave del mapa</div>
  return <div ref={container} className="map" />
}
