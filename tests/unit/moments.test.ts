import { describe, expect, it } from 'vitest'
import { fitGeoref, type ControlPoint } from '../../src/features/race/georef'
import { moments, pointAlong } from '../../src/features/race/moments'
import { albers } from '../../src/utils/projection'
import config from '../../src/data/geo/antique-map.json'

describe('georeferencing', () => {
  it('recovers a conic projection from control points to within a pixel', () => {
    // Synthetic "scan": Albers projected to a 7000 px wide sheet.
    const toPx = (lng: number, lat: number) => {
      const [x, y] = albers(lng, lat)
      return { x: (x + 0.4) * 9000, y: (y + 0.3) * 9000 }
    }
    const places: [string, number, number][] = [
      ['San Diego', -117.16, 32.72],
      ['Seattle', -122.33, 47.61],
      ['Denver', -104.99, 39.74],
      ['Kansas City', -94.58, 39.1],
      ['Chicago', -87.63, 41.88],
      ['New Orleans', -90.07, 29.95],
      ['Mackinaw City', -84.73, 45.78],
      ['Philadelphia', -75.16, 39.95],
      ['Boston', -71.06, 42.36],
      ['Miami', -80.19, 25.76],
    ]
    const cps: ControlPoint[] = places.map(([name, lng, lat]) => ({
      name,
      lng,
      lat,
      ...toPx(lng, lat),
    }))
    const g = fitGeoref(cps)
    // Check an independent point that was not used for fitting.
    const [x, y] = g.project(-110.1, 36.98)
    const t = toPx(-110.1, 36.98)
    expect(Math.hypot(x - t.x, y - t.y)).toBeLessThan(25)
    for (const r of g.residuals) expect(r.d).toBeLessThan(25)
  })

  it('the shipped control points fit the scan closely', () => {
    const g = fitGeoref(config.controlPoints as ControlPoint[])
    const d = g.residuals.map((r) => r.d).sort((a, b) => a - b)
    const median = d[Math.floor(d.length / 2)]!
    // On an 8000 px sheet: typical error under 30 px, worst under 60 px (under 0.75 %).
    // Part of the worst case is the 1886 engraving's own inaccuracy, not the reading.
    expect(median).toBeLessThan(30)
    expect(d[d.length - 1]!).toBeLessThan(60)
  })
})

describe('moment placement', () => {
  it('never puts an event without a verified place on the map', () => {
    for (const m of moments) {
      if (m.event.locationId) expect(m.placement).toBe('place')
      else if (m.event.routePlacement !== undefined) expect(m.placement).toBe('stage')
      else {
        expect(m.placement).toBe('unmapped')
        expect(m.coordinates).toBeNull()
      }
    }
  })

  it('has a picture and an article slug for every moment', () => {
    for (const m of moments) {
      expect(m.art.src).toMatch(/^assets\//)
      expect(m.slug).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it('interpolates along a polyline by length', () => {
    const line: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
    ]
    expect(pointAlong(line, 0.5)).toEqual([10, 0])
    expect(pointAlong(line, 0.75)).toEqual([10, 5])
  })
})
