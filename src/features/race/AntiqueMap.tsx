import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import config from '../../data/geo/antique-map.json'
import { getLocation } from '../../data'
import { stageNodes } from './route'
import type { RaceStage } from '../../types'
import { fitGeoref, type ControlPoint } from './georef'
import { pinchView, zoomAround, type Pinch, type View } from './mapView'
import type { Moment } from './moments'
import { MomentCard, SealedMomentCard } from './MomentCard'
import { usePrefersReducedMotion } from '../../hooks/motion'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePersistedState } from '../../hooks/usePersistedState'
import { SpinMark } from '../../components/graphics/Graphics'

const W = config.image.width
const H = config.image.height
const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
const georef = fitGeoref(config.controlPoints as ControlPoint[])
const px = (c: [number, number]) => georef.project(c[0], c[1])

interface Props {
  /** Spoiler-filtered stages, in race order. */
  stages: RaceStage[]
  /** Moments with map coordinates on the visible stages, sealed ones included. */
  moments: Moment[]
  /** Moments beyond the reader's progress: drawn as blank stars with no title, art or chapter. */
  sealedIds: ReadonlySet<string>
  onRevealMoment: (id: string) => void
  selectedStageId: string | null
  onSelectStage: (id: string) => void
  resetToken: number
  /** Incremented to bring the camera back to the selected stage (e.g. "Map" in the record). */
  recentreToken?: number
  /** Screen space covered by overlaid panels, so the camera frames the route beside them. */
  padding: { top: number; right: number; bottom: number; left: number }
  /**
   * The map sits inside a scrolling page (stacked layout): the mouse wheel scrolls the page and
   * zooms the map only with Ctrl/⌘, so scrolling past the map never gets stuck in it.
   */
  wheelNeedsModifier?: boolean
  /** Touch screens: the reader switched the map to "move" mode (one finger pans the map). */
  unlocked?: boolean
}

type P = [number, number]

/** What the camera keeps framed while the reader has not moved the map by hand. */
type Follow = 'home' | 'stage' | 'free'

/** Screen-px nudges tried, in order, to keep stage badges from covering one another. */
const BADGE_NUDGES: P[] = [
  [0, 0],
  [40, -26],
  [-40, -26],
  [40, 26],
  [-40, 26],
  [0, -48],
  [0, 48],
  [80, 0],
  [-80, 0],
]

/** Cubic Bézier point. */
function bez(p0: P, c1: P, c2: P, p1: P, t: number): P {
  const u = 1 - t
  return [
    u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
    u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
  ]
}

/**
 * Builds the hand-drawn-looking route: one Catmull–Rom curve through every mapped stage point,
 * split into per-stage paths, plus a dense polyline per stage for placing stars along it.
 */
function buildRoute(stages: RaceStage[]) {
  const nodes: { p: P; stageId: string }[] = []
  for (const s of stages) {
    stageNodes(s).forEach((n, i) => {
      const p = px(n.p)
      const last = nodes[nodes.length - 1]
      if (last && Math.hypot(last.p[0] - p[0], last.p[1] - p[1]) < 1) return
      // The first point of a stage belongs to the previous stage's end.
      nodes.push({ p, stageId: i === 0 && nodes.length ? last!.stageId : s.id })
    })
  }
  const byStage = new Map<string, { d: string; samples: P[] }>()
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[i - 1]?.p ?? nodes[i]!.p
    const p1 = nodes[i]!.p
    const p2 = nodes[i + 1]!.p
    const p3 = nodes[i + 2]?.p ?? p2
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    const sid = nodes[i + 1]!.stageId
    const entry = byStage.get(sid) ?? { d: '', samples: [] }
    if (!entry.d) entry.d = `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`
    entry.d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
    for (let k = entry.samples.length ? 1 : 0; k <= 40; k++)
      entry.samples.push(bez(p1, c1, c2, p2, k / 40))
    byStage.set(sid, entry)
  }
  return { byStage, nodes }
}

function alongSamples(samples: P[], t: number): P {
  if (samples.length === 0) return [0, 0]
  const lens = [0]
  for (let i = 1; i < samples.length; i++)
    lens.push(
      lens[i - 1]! +
        Math.hypot(samples[i]![0] - samples[i - 1]![0], samples[i]![1] - samples[i - 1]![1]),
    )
  const target = lens[lens.length - 1]! * t
  const i = Math.max(
    1,
    lens.findIndex((l) => l >= target),
  )
  const f = (target - lens[i - 1]!) / Math.max(1e-6, lens[i]! - lens[i - 1]!)
  const a = samples[i - 1]!
  const b = samples[i] ?? a
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

export default function AntiqueMap({
  stages,
  moments,
  sealedIds,
  onRevealMoment,
  selectedStageId,
  onSelectStage,
  resetToken,
  recentreToken = 0,
  padding,
  wheelNeedsModifier = false,
  unlocked = false,
}: Props) {
  const box = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const reduced = usePrefersReducedMotion()
  const [cartoucheHidden, setCartoucheHidden] = usePersistedState(
    'sbr:race:cartouche-hidden',
    false,
  )
  const [size, setSize] = useState({ w: 1000, h: 640, measured: false })
  // Null while the camera follows the overview or the selected stage, so it re-frames itself when
  // the box or the panels change size (rotation, a panel opening). Set during flights and once the
  // reader moves the map by hand.
  const [userView, setView] = useState<View | null>(null)
  const [follow, setFollow] = useState<Follow>(selectedStageId ? 'stage' : 'home')
  // Touch screens: one finger scrolls the page and two fingers move the map, unless the reader
  // switches the map to "move" mode, where one finger pans it.
  const coarse = useMediaQuery('(pointer: coarse)')
  const locked = coarse && !unlocked
  const lockedRef = useRef(locked)
  useEffect(() => {
    lockedRef.current = locked
  }, [locked])
  const [hint, setHint] = useState<string | null>(null)
  const hintTimer = useRef(0)
  const flashHint = useCallback((text: string) => {
    window.clearTimeout(hintTimer.current)
    setHint(text)
    hintTimer.current = window.setTimeout(() => setHint(null), 2400)
  }, [])
  useEffect(() => () => window.clearTimeout(hintTimer.current), [])
  // A one-finger touch on the locked map, to explain why the map did not move.
  const lockedTouch = useRef<{ id: number; x: number; y: number } | null>(null)
  const [scanFailed, setScanFailed] = useState(false)
  const [hover, setHover] = useState<{ ids: string[]; pinned: boolean } | null>(null)
  // Leaving a star closes its card after a short grace, so the pointer can cross the gap to the
  // card (entering the card cancels the close and pins it).
  const closeTimer = useRef(0)
  const cancelClose = () => window.clearTimeout(closeTimer.current)
  const closeSoon = () => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => setHover((h) => (h?.pinned ? h : null)), 200)
  }
  useEffect(() => cancelClose, [])
  const anim = useRef(0)
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null)
  // Active touch/mouse pointers on the sheet (client px) and the pinch that two of them started.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ start: Pinch; v0: View } | null>(null)
  // When the last pan or pinch ended, so the click that follows it doesn't open a star.
  const gestureEnd = useRef(-Infinity)

  const route = useMemo(() => buildRoute(stages), [stages])

  // Pixel position of every moment on the scan.
  const placed = useMemo(
    () =>
      moments.map((m) => {
        let p: P
        if (m.placement === 'stage' && m.event.routePlacement !== undefined) {
          const seg = route.byStage.get(m.stage.id)
          p = seg ? alongSamples(seg.samples, m.event.routePlacement) : px(m.coordinates!)
        } else p = px(m.coordinates!)
        return { m, p }
      }),
    [moments, route],
  )

  // One numbered badge per visible stage, on its stretch of line where no star sits. A stage with
  // no drawn line (the 1st: its goal has no coordinates) gets its badge beside its first place.
  const badges = useMemo(() => {
    const out: { stage: RaceStage; p: P; offLine: boolean }[] = []
    for (const st of stages) {
      const seg = route.byStage.get(st.id)
      if (seg && seg.samples.length > 1) {
        const near = (q: P) =>
          Math.min(Infinity, ...placed.map(({ p }) => Math.hypot(p[0] - q[0], p[1] - q[1])))
        const options = [0.5, 0.35, 0.65, 0.25, 0.75].map((t) => alongSamples(seg.samples, t))
        const p =
          options.find((q) => near(q) > 140) ??
          options.reduce((a, b) => (near(b) > near(a) ? b : a))
        out.push({ stage: st, p, offLine: false })
      } else {
        const loc = getLocation(st.routeLocationIds[0]!)
        if (loc) out.push({ stage: st, p: px(loc.coordinates), offLine: true })
      }
    }
    return out
  }, [stages, route, placed])

  // Fit the whole route (or the map) into the box.
  const fitTo = useCallback(
    (x0: number, y0: number, x1: number, y1: number, pad = 60): View => {
      // Fit inside the box minus the panels, centred in what remains visible.
      const l = pad + padding.left
      const r = pad + padding.right
      const t = pad + padding.top
      const b = pad + padding.bottom
      const aw = Math.max(80, size.w - l - r)
      const ah = Math.max(80, size.h - t - b)
      const s = Math.min(aw / (x1 - x0), ah / (y1 - y0))
      return { s, tx: l + aw / 2 - ((x0 + x1) / 2) * s, ty: t + ah / 2 - ((y0 + y1) / 2) * s }
    },
    [size, padding],
  )
  // The overview frames the part of the route the reader may see (never more), beside the panels.
  const homeView = useCallback((): View => {
    const pts: P[] = [...route.byStage.values()].flatMap((seg) => seg.samples)
    for (const st of stages) {
      const loc = getLocation(st.routeLocationIds[0]!)
      if (loc) pts.push(px(loc.coordinates))
    }
    if (pts.length < 2) {
      const b = config.homeBounds
      return fitTo(b[0]!, b[1]!, b[2]!, b[3]!, 8)
    }
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    let [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    // Never closer than a region-sized frame, so one short stage still reads in context.
    const minW = 900
    const minH = 620
    if (x1 - x0 < minW) [x0, x1] = [(x0 + x1) / 2 - minW / 2, (x0 + x1) / 2 + minW / 2]
    if (y1 - y0 < minH) [y0, y1] = [(y0 + y1) / 2 - minH / 2, (y0 + y1) / 2 + minH / 2]
    // Room for the badges and stars drawn on top of the line (they keep their screen size).
    return fitTo(x0 - 90, y0 - 130, x1 + 90, y1 + 90, 12)
  }, [route, stages, fitTo])

  // The selected stage with a margin, beside the panels.
  const stageView = useCallback(
    (id: string): View | null => {
      const pts = route.byStage.get(id)?.samples ?? []
      if (pts.length === 0) {
        const st = stages.find((s) => s.id === id)
        const loc = st && getLocation(st.routeLocationIds[0]!)
        if (!loc) return null
        const [x, y] = px(loc.coordinates)
        return fitTo(x - 420, y - 300, x + 420, y + 300, 16)
      }
      const xs = pts.map((p) => p[0])
      const ys = pts.map((p) => p[1])
      const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      const padX = Math.max(160, (b[2]! - b[0]!) * 0.25)
      const padY = Math.max(160, (b[3]! - b[1]!) * 0.25)
      return fitTo(b[0]! - padX, b[1]! - padY, b[2]! + padX, b[3]! + padY, 24)
    },
    [route, stages, fitTo],
  )

  const minScale = Math.max(1e-3, Math.min(size.w / W, size.h / H) * 0.9)
  const clamp = useCallback(
    (v: View): View => {
      const s = Math.min(1.6, Math.max(minScale, v.s))
      const mx = size.w * 0.5
      const my = size.h * 0.5
      return {
        s,
        tx: Math.min(mx, Math.max(size.w - W * s - mx, v.tx)),
        ty: Math.min(my, Math.max(size.h - H * s - my, v.ty)),
      }
    },
    [minScale, size],
  )

  const followed = (): View =>
    (follow === 'stage' && selectedStageId ? stageView(selectedStageId) : null) ?? homeView()
  const view: View = userView ?? clamp(followed())
  // Swap in the detailed scan once the reader zooms in (the browser keeps it cached).
  const hi = view.s > 0.42
  // Keep the latest view for handlers that outlive a render (flights, wheel).
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })

  /**
   * Moves the camera to `target`. With `settle`, the camera goes back to following (the overview
   * or the stage) when it lands, so later layout changes re-frame it. A new call, a drag or a
   * pinch cancels the flight, so the last request always wins.
   */
  const animateTo = useCallback(
    (target: View, settle = false) => {
      cancelAnimationFrame(anim.current)
      const to = clamp(target)
      if (reduced) {
        // Reduced motion: no flight, the camera cuts to the new frame.
        setView(settle ? null : to)
        return
      }
      const from = viewRef.current
      const t0 = performance.now()
      // Short hops (neighbouring stages) take less time than crossing the continent.
      const dist =
        Math.hypot(to.tx - from.tx, to.ty - from.ty) + Math.abs(Math.log(to.s / from.s)) * 400
      const dur = Math.min(1100, Math.max(450, dist * 0.9))
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur)
        const e = 1 - Math.pow(1 - k, 4)
        // Zoom out a little mid-flight for a camera-like move.
        const dip = Math.sin(Math.PI * k) * Math.min(0.18, dist / 4000)
        const s = (from.s + (to.s - from.s) * e) * (1 - dip)
        setView({ s, tx: from.tx + (to.tx - from.tx) * e, ty: from.ty + (to.ty - from.ty) * e })
        if (k < 1) anim.current = requestAnimationFrame(step)
        else if (settle) setView(null)
      }
      anim.current = requestAnimationFrame(step)
    },
    [clamp, reduced],
  )
  /** The reader moved the map by hand: stop re-framing it and stop any flight. */
  const takeOver = () => {
    cancelAnimationFrame(anim.current)
    if (follow !== 'free') setFollow('free')
  }
  const showWhole = () => {
    setFollow('home')
    animateTo(homeView(), true)
  }
  const showStage = () => {
    if (!selectedStageId) return
    const t = stageView(selectedStageId)
    if (!t) return
    setFollow('stage')
    animateTo(t, true)
  }

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    // The observer reports the initial size too, so no synchronous measurement is needed.
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() =>
      setSize({ w: el.clientWidth, h: el.clientHeight, measured: true }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // A new selection (map, list, timeline, link, history) flies to it; clearing it flies back to
  // the overview. The first measured frame (a direct link, a reload) cuts straight there.
  const lastSel = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!size.measured) return
    const prev = lastSel.current
    lastSel.current = selectedStageId
    // The first frame already follows the selection (initial state); later changes fly. Camera
    // moves start on the next frame, and a newer selection cancels a pending one.
    if (prev === selectedStageId || prev === undefined) return
    const id = requestAnimationFrame(() => {
      if (selectedStageId) {
        const t = stageView(selectedStageId)
        setFollow(t ? 'stage' : 'home')
        animateTo(t ?? homeView(), true)
      } else {
        setFollow('home')
        animateTo(homeView(), true)
      }
    })
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStageId, size.measured])

  useEffect(() => {
    if (!resetToken) return
    const id = requestAnimationFrame(showWhole)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken])
  useEffect(() => {
    if (!recentreToken) return
    const id = requestAnimationFrame(showStage)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentreToken])

  // Wheel zoom around the pointer (non-passive so the page doesn't scroll). In the stacked layout
  // a plain wheel scrolls the page; Ctrl/⌘ + wheel (and trackpad pinch) zooms the map.
  const wheelRef = useRef({ wheelNeedsModifier, minScale, clamp, takeOver, flashHint, unlocked })
  useEffect(() => {
    wheelRef.current = { wheelNeedsModifier, minScale, clamp, takeOver, flashHint, unlocked }
  })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const c = wheelRef.current
      if (c.wheelNeedsModifier && !c.unlocked && !e.ctrlKey && !e.metaKey) {
        c.flashHint('Ctrl / ⌘ + scroll zooms the map')
        return
      }
      e.preventDefault()
      c.takeOver()
      const r = el.getBoundingClientRect()
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      setView((cur) => {
        const v = cur ?? viewRef.current
        const s = Math.min(1.6, Math.max(c.minScale, v.s * Math.exp(-e.deltaY * 0.0015)))
        return c.clamp(zoomAround(v, mx, my, s))
      })
    }
    // Two fingers on a locked map move the map, not the page (and never zoom the page).
    const onTouchMove = (e: TouchEvent) => {
      if (lockedRef.current && e.touches.length >= 2 && e.cancelable) e.preventDefault()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [])

  const zoomBy = (f: number) => {
    takeOver()
    const mx = size.w / 2
    const my = size.h / 2
    animateTo(zoomAround(view, mx, my, view.s * f))
  }
  const panBy = (dx: number, dy: number) => {
    takeOver()
    setView(clamp({ ...view, tx: view.tx + dx, ty: view.ty + dy }))
  }

  // Midpoint (relative to the box) and distance of the first two pointers.
  const pinchState = (): Pinch | null => {
    const pts = [...pointers.current.values()]
    if (pts.length < 2 || !box.current) return null
    const r = box.current.getBoundingClientRect()
    const [a, b] = [pts[0]!, pts[1]!]
    return {
      x: (a.x + b.x) / 2 - r.left,
      y: (a.y + b.y) / 2 - r.top,
      d: Math.hypot(a.x - b.x, a.y - b.y),
    }
  }
  // After a pinch ends with one finger still down, continue as a drag from where it is now.
  const restartDrag = (v: View) => {
    const rest = [...pointers.current.values()][0]
    // On a locked touch map one finger never pans, even after a pinch.
    drag.current =
      rest && !lockedRef.current ? { x: rest.x, y: rest.y, tx: v.tx, ty: v.ty, moved: true } : null
  }
  const releasePointer = (id: number, cancelled = false) => {
    // The browser took a one-finger swipe on the locked map to scroll the page: say how to move it.
    if (lockedTouch.current?.id === id) {
      if (cancelled && !pinch.current) flashHint('Use two fingers to move the map')
      lockedTouch.current = null
    }
    if (!pointers.current.delete(id)) return
    if (pinch.current && pointers.current.size < 2) {
      pinch.current = null
      gestureEnd.current = performance.now()
      restartDrag(view)
      return
    }
    if (pointers.current.size === 0) {
      if (drag.current?.moved) gestureEnd.current = performance.now()
      else if (drag.current) setHover(null)
      drag.current = null
    }
  }

  // Group stars that would overlap on screen at the current zoom.
  const groups = useMemo(() => {
    if (!view) return []
    const out: { p: P; items: typeof placed }[] = []
    for (const it of placed) {
      const sx = it.p[0] * view.s
      const sy = it.p[1] * view.s
      const g = out.find((o) => Math.hypot(o.p[0] * view.s - sx, o.p[1] * view.s - sy) < 26)
      if (g) g.items.push(it)
      else out.push({ p: it.p, items: [it] })
    }
    return out
  }, [placed, view])

  // Badges keep their screen size, so at overview scale neighbours (stages 8 and 9 end a few
  // miles apart) would cover one another: nudge each one to the first free spot near its line.
  // Stars count as obstacles too, so a badge never half-covers a star's hit area (WCAG 2.5.8).
  const badgeNudges = useMemo(() => {
    const taken: P[] = []
    const stars = groups.map((g): P => [g.p[0] * view.s, g.p[1] * view.s])
    return badges.map(({ p, offLine }) => {
      const x = p[0] * view.s
      const y = p[1] * view.s + (offLine ? -32 : 0)
      // A nudge never pushes a badge out of the map box (it stays tappable at the edges).
      const inside = (n: P) => {
        const sx = x + n[0] + view.tx
        const sy = y + n[1] + view.ty
        return sx >= 24 && sx <= size.w - 24 && sy >= 24 && sy <= size.h - 24
      }
      const free = (n: P) =>
        taken.every((q) => Math.hypot(q[0] - (x + n[0]), q[1] - (y + n[1])) >= 42) &&
        stars.every((q) => Math.hypot(q[0] - (x + n[0]), q[1] - (y + n[1])) >= 36)
      const n =
        BADGE_NUDGES.find((c) => inside(c) && free(c)) ??
        BADGE_NUDGES.find(inside) ??
        BADGE_NUDGES[0]!
      taken.push([x + n[0], y + n[1]])
      return [n[0], n[1] + (offLine ? -32 : 0)] as P
    })
  }, [badges, groups, view.s, view.tx, view.ty, size.w, size.h])

  const start = getLocation('san-diego')!.coordinates
  const finish = getLocation('trinity-church')!.coordinates
  const [sx, sy] = px(start)
  const [fx, fy] = px(finish)

  const hovered = hover ? placed.filter((x) => hover.ids.includes(x.m.id)) : []
  const anchor = hovered[0]
  const card =
    view && anchor
      ? (() => {
          const ax = anchor.p[0] * view.s + view.tx
          const ay = anchor.p[1] * view.s + view.ty
          const cw = Math.min(290, size.w - 16)
          // Beside the star when there is room (the gap clears the card's slide-in), otherwise
          // above or below it, so the card never opens under the pointer that opened it.
          const gap = 40
          if (ax + gap + cw <= size.w - 8)
            return { left: ax + gap, top: Math.min(Math.max(8, ay - 120), size.h - 40), w: cw }
          if (ax - gap - cw >= 8)
            return { left: ax - gap - cw, top: Math.min(Math.max(8, ay - 120), size.h - 40), w: cw }
          const left = Math.min(Math.max(8, ax - cw / 2), size.w - 8 - cw)
          return ay > size.h / 2
            ? { left, bottom: size.h - ay + 30, w: cw }
            : { left, top: ay + 30, w: cw }
        })()
      : null

  return (
    <div
      ref={box}
      className="relative h-full w-full overflow-hidden bg-[#cdbb94] select-none"
      // Locked (touch, default): the browser scrolls the page with one finger; two-finger moves are
      // claimed in the touchmove listener. Unlocked: every gesture belongs to the map.
      style={{ touchAction: locked ? 'pan-x pan-y' : 'none' }}
      data-gestures={locked ? 'two-finger' : 'map'}
      tabIndex={0}
      role="region"
      aria-label="1890 map of the race route. Plus and minus keys zoom, arrow keys pan, 0 shows the whole route; the stage numbers and stars are buttons."
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget && e.key !== 'Escape') return
        const step = 80
        if (e.key === '+' || e.key === '=') zoomBy(1.4)
        else if (e.key === '-') zoomBy(1 / 1.4)
        else if (e.key === 'ArrowLeft') panBy(step, 0)
        else if (e.key === 'ArrowRight') panBy(-step, 0)
        else if (e.key === 'ArrowUp') panBy(0, step)
        else if (e.key === 'ArrowDown') panBy(0, -step)
        else if (e.key === '0' || e.key === 'Home') showWhole()
        else if (e.key === 'Escape') setHover(null)
        else return
        e.preventDefault()
      }}
      onPointerDown={(e) => {
        const el = e.currentTarget as HTMLElement
        // A press on a star, card or control stays a tap, but it can still be the first finger
        // of a pinch, so every pointer is tracked; only the sheet itself starts a pan.
        const onUi = !!(e.target as HTMLElement).closest(
          '[data-star],[data-stage],[data-card],[data-ctrl]',
        )
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (pointers.current.size === 1 && e.pointerType === 'touch' && lockedRef.current) {
          // One finger on the locked map: leave it to the page (taps still reach the buttons).
          lockedTouch.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          return
        }
        if (pointers.current.size === 2) {
          const start = pinchState()
          if (start) {
            takeOver()
            lockedTouch.current = null
            pinch.current = { start, v0: view }
            drag.current = null
            setHover(null)
            for (const id of pointers.current.keys()) {
              try {
                el.setPointerCapture(id)
              } catch {
                // The pointer may already be gone; the gesture still works without capture.
              }
            }
          }
        } else if (pointers.current.size === 1 && !onUi) {
          cancelAnimationFrame(anim.current)
          drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false }
          el.setPointerCapture(e.pointerId)
        }
      }}
      onClickCapture={(e) => {
        if (performance.now() - gestureEnd.current < 350) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      onPointerMove={(e) => {
        if (!pointers.current.has(e.pointerId)) return
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const lt = lockedTouch.current
        if (lt?.id === e.pointerId && !pinch.current) {
          // Sideways swipes do not scroll the page either, so explain them too.
          if (
            Math.abs(e.clientX - lt.x) > 24 &&
            Math.abs(e.clientX - lt.x) > Math.abs(e.clientY - lt.y)
          )
            flashHint('Use two fingers to move the map')
          return
        }
        const p = pinch.current
        if (p) {
          const now = pinchState()
          if (!now) return
          const v = pinchView(p.v0, p.start, now)
          const s = Math.min(1.6, Math.max(minScale, v.s))
          setView(clamp(s === v.s ? v : zoomAround(v, now.x, now.y, s)))
          return
        }
        const d = drag.current
        if (!d) return
        const dx = e.clientX - d.x
        const dy = e.clientY - d.y
        if (!d.moved && Math.abs(dx) + Math.abs(dy) <= 3) return
        if (!d.moved) takeOver()
        d.moved = true
        setView(clamp({ ...view, tx: d.tx + dx, ty: d.ty + dy }))
      }}
      onPointerUp={(e) => releasePointer(e.pointerId)}
      onPointerCancel={(e) => releasePointer(e.pointerId, true)}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('[data-star],[data-stage],[data-card],[data-ctrl]'))
          return
        const r = box.current!.getBoundingClientRect()
        takeOver()
        animateTo(zoomAround(view, e.clientX - r.left, e.clientY - r.top, view.s * 1.8))
      }}
    >
      {view && (
        <div
          data-sheet
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: W,
            height: H,
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`,
          }}
        >
          <img
            src={asset(config.image.lo)}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full"
            style={{ imageRendering: 'auto' }}
            onError={() => setScanFailed(true)}
          />
          {hi && (
            <img
              src={asset(config.image.hi)}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full"
              decoding="async"
            />
          )}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* The selected stretch is drawn last, so it sits on top of its neighbours. */}
            {[...route.byStage]
              .sort(([a], [b]) => Number(a === selectedStageId) - Number(b === selectedStageId))
              .map(([sid, seg]) => {
                const sel = sid === selectedStageId
                const dim = !!selectedStageId && !sel
                return (
                  <g key={sid} data-route={sid} data-selected={sel || undefined}>
                    <path
                      d={seg.d}
                      fill="none"
                      stroke={sel ? '#d5f542' : '#f2ece0'}
                      strokeOpacity={sel ? 1 : dim ? 0.4 : 0.55}
                      strokeWidth={(sel ? 16 : 9) / view.s}
                      strokeLinecap="round"
                    />
                    <path
                      d={seg.d}
                      fill="none"
                      stroke={sel ? '#c92c48' : '#a51d1d'}
                      strokeOpacity={dim ? 0.7 : 1}
                      strokeWidth={(sel ? 8 : 5) / view.s}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Wide invisible stroke: the line itself is an easy target. */}
                    <path
                      d={seg.d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={22 / view.s}
                      strokeLinecap="round"
                      style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
                      onClick={() => onSelectStage(sid)}
                    />
                  </g>
                )
              })}
          </svg>
          {/* Start ring at San Diego and the finish star at Trinity Church, as on period route maps. */}
          <span
            className="absolute size-6 rounded-full border-[3px] border-ink bg-ivory"
            style={{ left: sx, top: sy, transform: `translate(-50%,-50%) scale(${1 / view.s})` }}
            title="Start: San Diego Beach"
          />
          {stages.some((s) => s.number === 9) && (
            <svg
              viewBox="0 0 24 24"
              className="absolute size-12 text-ink"
              style={{ left: fx, top: fy, transform: `translate(-50%,-50%) scale(${1 / view.s})` }}
              aria-hidden="true"
            >
              <path
                d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
                fill="currentColor"
              />
            </svg>
          )}
          {badges.map(({ stage: st, p }, i) => {
            const sel = st.id === selectedStageId
            const [nx, ny] = badgeNudges[i] ?? [0, 0]
            return (
              <button
                key={st.id}
                type="button"
                data-stage
                aria-label={`Stage ${st.number}: ${st.from} to ${st.to}`}
                aria-pressed={sel}
                onClick={() => {
                  // Picking the stage that is already open brings the camera back to it.
                  if (sel) showStage()
                  else onSelectStage(st.id)
                }}
                // The ::before ring widens the touch target to 44 px without a bigger badge.
                className={`poster absolute grid cursor-pointer place-items-center border-[3px] px-1 leading-none transition-colors before:absolute before:-inset-[7px] before:content-[''] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-lime ${
                  sel
                    ? 'h-11 min-w-11 border-ink bg-lime text-3xl text-ink shadow-[4px_4px_0_#c92c48] outline-[3px] outline-ink'
                    : 'h-[30px] min-w-[30px] border-ivory bg-ink text-xl text-ivory shadow-[3px_3px_0_#121116] hover:bg-crimson'
                }`}
                style={{
                  left: p[0],
                  top: p[1],
                  // Nudges (and the lift of off-line badges above the start ring) are screen px.
                  transform: `translate(-50%,-50%) scale(${1 / view.s}) translate(${nx}px, ${ny}px)`,
                  zIndex: sel ? 6 : 3,
                }}
              >
                {st.number}
              </button>
            )
          })}
          {groups.map((g) => {
            const ids = g.items.map((i) => i.m.id)
            const active = hover && ids.some((id) => hover.ids.includes(id))
            const open = g.items.filter((i) => !sealedIds.has(i.m.id))
            const sealedCount = g.items.length - open.length
            const allSealed = open.length === 0
            // Name the stages of the sealed moments themselves, not of the cluster's first star.
            const sealedStages = [
              ...new Set(g.items.filter((i) => sealedIds.has(i.m.id)).map((i) => i.m.stage.number)),
            ].sort((a, b) => a - b)
            const sealedText = `${sealedCount} sealed ${sealedCount === 1 ? 'moment' : 'moments'} on ${sealedStages.length === 1 ? 'stage' : 'stages'} ${sealedStages.join(', ')}`
            const label =
              g.items.length === 1
                ? allSealed
                  ? `Sealed moment on stage ${g.items[0]!.m.stage.number}`
                  : `${open[0]!.m.event.title}, chapter ${open[0]!.m.event.chapter}`
                : [
                    open.length
                      ? `${open.length} ${open.length === 1 ? 'moment' : 'moments'}: ${open.map((i) => i.m.event.title).join('; ')}`
                      : '',
                    sealedCount ? sealedText : '',
                  ]
                    .filter(Boolean)
                    .join('. ')
            return (
              <button
                key={ids.join('|')}
                type="button"
                data-star
                aria-label={label}
                className="absolute before:absolute before:-inset-1.5 before:content-['']"
                style={{
                  left: g.p[0],
                  top: g.p[1],
                  transform: `translate(-50%,-50%) scale(${1 / view.s})`,
                  zIndex: active ? 5 : 2,
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse') return
                  cancelClose()
                  setHover({ ids, pinned: false })
                }}
                onPointerLeave={(e) => e.pointerType === 'mouse' && !hover?.pinned && closeSoon()}
                onFocus={() => setHover({ ids, pinned: false })}
                onClick={() => {
                  if (g.items.length === 1 && !allSealed && hover?.ids.join() === ids.join()) {
                    navigate(`/race/moments/${g.items[0]!.m.slug}`)
                  } else setHover({ ids, pinned: true })
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`size-8 drop-shadow-[2px_2px_0_#121116] transition-transform duration-200 ${active ? 'scale-150' : ''}`}
                  aria-hidden="true"
                >
                  {allSealed ? (
                    // Sealed: an ink star with a dashed ivory edge, like the redaction tape.
                    <path
                      d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
                      fill={active ? '#d5f542' : '#121116'}
                      stroke="#f2ece0"
                      strokeWidth="1.6"
                      strokeDasharray="2.2 1.6"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <path
                      d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
                      fill={
                        active
                          ? '#d5f542'
                          : open[0]!.m.placement === 'stage'
                            ? '#cba35c'
                            : '#c92c48'
                      }
                      stroke="#121116"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  )}
                </svg>
                {g.items.length > 1 && (
                  <span className="absolute -top-2 -right-3 grid size-6 place-items-center rounded-full border-2 border-ink bg-crimson font-mono text-xs font-semibold text-ivory">
                    {g.items.length}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* Hover / tap card */}
      {card && hovered.length > 0 && (
        <div
          data-card
          className="panel-in absolute z-20 space-y-2"
          style={{ left: card.left, top: card.top, bottom: card.bottom, width: card.w }}
          onPointerEnter={() => {
            cancelClose()
            setHover((h) => (h ? { ...h, pinned: true } : h))
          }}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
        >
          {hovered.length === 1 ? (
            sealedIds.has(hovered[0]!.m.id) ? (
              <SealedMomentCard
                moment={hovered[0]!.m}
                onReveal={() => onRevealMoment(hovered[0]!.m.id)}
              />
            ) : (
              <MomentCard moment={hovered[0]!.m} />
            )
          ) : (
            <div className="max-h-[22rem] space-y-2 overflow-y-auto pr-1">
              {hovered.map((h) =>
                sealedIds.has(h.m.id) ? (
                  <SealedMomentCard
                    key={h.m.id}
                    moment={h.m}
                    onReveal={() => onRevealMoment(h.m.id)}
                  />
                ) : (
                  <MomentCard key={h.m.id} moment={h.m} compact />
                ),
              )}
            </div>
          )}
          {hovered.some((h) => h.m.placement === 'stage' && !sealedIds.has(h.m.id)) && (
            <p className="catalog bg-ink px-2 py-1 text-ivory">
              Position along the stage is illustrative.
            </p>
          )}
        </div>
      )}

      {scanFailed && (
        <p
          role="status"
          className="absolute inset-x-3 top-1/2 z-20 -translate-y-1/2 border-[3px] border-ink bg-ivory p-4 text-sm shadow-[6px_6px_0_#121116]"
        >
          The 1890 map scan could not be loaded. The stage list and every stage record still work;
          try the modern map or reload the page.
        </p>
      )}

      {/* Short explanations (gesture mode, wheel) — announced politely, never in the way. */}
      <p
        aria-live="polite"
        className={`pointer-events-none absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 bg-ink/90 px-4 py-2 text-center text-ivory transition-opacity duration-200 ${hint ? 'opacity-100' : 'opacity-0'}`}
      >
        <span className="poster text-xl whitespace-nowrap">{hint}</span>
      </p>

      {/* Zoom */}
      <div
        data-ctrl
        className="absolute top-3 right-3 z-10 flex flex-col border-[3px] border-ink bg-ivory shadow-[4px_4px_0_#121116]"
      >
        <button
          type="button"
          className="poster size-11 text-2xl hover:bg-lime"
          onClick={() => zoomBy(1.5)}
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          className="poster size-11 border-t-[3px] border-ink text-2xl hover:bg-lime"
          onClick={() => zoomBy(1 / 1.5)}
          aria-label="Zoom out"
        >
          −
        </button>
      </div>

      {/* Camera: back to the open stage (after moving away from it) and the whole route. Kept
          left of the open record so it is never hidden under it. */}
      <div
        data-ctrl
        className="absolute bottom-3 z-10 flex flex-col items-end gap-2"
        style={{ right: (padding.right > 40 ? padding.right : 0) + 12 }}
      >
        {selectedStageId && follow === 'free' && (
          <button
            type="button"
            onClick={showStage}
            className="poster flex min-h-11 items-center gap-2 border-[3px] border-ink bg-lime px-3 text-lg leading-none shadow-[4px_4px_0_#121116] hover:bg-ivory"
          >
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
              <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="12" cy="12" r="2.5" fill="currentColor" />
              <path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" strokeWidth="2.5" />
            </svg>
            Back to stage {stages.find((s) => s.id === selectedStageId)?.number}
          </button>
        )}
        <button
          type="button"
          onClick={showWhole}
          aria-pressed={follow === 'home'}
          className={`poster flex min-h-11 items-center gap-2 border-[3px] border-ink px-3 text-lg leading-none shadow-[4px_4px_0_#121116] ${follow === 'home' ? 'bg-ink text-lime' : 'bg-ivory hover:bg-lime'}`}
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path
              d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
          </svg>
          Whole route
        </button>
      </div>

      {/* Original cartouche (the archive's own mark, not the series logo). Hidden while a record
          is open beside the map. */}
      {!cartoucheHidden && padding.right <= 40 && (
        <div
          data-ctrl
          className="pointer-events-none absolute right-3 bottom-[4.75rem] z-10 hidden w-56 -rotate-2 border-[3px] border-ink bg-ivory/95 p-3 text-center shadow-[6px_6px_0_#121116] lg:block"
        >
          <button
            type="button"
            aria-label="Hide this note"
            onClick={() => setCartoucheHidden(true)}
            className="pointer-events-auto absolute top-1 right-1 grid size-6 place-items-center border-2 border-ink bg-ivory text-ink hover:bg-lime"
          >
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" fill="none" />
            </svg>
          </button>
          <SpinMark size={34} className="mx-auto text-crimson" />
          <p className="poster mt-1 text-2xl leading-none">Steel Ball Run</p>
          <p className="editorial text-sm">Route of the race, 1890</p>
          <p className="catalog mt-2 text-[0.6rem] leading-tight">
            Base map: {config.image.credit}. Route: approximate reconstruction.
          </p>
        </div>
      )}
    </div>
  )
}
