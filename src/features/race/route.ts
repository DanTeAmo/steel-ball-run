import { getLocation, stages } from '../../data'
import type { RaceStage } from '../../types'

const RAD = Math.PI / 180

/** Points along the great circle between two [lng, lat] positions (inclusive). */
export function greatCircle(
  a: [number, number],
  b: [number, number],
  steps = 32,
): [number, number][] {
  const [l1, p1] = [a[0] * RAD, a[1] * RAD]
  const [l2, p2] = [b[0] * RAD, b[1] * RAD]
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2,
      ),
    )
  if (d < 1e-9) return [a, b]
  const out: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    const A = Math.sin((1 - f) * d) / Math.sin(d)
    const B = Math.sin(f * d) / Math.sin(d)
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2)
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2)
    const z = A * Math.sin(p1) + B * Math.sin(p2)
    out.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD])
  }
  return out
}

/** Ordered [lng, lat] points of a stage: its real places plus any unnamed shaping points. */
export function stageNodes(stage: RaceStage): { p: [number, number]; id: string | null }[] {
  const out: { p: [number, number]; id: string | null }[] = []
  for (const id of stage.routeLocationIds) {
    const c = getLocation(id)?.coordinates
    if (!c) continue
    out.push({ p: c, id })
    for (const v of stage.routeVia ?? [])
      if (v.after === id) for (const p of v.points) out.push({ p, id: null })
  }
  return out
}

/** The ordered coordinates of a stage, or null when it has fewer than two mapped points. */
export function stageLine(stage: RaceStage): [number, number][] | null {
  const pts = stageNodes(stage).map((n) => n.p)
  if (pts.length < 2) return null
  const line: [number, number][] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = greatCircle(pts[i]!, pts[i + 1]!, 24)
    line.push(...(i === 0 ? seg : seg.slice(1)))
  }
  return line
}

export interface RouteFeature {
  type: 'Feature'
  properties: { stageId: string; number: number; startChapter: number; precision: 'approximate' }
  geometry: { type: 'LineString'; coordinates: [number, number][] }
}

/**
 * Approximate route reconstruction: straight great-circle legs between the real-world
 * places the manga names for each stage. The manga does not give exact trail geometry.
 */
export function routeFeatures(visible: (stage: RaceStage) => boolean): {
  type: 'FeatureCollection'
  features: RouteFeature[]
} {
  const features: RouteFeature[] = []
  for (const s of stages) {
    if (!visible(s)) continue
    const line = stageLine(s)
    if (!line) continue
    features.push({
      type: 'Feature',
      properties: {
        stageId: s.id,
        number: s.number,
        startChapter: s.startChapter,
        precision: 'approximate',
      },
      geometry: { type: 'LineString', coordinates: line },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** Fraction of the race (by stage count) begun by `chapter`, for the journey indicator. */
export function journeyProgress(chapter: number): { started: number; finished: number } {
  return {
    started: stages.filter((s) => s.startChapter <= chapter).length,
    finished: stages.filter((s) => s.endChapter <= chapter).length,
  }
}
