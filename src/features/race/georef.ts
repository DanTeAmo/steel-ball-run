/**
 * Georeferencing for a scanned historical map. Old wall maps use conic or polyconic
 * projections, so a plain linear fit drifts across a continent; a second-order polynomial in
 * (lng, lat), fitted by least squares to control points read off the scan, stays within a few
 * pixels. Control points are real places whose printed position on the scan was located by eye.
 */
export interface ControlPoint {
  name: string
  lng: number
  lat: number
  /** Pixel position on the full-resolution scan. */
  x: number
  y: number
}

const terms = (lng: number, lat: number) => [1, lng, lat, lng * lng, lng * lat, lat * lat]

/** Solve A·x = b (n×n) with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]!])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r
    ;[M[c], M[p]] = [M[p]!, M[c]!]
    const pivot = M[c]![c]!
    if (Math.abs(pivot) < 1e-12) throw new Error('georef: control points are degenerate')
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r]![c]! / pivot
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!
    }
  }
  return M.map((row, i) => row[n]! / row[i]!)
}

function fitAxis(
  points: ControlPoint[],
  pick: (p: ControlPoint) => number,
  lng0: number,
  lat0: number,
) {
  const n = 6
  const ATA = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  const ATb = new Array<number>(n).fill(0)
  for (const p of points) {
    const t = terms(p.lng - lng0, p.lat - lat0)
    for (let i = 0; i < n; i++) {
      ATb[i]! += t[i]! * pick(p)
      for (let j = 0; j < n; j++) ATA[i]![j]! += t[i]! * t[j]!
    }
  }
  return solve(ATA, ATb)
}

export interface Georef {
  project: (lng: number, lat: number) => [number, number]
  /** Per control point residual in pixels, for checking the fit. */
  residuals: { name: string; dx: number; dy: number; d: number }[]
}

export function fitGeoref(points: ControlPoint[]): Georef {
  if (points.length < 6) throw new Error('georef: need at least 6 control points')
  // Centre the inputs for numerical stability.
  const lng0 = points.reduce((s, p) => s + p.lng, 0) / points.length
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length
  const cx = fitAxis(points, (p) => p.x, lng0, lat0)
  const cy = fitAxis(points, (p) => p.y, lng0, lat0)
  const project = (lng: number, lat: number): [number, number] => {
    const t = terms(lng - lng0, lat - lat0)
    let x = 0
    let y = 0
    for (let i = 0; i < 6; i++) {
      x += cx[i]! * t[i]!
      y += cy[i]! * t[i]!
    }
    return [x, y]
  }
  const residuals = points.map((p) => {
    const [x, y] = project(p.lng, p.lat)
    return { name: p.name, dx: x - p.x, dy: y - p.y, d: Math.hypot(x - p.x, y - p.y) }
  })
  return { project, residuals }
}
