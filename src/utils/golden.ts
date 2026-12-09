/** Golden ratio φ = (1 + √5) / 2 ≈ 1.6180339887 */
export const PHI = (1 + Math.sqrt(5)) / 2

export type Pt = { x: number; y: number }

/** First n Fibonacci numbers starting 1, 1, 2, 3, 5 … */
export function fibonacci(n: number): number[] {
  const out: number[] = []
  let a = 1
  let b = 1
  for (let i = 0; i < n; i++) {
    out.push(a)
    ;[a, b] = [b, a + b]
  }
  return out
}

/** Ratios F(k+1)/F(k) for k = 1 … n-1, which converge to φ. */
export function fibonacciRatios(n: number): { k: number; ratio: number; error: number }[] {
  const f = fibonacci(n + 1)
  return f.slice(0, n).map((v, i) => {
    const ratio = f[i + 1]! / v
    return { k: i + 1, ratio, error: ratio - PHI }
  })
}

export type CutSide = 'left' | 'top' | 'right' | 'bottom'
const CYCLE: CutSide[] = ['left', 'top', 'right', 'bottom']

export interface GoldenSquare {
  index: number
  side: CutSide
  x: number
  y: number
  size: number
  /** Quarter-circle arc inside the square (screen coordinates, y down; angles in radians). */
  arc: { cx: number; cy: number; r: number; start: number; end: number }
}

export interface GoldenConstruction {
  width: number
  height: number
  squares: GoldenSquare[]
  /** Point the nested rectangles converge to (the spiral's pole). */
  pole: Pt
}

/**
 * Subdivide a golden rectangle (width φ·h, height h) by repeatedly removing a square,
 * turning clockwise. Each square carries the quarter arc of the Fibonacci-style
 * approximation of the golden spiral.
 */
export function goldenConstruction(
  iterations: number,
  height = 1,
  width = PHI * height,
): GoldenConstruction {
  let x = 0
  let y = 0
  let w = width
  let h = height
  const squares: GoldenSquare[] = []
  // ~40 cuts pin the pole to ~1e-8; many more accumulate floating-point cancellation error.
  const total = Math.max(iterations, 40)
  let pole: Pt = { x: 0, y: 0 }

  for (let i = 0; i < total; i++) {
    // A Fibonacci rectangle is used up after its last square; stop rather than cut past it.
    if (Math.min(w, h) <= height * 1e-12) break
    const side = CYCLE[i % 4]!
    let sq: Omit<GoldenSquare, 'index' | 'side'>
    switch (side) {
      case 'left': {
        const s = h
        sq = {
          x,
          y,
          size: s,
          arc: { cx: x + s, cy: y + s, r: s, start: Math.PI, end: 1.5 * Math.PI },
        }
        x += s
        w -= s
        break
      }
      case 'top': {
        const s = w
        sq = {
          x,
          y,
          size: s,
          arc: { cx: x, cy: y + s, r: s, start: 1.5 * Math.PI, end: 2 * Math.PI },
        }
        y += s
        h -= s
        break
      }
      case 'right': {
        const s = h
        const sx = x + w - s
        sq = { x: sx, y, size: s, arc: { cx: sx, cy: y, r: s, start: 0, end: 0.5 * Math.PI } }
        w -= s
        break
      }
      case 'bottom': {
        const s = w
        const sy = y + h - s
        sq = {
          x,
          y: sy,
          size: s,
          arc: { cx: x + s, cy: sy, r: s, start: 0.5 * Math.PI, end: Math.PI },
        }
        h -= s
        break
      }
    }
    if (i < iterations) squares.push({ index: i, side, ...sq })
    pole = { x: x + w / 2, y: y + h / 2 }
  }
  return { width, height, squares, pole }
}

/**
 * Fibonacci tiling: cutting squares from an F(n+1) × F(n) rectangle yields squares of side
 * F(n), F(n−1), …, 1, 1 — scaled here to height 1 so it overlays the golden construction.
 */
export function fibonacciConstruction(n: number): GoldenConstruction & { sides: number[] } {
  const f = fibonacci(n + 1)
  const big = f[n]!
  const small = f[n - 1] ?? 1
  const c = goldenConstruction(n, 1, big / small)
  return { ...c, squares: c.squares.slice(0, n), sides: f.slice(0, n).reverse() }
}

/** Largest distance between the quarter-arc curve and the true golden spiral (same units). */
export function maxArcDeviation(c: GoldenConstruction): number {
  if (c.squares.length === 0) return 0
  const spiral = trueGoldenSpiral(c, c.squares.length, c.squares.length * 120)
  let max = 0
  for (const sq of c.squares) {
    for (let i = 0; i <= 24; i++) {
      const p = arcPoint(sq.arc, i / 24)
      // Distance to the polyline's segments, not its vertices (which over-estimate).
      let best = Infinity
      for (let j = 0; j + 1 < spiral.length; j++)
        best = Math.min(best, segmentDistance(p, spiral[j]!, spiral[j + 1]!))
      max = Math.max(max, best)
    }
  }
  return max
}

function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2)) : 0
  return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy)
}

export function arcPoint(arc: GoldenSquare['arc'], t: number): Pt {
  const a = arc.start + (arc.end - arc.start) * t
  return { x: arc.cx + arc.r * Math.cos(a), y: arc.cy + arc.r * Math.sin(a) }
}

/**
 * The true golden spiral: a logarithmic spiral about the pole whose radius shrinks by φ every
 * quarter turn, passing through the same square corners as the arc approximation.
 * Returns points from the outer start corner inward over `quarterTurns` quarter turns.
 */
export function trueGoldenSpiral(c: GoldenConstruction, quarterTurns: number, steps = 400): Pt[] {
  const first = c.squares[0] ?? goldenConstruction(1, c.height).squares[0]!
  const start = arcPoint(first.arc, 0)
  const dx = start.x - c.pole.x
  const dy = start.y - c.pole.y
  const r0 = Math.hypot(dx, dy)
  const a0 = Math.atan2(dy, dx)
  // Clockwise on screen (angle increasing in y-down coordinates), shrinking by φ per π/2.
  const pts: Pt[] = []
  const thetaMax = (quarterTurns * Math.PI) / 2
  for (let i = 0; i <= steps; i++) {
    const th = (thetaMax * i) / steps
    const r = r0 * Math.pow(PHI, (-2 * th) / Math.PI)
    pts.push({ x: c.pole.x + r * Math.cos(a0 + th), y: c.pole.y + r * Math.sin(a0 + th) })
  }
  return pts
}

/** Corners where consecutive arcs join; the true spiral passes through these exactly. */
export function arcJunctions(c: GoldenConstruction): Pt[] {
  return c.squares.map((s) => arcPoint(s.arc, 0))
}
