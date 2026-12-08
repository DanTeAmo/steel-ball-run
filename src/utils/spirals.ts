import { PHI, type Pt } from './golden'

export type SpiralKind = 'archimedean' | 'logarithmic' | 'golden'

export interface SpiralParams {
  kind: SpiralKind
  /** Archimedean: r at θ = 0. Logarithmic / golden: scale factor a. */
  a: number
  /** Archimedean: spacing per radian. Logarithmic: growth rate b. Ignored for golden. */
  b: number
  turns: number
}

/** Growth rate of the golden spiral: r grows by φ every quarter turn → b = ln φ / (π/2). */
export const GOLDEN_B = Math.log(PHI) / (Math.PI / 2)

export function radiusAt(p: SpiralParams, theta: number): number {
  switch (p.kind) {
    case 'archimedean':
      return p.a + p.b * theta
    case 'logarithmic':
      return p.a * Math.exp(p.b * theta)
    case 'golden':
      return p.a * Math.pow(PHI, (2 * theta) / Math.PI)
  }
}

/** Sample a spiral as points in its own units (centre at origin, y up). */
export function sampleSpiral(p: SpiralParams, stepsPerTurn = 180): Pt[] {
  const total = Math.max(1, Math.round(p.turns * stepsPerTurn))
  const thetaMax = p.turns * 2 * Math.PI
  const pts: Pt[] = []
  for (let i = 0; i <= total; i++) {
    const th = (thetaMax * i) / total
    const r = radiusAt(p, th)
    pts.push({ x: r * Math.cos(th), y: r * Math.sin(th) })
  }
  return pts
}

export function maxRadius(p: SpiralParams): number {
  return Math.max(Math.abs(radiusAt(p, 0)), Math.abs(radiusAt(p, p.turns * 2 * Math.PI)))
}

/** Human-readable formula for the current parameters. */
export function formulaFor(p: SpiralParams): { general: string; instance: string } {
  const f = (n: number) => Number(n.toFixed(3)).toString()
  switch (p.kind) {
    case 'archimedean':
      return { general: 'r = a + bθ', instance: `r = ${f(p.a)} + ${f(p.b)}θ` }
    case 'logarithmic':
      return { general: 'r = a·e^(bθ)', instance: `r = ${f(p.a)}·e^(${f(p.b)}θ)` }
    case 'golden':
      return {
        general: 'r = a·φ^(2θ/π)',
        instance: `r = ${f(p.a)}·φ^(2θ/π)  ≡  ${f(p.a)}·e^(${f(GOLDEN_B)}θ)`,
      }
  }
}

export const SPIRAL_DEFAULTS: Record<SpiralKind, SpiralParams> = {
  archimedean: { kind: 'archimedean', a: 0, b: 1, turns: 5 },
  logarithmic: { kind: 'logarithmic', a: 1, b: 0.18, turns: 4 },
  golden: { kind: 'golden', a: 1, b: GOLDEN_B, turns: 3 },
}
