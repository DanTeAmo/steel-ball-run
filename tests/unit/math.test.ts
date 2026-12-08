import { describe, expect, it } from 'vitest'
import {
  PHI,
  arcJunctions,
  fibonacci,
  fibonacciConstruction,
  fibonacciRatios,
  goldenConstruction,
  maxArcDeviation,
  trueGoldenSpiral,
} from '../../src/utils/golden'
import { GOLDEN_B, formulaFor, radiusAt, SPIRAL_DEFAULTS } from '../../src/utils/spirals'
import { greatCircle, stageLine } from '../../src/features/race/route'
import { stages } from '../../src/data'

describe('golden ratio', () => {
  it('φ satisfies φ² = φ + 1', () => {
    expect(PHI * PHI).toBeCloseTo(PHI + 1, 12)
  })

  it('generates the Fibonacci sequence', () => {
    expect(fibonacci(10)).toEqual([1, 1, 2, 3, 5, 8, 13, 21, 34, 55])
  })

  it('successive ratios converge to φ with alternating sign', () => {
    const r = fibonacciRatios(20)
    expect(Math.abs(r.at(-1)!.error)).toBeLessThan(1e-7)
    expect(Math.sign(r[2]!.error)).toBe(-Math.sign(r[3]!.error))
  })

  it('each cut square shrinks by φ and the remainder stays golden', () => {
    const c = goldenConstruction(6)
    for (let i = 1; i < 6; i++)
      expect(c.squares[i - 1]!.size / c.squares[i]!.size).toBeCloseTo(PHI, 10)
  })

  it('puts the pole at the analytic point (φ³/(1+φ²), φ²/(1+φ²))', () => {
    const { pole } = goldenConstruction(10)
    expect(pole.x).toBeCloseTo(PHI ** 3 / (1 + PHI ** 2), 7)
    expect(pole.y).toBeCloseTo(PHI ** 2 / (1 + PHI ** 2), 7)
  })

  it('the true spiral passes through every square corner', () => {
    const n = 8
    const c = goldenConstruction(n)
    const steps = 400
    const spiral = trueGoldenSpiral(c, n, n * steps)
    arcJunctions(c).forEach((j, k) => {
      const p = spiral[k * steps]!
      expect(Math.hypot(p.x - j.x, p.y - j.y)).toBeLessThan(1e-6)
    })
  })

  it('the quarter-arc curve is an approximation, not the golden spiral', () => {
    const dev = maxArcDeviation(goldenConstruction(8))
    expect(dev).toBeGreaterThan(0.005)
    expect(dev).toBeLessThan(0.03)
  })

  it('Fibonacci tiling uses squares F(n) … 1, 1', () => {
    const f = fibonacciConstruction(6)
    expect(f.sides).toEqual([8, 5, 3, 2, 1, 1])
    const sizes = f.squares.map((s) => s.size * 8)
    sizes.forEach((s, i) => expect(s).toBeCloseTo(f.sides[i]!, 9))
  })
})

describe('spirals', () => {
  it('Archimedean spiral grows linearly', () => {
    const p = { kind: 'archimedean' as const, a: 1, b: 2, turns: 3 }
    expect(radiusAt(p, 2 * Math.PI) - radiusAt(p, 0)).toBeCloseTo(4 * Math.PI, 10)
  })

  it('logarithmic spiral grows by a constant factor per turn', () => {
    const p = { kind: 'logarithmic' as const, a: 1, b: 0.2, turns: 3 }
    expect(radiusAt(p, 4 * Math.PI) / radiusAt(p, 2 * Math.PI)).toBeCloseTo(
      Math.exp(0.4 * Math.PI),
      10,
    )
  })

  it('golden spiral grows by φ every quarter turn and equals the log spiral with b = ln φ/(π/2)', () => {
    const g = SPIRAL_DEFAULTS.golden
    expect(radiusAt(g, 1.3 + Math.PI / 2) / radiusAt(g, 1.3)).toBeCloseTo(PHI, 10)
    const log = { kind: 'logarithmic' as const, a: g.a, b: GOLDEN_B, turns: 1 }
    expect(radiusAt(log, 2.7)).toBeCloseTo(radiusAt(g, 2.7), 10)
  })

  it('shows the live formula', () => {
    expect(formulaFor({ kind: 'archimedean', a: 0.5, b: 1.25, turns: 2 }).instance).toBe(
      'r = 0.5 + 1.25θ',
    )
  })
})

describe('route reconstruction', () => {
  it('great-circle legs start and end on the named places', () => {
    const pts = greatCircle([-117.16, 32.72], [-74.01, 40.71], 10)
    expect(pts[0]![0]).toBeCloseTo(-117.16, 6)
    expect(pts.at(-1)![1]).toBeCloseTo(40.71, 6)
  })

  it('draws no line for the 1st stage, whose goal cannot be located', () => {
    expect(stageLine(stages[0]!)).toBeNull()
    expect(stageLine(stages[1]!)).not.toBeNull()
  })
})
