/**
 * QA audit (Map & Data): regression guards for data rules that validate.ts does not cover, plus
 * `it.fails` cases for confirmed defects. Each `it.fails` documents a bug: it starts to fail (i.e.
 * passes its assertion) once the bug is fixed, and should then become a plain `it`.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { render, renderHook, screen } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../../src/app/router'
import { SpoilerProvider } from '../../src/features/spoilers/SpoilerContext'
import { DEFAULT_SETTINGS, type SpoilerSettings } from '../../src/features/spoilers/spoilerStore'
import { characters, events, getLocation, locations, stages } from '../../src/data'
import assets from '../../src/data/assets.json'
import config from '../../src/data/geo/antique-map.json'
import { fitGeoref, type ControlPoint } from '../../src/features/race/georef'
import { moments, STAGE_PHOTO, type Moment } from '../../src/features/race/moments'
import AntiqueMap from '../../src/features/race/AntiqueMap'
import { usePersistedState } from '../../src/hooks/usePersistedState'

// Files deployed under public/ (keys only: the loaders are never called).
const onDisk = new Set(
  Object.keys(import.meta.glob('../../public/assets/**/*.webp')).map((k) =>
    k.replace('../../public/', ''),
  ),
)
const assetPaths = new Set(assets.map((a) => a.path))

function renderAt(path: string, settings: Partial<SpoilerSettings> = {}) {
  const initial = { ...DEFAULT_SETTINGS, configured: true, ...settings }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    createElement(SpoilerProvider, {
      initial,
      children: createElement(RouterProvider, { router }),
    }),
  )
  return router
}

describe('data rules not covered by validate.ts', () => {
  it('every character portrait and moment/stage photo exists under public/ and is recorded in assets.json', () => {
    const files = [
      ...characters.flatMap((c) => (c.portrait ? [c.portrait] : [])),
      ...moments.map((m) => m.art.src),
      ...Object.values(STAGE_PHOTO).map((p) => p.src),
    ]
    for (const f of new Set(files)) {
      expect(onDisk.has(f), `${f} missing on disk`).toBe(true)
      expect(assetPaths.has(f), `${f} not recorded in assets.json`).toBe(true)
    }
  })

  it('stage routes are continuous: each stage starts where the previous mapped stage ended', () => {
    for (let i = 1; i < stages.length; i++) {
      const prev = stages[i - 1]!.routeLocationIds
      expect(stages[i]!.routeLocationIds[0], stages[i]!.id).toBe(prev[prev.length - 1])
    }
  })

  it('no event is dated before the chapter gate of the place it is plotted at', () => {
    for (const e of events) {
      if (!e.locationId) continue
      expect(e.chapter, e.id).toBeGreaterThanOrEqual(getLocation(e.locationId)!.chapter)
    }
  })

  it('every mapped place projects inside the 1890 sheet and its home frame', () => {
    const g = fitGeoref(config.controlPoints as ControlPoint[])
    const [x0, y0, x1, y1] = config.homeBounds as [number, number, number, number]
    for (const l of locations) {
      const [x, y] = g.project(...l.coordinates)
      expect(Number.isFinite(x) && Number.isFinite(y), l.id).toBe(true)
      expect(x > x0 && x < x1 && y > y0 && y < y1, `${l.id} at ${x},${y}`).toBe(true)
    }
  })
})

describe('confirmed defects', () => {
  // usePersistedState: with `initial = null`, typeof null is "object" but the null guard sends it
  // down the primitive branch, where typeof stored boolean !== typeof null, so it is discarded.
  // RacePage's `sbr:race:legend-open` preference is therefore never restored after a reload.
  it('usePersistedState restores a stored boolean when the initial value is null', () => {
    localStorage.setItem('sbr:race:legend-open', 'false')
    const { result } = renderHook(() =>
      usePersistedState<boolean | null>('sbr:race:legend-open', null),
    )
    expect(result.current[0]).toBe(false)
  })

  // RacePage visibleLocations: in "Selected stage only" mode, `only.has(l.id) || l.id === placeId`
  // skips the chapter gate, and the panel treats "in visibleLocations" as permission to show it.
  it('control: a sealed place opened by ?place= is sealed in the default mode', async () => {
    renderAt('/race/1st-stage?place=trinity-church', { maxChapter: 5 })
    await screen.findByRole('heading', { name: 'The Race' })
    expect(await screen.findByText(/Sealed until/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Trinity Church' })).toBeNull()
  })

  // Fixed (BUG-002).
  it('a sealed place opened by ?place= stays sealed in "selected stage only" mode', async () => {
    localStorage.setItem('sbr:race:only-selected', 'true')
    renderAt('/race/1st-stage?place=trinity-church', { maxChapter: 5 })
    await screen.findByRole('heading', { name: 'The Race' })
    // Leak: the LocationPanel renders the place name and its note at chapter 5 (gate: ch. 91).
    expect(screen.queryByRole('heading', { name: 'Trinity Church' })).toBeNull()
    expect(screen.queryByText(/finish line of the race/)).toBeNull()
  })

  // MomentPage hides the picture of a character whose dossier is still sealed, but the
  // <figcaption> still prints m.art.alt ("<Name>, artwork by Hirohiko Araki").
  it('a moment page does not caption artwork it has withheld', async () => {
    renderAt('/race/moments/the-president', {
      maxChapter: 10,
      revealed: ['event:ev-valentine-appears'],
    })
    expect(
      await screen.findByRole('heading', { name: 'The President appears' }),
    ).toBeInTheDocument()
    expect(screen.queryByAltText(/Funny Valentine/)).toBeNull() // picture correctly withheld
    expect(screen.queryByText(/Funny Valentine, artwork by Hirohiko Araki/)).toBeNull()
  })

  // AntiqueMap group label: "N sealed moments on stage X" uses g.items[0]'s stage, which is the
  // first (usually open) item of the group, not the stage of the sealed items. Latent with today's
  // data (no mixed-stage cluster at home zoom) so a synthetic cluster is used.
  it('a mixed star cluster names the stage of its sealed moment', () => {
    const open = moments.find((m) => m.id === 'ev-gettysburg')! // stage 7, at Gettysburg
    const base = moments.find((m) => m.id === 'ev-independence-hall')! // stage 8
    const sealed: Moment = { ...base, coordinates: open.coordinates }
    render(
      createElement(SpoilerProvider, {
        initial: { ...DEFAULT_SETTINGS, configured: true, maxChapter: 60 },
        children: createElement(MemoryRouter, {
          children: createElement(AntiqueMap, {
            stages: stages.filter((s) => s.number <= 8),
            moments: [open, sealed],
            sealedIds: new Set([sealed.id]),
            onRevealMoment: () => {},
            selectedStageId: null,
            onSelectStage: () => {},
            resetToken: 0,
            padding: { top: 0, right: 0, bottom: 0, left: 0 },
          }),
        }),
      }),
    )
    const star = screen.getByRole('button', { name: /sealed moment/ })
    expect(star.getAttribute('aria-label')).toMatch(/on stage 8/)
  })

  // AntiqueMap.homeView: s = min((w - 32)/…, (h - 32)/…) is negative for a box under 32 px (and
  // for a 0×0 box, e.g. display:none), so the sheet is drawn with a negative scale (mirrored).
  // Unclamped until the first user gesture; a later zoomAround from s = 0 then yields NaN.
  it('the 1890 map keeps a positive, finite scale in a zero-size box', () => {
    const RO = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        this.cb([], this as unknown as ResizeObserver)
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
    try {
      const { container } = render(
        createElement(SpoilerProvider, {
          initial: { ...DEFAULT_SETTINGS, configured: true, maxChapter: 95 },
          children: createElement(MemoryRouter, {
            children: createElement(AntiqueMap, {
              stages,
              moments: [],
              sealedIds: new Set<string>(),
              onRevealMoment: () => {},
              selectedStageId: null,
              onSelectStage: () => {},
              resetToken: 0,
              padding: { top: 0, right: 0, bottom: 0, left: 0 },
            }),
          }),
        }),
      )
      const sheet = container.querySelector<HTMLElement>('[data-sheet]')!
      const s = Number(/scale\(([^)]+)\)/.exec(sheet.style.transform)![1])
      expect(Number.isFinite(s) && s > 0).toBe(true)
    } finally {
      globalThis.ResizeObserver = RO
    }
  })
})

describe('Fixed (BUG-009, BUG-026): a place on a visible stage keeps its own gate', () => {
  it('at ch. 45 the 6th stage record does not name the Straits of Mackinac (ch. 52)', async () => {
    renderAt('/race/6th-stage', { maxChapter: 45 })
    await screen.findByText(/Stage 6 of 9/)
    expect(screen.queryByText(/Straits of Mackinac/)).toBeNull()
    expect(screen.queryByAltText(/Straits of Mackinac/)).toBeNull()
  })

  it('at ch. 56 the 7th stage photo does not name Independence Hall (ch. 62)', async () => {
    renderAt('/race/7th-stage', { maxChapter: 56 })
    await screen.findByText(/Stage 7 of 9/)
    expect(screen.queryByText(/Independence Hall/)).toBeNull()
    expect(screen.queryByAltText(/Independence Hall/)).toBeNull()
  })

  it('control: at ch. 95 both are named', async () => {
    renderAt('/race/6th-stage', { maxChapter: 95 })
    await screen.findByText(/Stage 6 of 9/)
    expect(screen.getAllByText(/Straits of Mackinac/).length).toBeGreaterThan(0)
  })
})

describe('the D4C moment is not named by its abbreviation before ch. 69', () => {
  it('its slug avoids "d4c", and the old link still lands on it', async () => {
    expect(events.find((e) => e.id === 'ev-d4c')!.slug).not.toMatch(/d4c/i)
    const router = renderAt('/race/moments/d4c', { maxChapter: 95 })
    expect(
      await screen.findByRole('heading', { level: 1, name: "Valentine's Stand" }),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe('/race/moments/valentines-stand')
  })
})
