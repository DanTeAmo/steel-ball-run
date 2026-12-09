import { useEffect, useRef, useState } from 'react'
import {
  Map as MLMap,
  Marker,
  NavigationControl,
  AttributionControl,
  LngLatBounds,
  type StyleSpecification,
  type GeoJSONSource,
  setWorkerUrl,
} from 'maplibre-gl'
// Vite emits the self-contained worker as a hashed asset; MapLibre must be told where it is.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Location, RaceStage } from '../../types'
import { routeFeatures, stageLine } from './route'
import { usePrefersReducedMotion } from '../../hooks/motion'

export interface MapLayers {
  modern: boolean
  rivers: boolean
  neighbours: boolean
}

interface Props {
  visibleStages: RaceStage[]
  visibleLocations: Location[]
  selectedStageId: string | null
  selectedLocationId: string | null
  onSelectStage: (id: string) => void
  onSelectLocation: (id: string) => void
  layers: MapLayers
  /** Increment to fly back to the whole country. */
  resetToken: number
  /** Extra left padding (px) so the camera avoids overlaid panels. */
  padding: { top: number; right: number; bottom: number; left: number }
  onModernStatus: (status: 'loading' | 'ok' | 'failed') => void
}

setWorkerUrl(workerUrl)

const US_BOUNDS: [[number, number], [number, number]] = [
  [-124.8, 24.4],
  [-66.9, 49.4],
]

const C = {
  coal: '#121116',
  ink: '#121116',
  paper: '#e6dfcd',
  paperLight: '#f2ece0',
  water: '#3455db',
  dust: '#121116',
  blood: '#c92c48',
  gold: '#d5f542',
}

const asset = (p: string) => `${import.meta.env.BASE_URL}assets/maps/geo/${p}`

function buildStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      neighbours: { type: 'geojson', data: asset('ne_50m_neighbours.geojson') },
      states: {
        type: 'geojson',
        data: asset('ne_50m_admin_1_states_usa.geojson'),
        attribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>',
      },
      lakes: { type: 'geojson', data: asset('ne_50m_lakes_north_america.geojson') },
      rivers: { type: 'geojson', data: asset('ne_50m_rivers_north_america.geojson') },
      route: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': C.water } },
      {
        id: 'neighbours',
        type: 'fill',
        source: 'neighbours',
        paint: { 'fill-color': '#d9cfb6', 'fill-outline-color': C.dust },
      },
      { id: 'states', type: 'fill', source: 'states', paint: { 'fill-color': C.paperLight } },
      {
        id: 'state-lines',
        type: 'line',
        source: 'states',
        paint: {
          'line-color': C.dust,
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.5, 7, 1.2],
          'line-opacity': 0.7,
        },
      },
      {
        id: 'lakes',
        type: 'fill',
        source: 'lakes',
        paint: { 'fill-color': C.water, 'fill-outline-color': C.dust },
      },
      {
        id: 'rivers',
        type: 'line',
        source: 'rivers',
        paint: {
          'line-color': '#8f9a9a',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 8, 1.6],
        },
      },
      {
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.paperLight, 'line-width': 7, 'line-opacity': 1 },
      },
      {
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.coal, 'line-width': 2.6, 'line-dasharray': [2, 1.2] },
      },
      {
        id: 'route-selected-glow',
        type: 'line',
        source: 'route',
        filter: ['==', ['get', 'stageId'], ''],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.gold, 'line-width': 16 },
      },
      {
        id: 'route-selected',
        type: 'line',
        source: 'route',
        filter: ['==', ['get', 'stageId'], ''],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.blood, 'line-width': 6 },
      },
      {
        id: 'route-hit',
        type: 'line',
        source: 'route',
        paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 18 },
      },
    ],
  }
}

/** Adds OpenFreeMap vector detail (water, rivers, city names). Failures leave the local map intact. */
function addModernLayers(map: MLMap) {
  if (map.getSource('ofm')) return
  map.addSource('ofm', {
    type: 'vector',
    url: 'https://tiles.openfreemap.org/planet',
  })
  const before = 'route-casing'
  map.addLayer(
    {
      id: 'ofm-water',
      type: 'fill',
      source: 'ofm',
      'source-layer': 'water',
      minzoom: 5,
      paint: { 'fill-color': C.water },
    },
    before,
  )
  map.addLayer(
    {
      id: 'ofm-waterway',
      type: 'line',
      source: 'ofm',
      'source-layer': 'waterway',
      minzoom: 6,
      paint: { 'line-color': '#7d95ff', 'line-width': 0.8 },
    },
    before,
  )
  map.addLayer({
    id: 'ofm-places',
    type: 'symbol',
    source: 'ofm',
    'source-layer': 'place',
    minzoom: 5,
    filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
    layout: {
      'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
      'text-font': ['Noto Sans Italic'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 10, 13],
    },
    paint: { 'text-color': C.dust, 'text-halo-color': C.paperLight, 'text-halo-width': 1.2 },
  })
}

const MODERN_LAYERS = ['ofm-water', 'ofm-waterway', 'ofm-places']

function boundsOf(coords: [number, number][]): LngLatBounds {
  const b = new LngLatBounds(coords[0], coords[0])
  for (const c of coords) b.extend(c)
  return b
}

export default function RaceMap(props: Props) {
  const {
    visibleStages,
    visibleLocations,
    selectedStageId,
    selectedLocationId,
    onSelectStage,
    onSelectLocation,
    layers,
    resetToken,
    padding,
    onModernStatus,
  } = props
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const markers = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map())
  const [ready, setReady] = useState(false)
  const reduced = usePrefersReducedMotion()
  const callbacks = useRef({ onSelectStage, onSelectLocation, onModernStatus })
  useEffect(() => {
    callbacks.current = { onSelectStage, onSelectLocation, onModernStatus }
  })

  // Create the map once.
  useEffect(() => {
    if (!container.current) return
    const map = new MLMap({
      container: container.current,
      style: buildStyle(),
      bounds: US_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      minZoom: 2.5,
      maxZoom: 12,
      maxBounds: [
        [-150, 10],
        [-40, 62],
      ],
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      // Inside a scrolling page on touch screens: one finger scrolls the page, two move the map.
      cooperativeGestures:
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    })
    map.touchZoomRotate.disableRotation()
    map.keyboard.enable()
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left')

    map.on('error', (e) => {
      // Remote detail tiles or glyphs failing must not break the archive's own map.
      const src = (e as unknown as { sourceId?: string }).sourceId
      const msg = String((e.error as Error | undefined)?.message ?? '')
      if (src === 'ofm' || msg.includes('openfreemap')) callbacks.current.onModernStatus('failed')
    })
    map.on('sourcedata', (e) => {
      if (e.sourceId === 'ofm' && e.isSourceLoaded) callbacks.current.onModernStatus('ok')
    })
    map.on('load', () => setReady(true))
    map.on('click', 'route-hit', (e) => {
      const id = e.features?.[0]?.properties?.stageId
      if (typeof id === 'string') callbacks.current.onSelectStage(id)
    })
    map.on('mouseenter', 'route-hit', () => (map.getCanvas().style.cursor = 'pointer'))
    map.on('mouseleave', 'route-hit', () => (map.getCanvas().style.cursor = ''))
    mapRef.current = map

    const ro = new ResizeObserver(() => map.resize())
    ro.observe(container.current)
    const ms = markers.current
    return () => {
      ro.disconnect()
      ms.forEach(({ marker }) => marker.remove())
      ms.clear()
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Route data follows spoiler visibility.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const ids = new Set(visibleStages.map((s) => s.id))
    ;(map.getSource('route') as GeoJSONSource | undefined)?.setData(
      routeFeatures((s) => ids.has(s.id)) as unknown as Parameters<GeoJSONSource['setData']>[0],
    )
  }, [visibleStages, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setFilter('route-selected', ['==', ['get', 'stageId'], selectedStageId ?? ''])
    map.setFilter('route-selected-glow', ['==', ['get', 'stageId'], selectedStageId ?? ''])
    map.setPaintProperty('route', 'line-opacity', selectedStageId ? 0.45 : 1)
  }, [selectedStageId, ready])

  // Layer toggles.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setLayoutProperty('rivers', 'visibility', layers.rivers ? 'visible' : 'none')
    map.setLayoutProperty('neighbours', 'visibility', layers.neighbours ? 'visible' : 'none')
    if (layers.modern) {
      if (!map.getSource('ofm')) {
        callbacks.current.onModernStatus('loading')
        try {
          addModernLayers(map)
        } catch {
          callbacks.current.onModernStatus('failed')
        }
      }
    }
    for (const id of MODERN_LAYERS) {
      if (map.getLayer(id))
        map.setLayoutProperty(id, 'visibility', layers.modern ? 'visible' : 'none')
    }
  }, [layers, ready])

  // Location markers: accessible buttons, rebuilt when visibility changes.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const want = new Set(visibleLocations.map((l) => l.id))
    for (const [id, m] of markers.current) {
      if (!want.has(id)) {
        m.marker.remove()
        markers.current.delete(id)
      }
    }
    for (const loc of visibleLocations) {
      if (markers.current.has(loc.id)) continue
      const el = document.createElement('button')
      el.type = 'button'
      el.className = `map-marker ${loc.precision === 'exact' ? 'is-exact' : 'is-approx'}`
      el.setAttribute(
        'aria-label',
        `${loc.name} — ${loc.precision === 'exact' ? 'confirmed place' : 'approximate place'}`,
      )
      // Built with textContent, not innerHTML: names are data, never markup.
      const dot = document.createElement('span')
      dot.className = 'map-marker-dot'
      const label = document.createElement('span')
      label.className = 'map-marker-label'
      label.textContent = loc.name
      el.append(dot, label)
      el.addEventListener('click', (ev) => {
        ev.stopPropagation()
        callbacks.current.onSelectLocation(loc.id)
      })
      const marker = new Marker({ element: el, anchor: 'left', offset: [-6, 0] })
        .setLngLat(loc.coordinates)
        .addTo(map)
      markers.current.set(loc.id, { marker, el })
    }
  }, [visibleLocations, ready])

  useEffect(() => {
    for (const [id, { el }] of markers.current)
      el.classList.toggle('is-selected', id === selectedLocationId)
  }, [selectedLocationId, visibleLocations])

  // Camera: fly to the selected stage or location.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const duration = reduced ? 0 : 1400
    if (selectedLocationId) {
      const loc = visibleLocations.find((l) => l.id === selectedLocationId)
      if (loc) {
        map.flyTo({
          center: loc.coordinates,
          zoom: Math.max(map.getZoom(), 7),
          duration,
          padding,
          essential: true,
        })
        return
      }
    }
    if (selectedStageId) {
      const stage = visibleStages.find((s) => s.id === selectedStageId)
      if (!stage) return
      const line = stageLine(stage)
      const pts =
        line ??
        stage.routeLocationIds
          .map((id) => visibleLocations.find((l) => l.id === id)?.coordinates)
          .filter((c): c is [number, number] => !!c)
      if (pts.length === 1)
        map.flyTo({ center: pts[0], zoom: 7, duration, padding, essential: true })
      else if (pts.length > 1)
        map.fitBounds(boundsOf(pts), {
          padding: { ...padding, top: padding.top + 40, bottom: padding.bottom + 40 },
          maxZoom: 8,
          duration,
          essential: true,
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStageId, selectedLocationId, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || resetToken === 0) return
    map.fitBounds(US_BOUNDS, { padding: { ...padding }, duration: reduced ? 0 : 1200 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken])

  // maplibre-gl.css (unlayered) forces position: relative on the map container, so the
  // absolute positioning lives on a wrapper and the container simply fills it.
  return (
    <div
      className="absolute inset-0"
      role="region"
      aria-label="Interactive map of the race route. Use the stage list for keyboard navigation."
    >
      <div ref={container} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
