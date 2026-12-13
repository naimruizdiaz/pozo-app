import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import outputs from '../../amplify_outputs.json'
import type { Schema } from '../../amplify/data/resource'
import { daysOpen, tier, TIER_COLOR } from '../lib/semaforo'
import { CATEGORY_LABEL, categoryIcon } from '../lib/categories'

type Report = Schema['Report']['type']

const custom = (outputs as { custom?: { mapRegion?: string; mapApiKey?: string } }).custom
// Standard = mapa de calles; Hybrid = foto satelital con los nombres de las calles encima
const styleUrl = (style: 'Standard' | 'Hybrid') =>
  custom?.mapApiKey
    ? `https://maps.geo.${custom.mapRegion}.amazonaws.com/v2/styles/${style}/descriptor?key=${custom.mapApiKey}${style === 'Standard' ? '&color-scheme=Light' : ''}`
    : null
const STYLE_URL = styleUrl('Standard')

// General José de San Martín, Chaco: centro por defecto hasta tener la ubicación del vecino
const DEFAULT_CENTER: [number, number] = [-59.342, -26.5364]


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
  const [satellite, setSatellite] = useState(false)

  function toggleSatellite() {
    const next = !satellite
    setSatellite(next)
    map.current?.setStyle(styleUrl(next ? 'Hybrid' : 'Standard')!)
  }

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
      const c = TIER_COLOR[tier(r)]
      el.style.setProperty('--pin', c.bg)
      const name = CATEGORY_LABEL[r.category ?? 'otro'] ?? 'Reporte'
      el.setAttribute('aria-label', r.status === 'resuelto'
        ? `${name}, resuelto`
        : `${name}, ${daysOpen(r.createdAt)} días sin arreglar`)
      const icon = document.createElement('img')
      icon.src = categoryIcon(r.category)
      icon.alt = ''
      const badge = document.createElement('span')
      badge.className = 'pin__days'
      badge.textContent = r.status === 'resuelto' ? '✓' : String(daysOpen(r.createdAt))
      const drop = document.createElement('span')
      drop.className = 'pin__drop'
      el.append(drop, icon, badge)
      el.addEventListener('click', () => onSelect(r))
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.lng, r.lat]).addTo(m)
    })
  }, [reports, onSelect])

  if (!STYLE_URL) return <div className="map map--empty">Falta la clave del mapa</div>
  return (
    <>
      <div ref={container} className="map" />
      <button className="map-toggle" onClick={toggleSatellite} aria-pressed={satellite}>
        {satellite ? 'Mapa' : 'Satélite'}
      </button>
    </>
  )
}
