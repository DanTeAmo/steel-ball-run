// One-off: reduce Natural Earth 1:50m countries to Canada and Mexico polygons near the US,
// for map context. Usage: node scripts/filter-neighbours.mjs <path-to-ne_50m_admin_0_countries.geojson>
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = process.argv[2]
if (!src) throw new Error('pass the path to ne_50m_admin_0_countries.geojson')
const j = JSON.parse(readFileSync(src, 'utf8'))
const keep = new Set(['CAN', 'MEX'])
const near = ([lng, lat]) => lng > -135 && lng < -50 && lat > 12 && lat < 62
const round = (c) => [Math.round(c[0] * 1000) / 1000, Math.round(c[1] * 1000) / 1000]

const features = []
for (const f of j.features) {
  if (!keep.has(f.properties.ADM0_A3)) continue
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  const kept = polys
    .filter((p) => p[0].some(near) && p[0].length > 12)
    .map((p) => p.map((ring) => ring.map(round)))
  if (kept.length)
    features.push({
      type: 'Feature',
      properties: { name: f.properties.NAME },
      geometry: { type: 'MultiPolygon', coordinates: kept },
    })
}
const out = fileURLToPath(
  new URL('../public/assets/maps/geo/ne_50m_neighbours.geojson', import.meta.url),
)
writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', features }))
console.log(`wrote ${features.length} features`)
