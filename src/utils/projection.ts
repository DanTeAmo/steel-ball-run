/**
 * Albers equal-area conic projection tuned for the contiguous United States
 * (standard parallels 29.5° and 45.5°, origin 37.5°N 96°W) — the classic USGS setup.
 * Returns unitless x/y (y down) that callers scale into their viewBox.
 */
const RAD = Math.PI / 180
const PHI1 = 29.5 * RAD
const PHI2 = 45.5 * RAD
const PHI0 = 37.5 * RAD
const LAM0 = -96 * RAD

const n = (Math.sin(PHI1) + Math.sin(PHI2)) / 2
const C = Math.cos(PHI1) ** 2 + 2 * n * Math.sin(PHI1)
const rho0 = Math.sqrt(C - 2 * n * Math.sin(PHI0)) / n

export function albers(lng: number, lat: number): [number, number] {
  const phi = lat * RAD
  const theta = n * (lng * RAD - LAM0)
  const rho = Math.sqrt(C - 2 * n * Math.sin(phi)) / n
  const x = rho * Math.sin(theta)
  const y = rho0 - rho * Math.cos(theta)
  return [x, -y]
}

/** Map a projected point into the 1000×620 viewBox used by the archive's SVG maps. */
export const VIEW = { width: 1000, height: 620 }
// Projected extent of the contiguous US (measured from Natural Earth 1:50m) plus a small margin.
const BOUNDS = { minX: -0.38, maxX: 0.365, minY: -0.256, maxY: 0.22 }
const SCALE = Math.min(
  VIEW.width / (BOUNDS.maxX - BOUNDS.minX),
  VIEW.height / (BOUNDS.maxY - BOUNDS.minY),
)

const OFFSET_X = (VIEW.width - (BOUNDS.maxX - BOUNDS.minX) * SCALE) / 2
const OFFSET_Y = (VIEW.height - (BOUNDS.maxY - BOUNDS.minY) * SCALE) / 2

export function toView(lng: number, lat: number): [number, number] {
  const [x, y] = albers(lng, lat)
  return [
    Number(((x - BOUNDS.minX) * SCALE + OFFSET_X).toFixed(1)),
    Number(((y - BOUNDS.minY) * SCALE + OFFSET_Y).toFixed(1)),
  ]
}
