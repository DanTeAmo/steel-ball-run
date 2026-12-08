// Generates src/data/generated/us-outline.json: simplified SVG paths of the contiguous US
// states, Great Lakes and major rivers in the archive's Albers viewBox (1000×620).
// Input: Natural Earth 1:50m GeoJSON in public/assets/maps/geo (public domain).
// Run with `npm run gen:outline` whenever the projection or source files change.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { toView } from '../src/utils/projection.ts'

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const read = (p) => JSON.parse(readFileSync(root(p), 'utf8'))

const states = read('public/assets/maps/geo/ne_50m_admin_1_states_usa.geojson')
const lakes = read('public/assets/maps/geo/ne_50m_lakes_north_america.geojson')
const rivers = read('public/assets/maps/geo/ne_50m_rivers_north_america.geojson')

const EXCLUDE = new Set(['Alaska', 'Hawaii'])
const inContiguous = ([lng, lat]) => lng > -126 && lng < -65 && lat > 24 && lat < 50

// Douglas–Peucker simplification in view units.
function simplify(pts, tol) {
  if (pts.length < 3) return pts
  const sq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
  const segDist = (p, a, b) => {
    const l = sq(a, b)
    if (l === 0) return sq(p, a)
    let t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l
    t = Math.max(0, Math.min(1, t))
    return sq(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
  }
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()
    let max = 0
    let idx = -1
    for (let i = s + 1; i < e; i++) {
      const d = segDist(pts[i], pts[s], pts[e])
      if (d > max) {
        max = d
        idx = i
      }
    }
    if (max > tol * tol && idx > 0) {
      keep[idx] = 1
      stack.push([s, idx], [idx, e])
    }
  }
  return pts.filter((_, i) => keep[i])
}

const ringPath = (ring, tol, close = true) => {
  const pts = simplify(
    ring.map(([lng, lat]) => toView(lng, lat)),
    tol,
  )
  if (pts.length < (close ? 4 : 2)) return ''
  return 'M' + pts.map((p) => `${p[0]} ${p[1]}`).join('L') + (close ? 'Z' : '')
}

const polys = (g) =>
  g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
const lines = (g) =>
  g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []

const out = { viewBox: '0 0 1000 620', states: [], lakes: [], rivers: [] }

for (const f of states.features) {
  if (EXCLUDE.has(f.properties.name)) continue
  const d = polys(f.geometry)
    .map((poly) => ringPath(poly[0], 0.9))
    .filter(Boolean)
    .join('')
  if (d) out.states.push({ name: f.properties.name, d })
}
for (const f of lakes.features) {
  if (f.properties.scalerank > 2) continue
  for (const poly of polys(f.geometry)) {
    if (!poly[0].some(inContiguous)) continue
    const d = ringPath(poly[0], 0.9)
    if (d) out.lakes.push({ name: f.properties.name, d })
  }
}
for (const f of rivers.features) {
  if (f.properties.scalerank > 3) continue
  for (const line of lines(f.geometry)) {
    if (!line.some(inContiguous)) continue
    const d = ringPath(line, 1.2, false)
    if (d) out.rivers.push({ name: f.properties.name, d })
  }
}

mkdirSync(root('src/data/generated'), { recursive: true })
const json = JSON.stringify(out)
writeFileSync(root('src/data/generated/us-outline.json'), json)
console.log(
  `us-outline.json: ${out.states.length} states, ${out.lakes.length} lakes, ${out.rivers.length} rivers, ${(json.length / 1024).toFixed(1)} KB`,
)
