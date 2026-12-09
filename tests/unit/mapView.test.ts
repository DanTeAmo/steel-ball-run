import { describe, expect, it } from 'vitest'
import { pinchView, zoomAround, type View } from '../../src/features/race/mapView'

const toScreen = (v: View, x: number, y: number) => [x * v.s + v.tx, y * v.s + v.ty]

describe('map view maths', () => {
  it('zoomAround keeps the anchor point fixed on screen', () => {
    const v: View = { s: 0.2, tx: -100, ty: 40 }
    const z = zoomAround(v, 300, 200, 0.5)
    expect(z.s).toBe(0.5)
    // The sheet point under (300, 200) before the zoom is still there after it.
    const wx = (300 - v.tx) / v.s
    const wy = (200 - v.ty) / v.s
    const [sx, sy] = toScreen(z, wx, wy)
    expect(sx).toBeCloseTo(300)
    expect(sy).toBeCloseTo(200)
  })

  it('pinchView scales by the change in finger distance', () => {
    const v0: View = { s: 0.2, tx: 0, ty: 0 }
    const v = pinchView(v0, { x: 100, y: 100, d: 100 }, { x: 100, y: 100, d: 250 })
    expect(v.s).toBeCloseTo(0.5)
  })

  it('pinchView keeps the sheet point under the fingers and follows a two-finger pan', () => {
    const v0: View = { s: 0.3, tx: -50, ty: 20 }
    const start = { x: 200, y: 150, d: 80 }
    const now = { x: 260, y: 110, d: 160 }
    const v = pinchView(v0, start, now)
    const wx = (start.x - v0.tx) / v0.s
    const wy = (start.y - v0.ty) / v0.s
    const [sx, sy] = toScreen(v, wx, wy)
    expect(sx).toBeCloseTo(now.x)
    expect(sy).toBeCloseTo(now.y)
  })

  it('pinchView ignores a degenerate start distance', () => {
    const v0: View = { s: 0.3, tx: 5, ty: 6 }
    const v = pinchView(v0, { x: 0, y: 0, d: 0 }, { x: 10, y: 0, d: 50 })
    expect(v.s).toBe(0.3)
    expect(v.tx).toBe(15)
  })
})
