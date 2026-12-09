import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router'
import { events, getLocation, getStage, getStageBySlug, locations, stages } from '../data'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import { TOTAL_CHAPTERS } from '../features/spoilers/spoilerStore'
import { ProgressPrompt } from '../features/spoilers/ProgressPrompt'
import { StagePanel, LocationPanel, StageNav } from '../features/race/StagePanel'
import { RaceTimeline } from '../features/race/RaceTimeline'
import { ArchiveMapSvg } from '../features/race/ArchiveMapSvg'
import { moments } from '../features/race/moments'
import { OffMapMoments } from '../features/race/OffMapMoments'
import { journeyProgress } from '../features/race/route'
import type { MapLayers } from '../features/race/RaceMap'
import { hasWebGL } from '../utils/webgl'
import { pad2 } from '../utils/format'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePersistedState } from '../hooks/usePersistedState'
import { usePrefersReducedMotion } from '../hooks/motion'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'

const RaceMap = lazy(() => import('../features/race/RaceMap'))
const AntiqueMap = lazy(() => import('../features/race/AntiqueMap'))

export default function RacePage() {
  const { stageId: stageSlug } = useParams()
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const { settings, canSee, reveal, setPanelOpen } = useSpoilers()
  const wide = useMediaQuery('(min-width: 1024px)')
  const coarse = useMediaQuery('(pointer: coarse)')
  const reduced = usePrefersReducedMotion()
  // Touch screens: the map starts in "two fingers" mode so a swipe scrolls the page; this switch
  // gives one finger to the map until switched back.
  const [mapUnlocked, setMapUnlocked] = useState(false)
  const mapRef = useRef<HTMLDivElement>(null)
  const mapBoxRef = useRef<HTMLDivElement>(null)
  const [recentre, setRecentre] = useState(0)

  const limit = settings.enabled ? settings.maxChapter : TOTAL_CHAPTERS
  // The scrubber follows the reader's limit until moved; a new limit resets it.
  const [scrub, setScrub] = useState<{ limit: number; value: number } | null>(null)
  const view = scrub && scrub.limit === limit ? Math.min(scrub.value, limit) : limit
  const setViewChapter = (value: number) => setScrub({ limit, value })

  // Legend settings live here, not in the legend, so hiding it never resets what the map shows.
  const [layers, setLayers] = usePersistedState<MapLayers>('sbr:race:layers', {
    modern: true,
    rivers: true,
    neighbours: true,
  })
  const [onlySelected, setOnlySelected] = usePersistedState('sbr:race:only-selected', false)
  const [legendHidden, setLegendHidden] = usePersistedState('sbr:race:legend-hidden', false)
  // null = follow the screen size (open on wide screens); set once the reader toggles the panel.
  const [legendOpenPref, setLegendOpenPref] = usePersistedState<boolean | null>(
    'sbr:race:legend-open',
    null,
  )
  const [resetToken, setResetToken] = useState(0)
  const [modernStatus, setModernStatus] = useState<'loading' | 'ok' | 'failed'>('loading')
  const [webgl] = useState(() => hasWebGL())

  const selectedStage = stageSlug ? (getStageBySlug(stageSlug) ?? null) : null
  const selectedStageId = selectedStage?.id ?? null
  const placeId = search.get('place')
  const selectedLocation = placeId ? (getLocation(placeId) ?? null) : null

  const stageKnown = (id: string, start: number) => canSee(start, `stage:${id}`)
  const selectedKnown = !!selectedStage && stageKnown(selectedStage.id, selectedStage.startChapter)
  // A sealed stage reached by a direct link is named only by its number.
  useDocumentTitle(
    selectedStage
      ? `${selectedKnown ? selectedStage.title : `Stage ${selectedStage.number}`} — The Race`
      : 'The Race',
  )
  // Previous / next among the stages the reader may open, in race order.
  const knownStages = stages.filter((s) => stageKnown(s.id, s.startChapter))
  const knownIdx = selectedStage ? knownStages.findIndex((s) => s.id === selectedStage.id) : -1
  const prevStage = knownIdx > 0 ? knownStages[knownIdx - 1]! : null
  const nextStage = knownIdx >= 0 ? (knownStages[knownIdx + 1] ?? null) : null
  // The map id handed to the map: a sealed selection is never drawn or framed.
  const mapSelectedId = selectedKnown ? selectedStage!.id : null

  /**
   * Stacked layout: after a selection, show the map with the start of the record under it —
   * scrolls only when the map top is off screen or the record would start below the fold.
   */
  const revealMap = () => {
    if (wide) return
    requestAnimationFrame(() => {
      const el = mapRef.current
      const box = mapBoxRef.current
      if (!el || !box) return
      const top = el.getBoundingClientRect().top
      const bottom = box.getBoundingClientRect().bottom
      if (top < -40 || bottom + 120 > window.innerHeight)
        el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    })
  }
  // A direct link to a stage on a phone: open on the map and its record, not the page header.
  const firstSlug = useRef(stageSlug)
  useEffect(() => {
    if (firstSlug.current && !wide && selectedKnown) revealMap()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const revealedStageIds = useMemo(
    () =>
      new Set(stages.filter((s) => settings.revealed.includes(`stage:${s.id}`)).map((s) => s.id)),
    [settings.revealed],
  )

  const visibleStages = useMemo(
    () =>
      stages.filter(
        (s) =>
          // The open stage stays drawn even when the "map at chapter" scrubber is before it.
          (s.startChapter <= view || revealedStageIds.has(s.id) || s.id === mapSelectedId) &&
          (!onlySelected || !selectedStageId || s.id === selectedStageId),
      ),
    [view, revealedStageIds, onlySelected, selectedStageId, mapSelectedId],
  )
  const visibleLocations = useMemo(() => {
    // Places keep their own gate on a visible stage (BUG-009); a stage the reader unsealed by
    // hand shows all of its places.
    const viaStages = new Set(
      visibleStages.filter((s) => revealedStageIds.has(s.id)).flatMap((s) => s.routeLocationIds),
    )
    const only =
      onlySelected && selectedStageId ? new Set(getStage(selectedStageId)?.routeLocationIds) : null
    return locations.filter((l) => {
      // "Selected stage only" narrows what is shown; it never unseals anything.
      const visible =
        l.chapter <= view || viaStages.has(l.id) || settings.revealed.includes(`place:${l.id}`)
      return only ? visible && (only.has(l.id) || l.id === placeId) : visible
    })
  }, [
    visibleStages,
    revealedStageIds,
    settings.revealed,
    view,
    onlySelected,
    selectedStageId,
    placeId,
  ])
  const visibleEvents = useMemo(() => events.filter((e) => e.chapter <= view), [view])
  // The 1890 map is the default view; ?map=modern switches to the MapLibre map.
  const mapView = search.get('map') === 'modern' ? 'modern' : '1890'
  // Keep the chosen map style while moving between stages.
  const withMap = (path: string) => (mapView === 'modern' ? `${path}?map=modern` : path)
  const setMapView = (v: '1890' | 'modern') => {
    const next = new URLSearchParams(search)
    if (v === 'modern') next.set('map', 'modern')
    else next.delete('map')
    setSearch(next, { replace: true })
  }
  const visibleStageIds = useMemo(() => new Set(visibleStages.map((s) => s.id)), [visibleStages])
  // Moments on the stages in view. Those the reader may see follow the "map at chapter" scrubber;
  // those beyond their progress stay as sealed stars (no title, art or chapter) so a revealed
  // stage does not look empty.
  const { stageMoments, sealedMomentIds } = useMemo(() => {
    const sealed = new Set<string>()
    const list = moments.filter((m) => {
      if (!visibleStageIds.has(m.stage.id)) return false
      if (!canSee(m.event.chapter, `event:${m.event.id}`)) {
        sealed.add(m.id)
        return true
      }
      // A moment the reader unsealed by hand stays put whatever chapter the scrubber shows.
      return m.event.chapter <= view || settings.revealed.includes(`event:${m.event.id}`)
    })
    return { stageMoments: list, sealedMomentIds: sealed }
  }, [view, visibleStageIds, canSee, settings.revealed])
  const mapMoments = useMemo(
    () => stageMoments.filter((m) => m.placement !== 'unmapped'),
    [stageMoments],
  )
  const revealMoment = (id: string) => {
    const m = moments.find((x) => x.id === id)
    if (m) reveal(`event:${m.event.id}`)
  }

  const selectStage = (id: string) => {
    const s = stages.find((x) => x.id === id)
    if (!s) return
    // Same page, new selection: keep the scroll position (the router would jump to the top).
    navigate(withMap(`/race/${s.slug}`), { preventScrollReset: true })
    revealMap()
  }
  const selectLocation = (id: string) => {
    const next = new URLSearchParams(search)
    next.set('place', id)
    setSearch(next, { preventScrollReset: true })
  }
  const closeLocation = () => {
    const next = new URLSearchParams(search)
    next.delete('place')
    setSearch(next, { preventScrollReset: true })
  }

  const journey = journeyProgress(limit)
  const panelOpen = !!(selectedStage || selectedLocation)
  const legendOpen = legendOpenPref ?? wide
  const padding = wide
    ? {
        top: 40,
        right: panelOpen ? 460 : 60,
        bottom: 40,
        left: legendHidden || !legendOpen ? 60 : 320,
      }
    : { top: 30, right: 30, bottom: 30, left: 30 }
  // The 1890 map frames the route or a stage between the legend, the record (drawer on wide
  // screens) and the controls: zoom on the right, the camera buttons along the bottom.
  const antiquePadding = wide
    ? {
        top: 16,
        // The drawer: 420 px wide, 64 px from the edge (clear of the zoom buttons), plus air.
        right: panelOpen ? 496 : 60,
        bottom: 64,
        left: legendHidden || !legendOpen ? 16 : 296,
      }
    : { top: 56, right: 56, bottom: 64, left: 8 }
  const closeStage = () => navigate(withMap('/race'), { preventScrollReset: true })

  const panel = selectedLocation ? (
    canSee(selectedLocation.chapter, `place:${selectedLocation.id}`) ||
    visibleLocations.some((l) => l.id === selectedLocation.id) ? (
      <LocationPanel loc={selectedLocation} onClose={closeLocation} />
    ) : (
      <SealedRecord
        label="This place"
        chapter={selectedLocation.chapter}
        onReveal={() => reveal(`place:${selectedLocation.id}`)}
        onClose={closeLocation}
      />
    )
  ) : selectedStage ? (
    stageKnown(selectedStage.id, selectedStage.startChapter) ? (
      <>
        <StageNav
          current={selectedStage}
          prev={prevStage}
          next={nextStage}
          hrefFor={(s) => withMap(`/race/${s.slug}`)}
          onGo={revealMap}
          onShowOnMap={
            wide
              ? undefined
              : () => {
                  setRecentre((t) => t + 1)
                  mapRef.current?.scrollIntoView({
                    block: 'start',
                    behavior: reduced ? 'auto' : 'smooth',
                  })
                }
          }
          onClose={closeStage}
          className={wide ? '-mx-6 -mt-6 mb-5' : '-mx-4 -mt-4 mb-5'}
        />
        <StagePanel stage={selectedStage} onSelectLocation={selectLocation} />
      </>
    ) : (
      <SealedRecord
        label={`Stage ${selectedStage.number}`}
        chapter={selectedStage.startChapter}
        onReveal={() => reveal(`stage:${selectedStage.id}`)}
        onClose={closeStage}
      />
    )
  ) : null

  const unknownSlug = stageSlug && !selectedStage

  return (
    // Mobile order: intro, map, stage list. Desktop: intro and list in the left column, map right.
    <div className="flex flex-col lg:grid lg:h-[calc(100vh-4rem)] lg:grid-cols-[minmax(340px,400px)_1fr] lg:grid-rows-[auto_1fr]">
      <header className="on-coal relative order-1 overflow-hidden bg-crimson text-ivory lg:col-start-1 lg:row-start-1 lg:border-r-[3px] lg:border-ink">
        <div className="px-4 pt-5 pb-5 sm:px-8 sm:pt-8 sm:pb-6">
          <p className="font-mono text-xs">Section 01 — Manga cartography</p>
          <h1 className="poster mt-1 text-[clamp(4.5rem,24vw,7rem)] leading-[0.78] [text-shadow:5px_5px_0_#121116]">
            The Race
          </h1>
          <p className="mt-3 max-w-[44ch] text-[0.95rem] leading-relaxed sm:mt-4">
            From San Diego Beach on September 25, 1890, to Trinity Church in Manhattan: about
            6,000&nbsp;km in nine stages. Select a stage to follow it on the map.
          </p>

          <div className="mt-6">
            <ProgressPrompt />
          </div>

          <div className="mt-6" aria-label="Journey progress">
            <p className="flex items-baseline justify-between text-sm">
              <span className="label !text-ivory">Journey, as far as you have read</span>
              <span className="catalog">
                {journey.finished}/{stages.length} stages
              </span>
            </p>
            <div className="mt-2 grid grid-cols-9 gap-1" aria-hidden="true">
              {stages.map((s) => (
                <span
                  key={s.id}
                  className={`h-2.5 skew-x-[-20deg] ${s.endChapter <= limit ? 'bg-lime' : s.startChapter <= limit ? 'bg-lime/50' : 'bg-ink/40'}`}
                />
              ))}
            </div>
          </div>
        </div>

        {unknownSlug && (
          <p className="mx-4 mb-4 border border-blood px-3 py-2 text-sm sm:mx-8">
            There is no stage &ldquo;{stageSlug}&rdquo; in the archive.{' '}
            <Link to="/race" className="link-archive">
              Show all stages
            </Link>
          </p>
        )}
      </header>

      <nav
        aria-label="Stages"
        className="order-3 bg-ivory lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:border-r-[3px] lg:border-ink"
      >
        <ol className="border-t-[3px] border-ink">
          {stages.map((s) => {
            const known = stageKnown(s.id, s.startChapter)
            const active = selectedStage?.id === s.id
            return (
              <li key={s.id} className="border-b-[3px] border-ink">
                {known ? (
                  <Link
                    to={withMap(`/race/${s.slug}`)}
                    onClick={revealMap}
                    preventScrollReset
                    aria-current={active ? 'true' : undefined}
                    className={`group grid grid-cols-[4.5rem_1fr] items-center gap-x-3 px-4 py-3 transition-colors sm:px-6 ${
                      active ? 'bg-ink text-ivory' : 'hover:bg-lime'
                    }`}
                  >
                    <span
                      className={`poster outline-text text-[3.6rem] leading-[0.8] [-webkit-text-stroke-width:2px] ${active ? '[--stroke:#d5f542]' : '[--stroke:#c92c48]'}`}
                    >
                      {pad2(s.number)}
                    </span>
                    <span>
                      <span className="poster block text-2xl leading-[0.95]">
                        {s.from} <span className="editorial normal-case opacity-70">to</span> {s.to}
                      </span>
                      <span
                        className={`catalog mt-1 block ${active ? 'text-ivory/70' : 'text-dust'}`}
                      >
                        {s.distance ?? 'distance disputed'} — ch. {s.startChapter}–{s.endChapter}
                      </span>
                    </span>
                  </Link>
                ) : (
                  <div className="sealed grid grid-cols-[4.5rem_1fr] items-center gap-x-3 !border-l-0 px-4 py-3 sm:px-6">
                    <span className="poster text-[3.6rem] leading-[0.8] text-ivory/25">
                      {pad2(s.number)}
                    </span>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="catalog">sealed until ch. {s.startChapter}</span>
                      <button
                        type="button"
                        className="link-archive text-sm"
                        onClick={() => reveal(`stage:${s.id}`)}
                      >
                        Reveal stage
                      </button>
                    </span>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        <p className="px-4 py-6 text-xs leading-relaxed text-dust sm:px-8">
          Route lines are an approximate reconstruction: great-circle legs between the real places
          the manga names. The manga does not give the trail itself.
        </p>
      </nav>

      {/* Map column */}
      <section
        className="relative order-2 flex flex-col lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0"
        aria-label="Map"
      >
        {/* Stacked layout: how to use the map, and on touch screens the switch that hands one
            finger to the map (by default one finger scrolls the page, two move the map). */}
        {!wide && (
          <div
            ref={mapRef}
            className="flex min-h-11 scroll-mt-0 items-stretch justify-between gap-2 bg-ink text-ivory"
          >
            <p className="flex items-center px-4 py-1.5 text-[0.8rem] leading-snug">
              {mapView === '1890'
                ? coarse
                  ? mapUnlocked
                    ? 'One finger moves the map. Tap a number to open a stage.'
                    : 'Tap a number to open a stage. Two fingers move the map.'
                  : 'Click a number to open a stage. Drag to move; Ctrl + scroll zooms.'
                : coarse
                  ? 'Tap the route to open a stage. Two fingers move the map.'
                  : 'Click the route to open a stage.'}
            </p>
            {coarse && mapView === '1890' && (
              <button
                type="button"
                aria-pressed={mapUnlocked}
                onClick={() => setMapUnlocked((u) => !u)}
                className={`poster flex shrink-0 items-center gap-2 border-l-[3px] border-ink px-3 text-lg leading-none ${mapUnlocked ? 'bg-lime text-ink' : 'bg-crimson text-ivory'}`}
              >
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                  <path
                    d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  />
                </svg>
                {mapUnlocked ? 'Done' : 'Move map'}
              </button>
            )}
          </div>
        )}
        <div
          ref={mapBoxRef}
          className="relative h-[clamp(300px,min(64svh,118vw),560px)] bg-cobalt lg:h-auto lg:flex-1"
        >
          {mapView === '1890' ? (
            <ErrorBoundary fallback={<MapFailed />}>
              <Suspense fallback={<MapLoading />}>
                <AntiqueMap
                  stages={visibleStages}
                  moments={mapMoments}
                  sealedIds={sealedMomentIds}
                  onRevealMoment={revealMoment}
                  selectedStageId={mapSelectedId}
                  onSelectStage={selectStage}
                  resetToken={resetToken}
                  recentreToken={recentre}
                  padding={antiquePadding}
                  wheelNeedsModifier={!wide}
                  unlocked={mapUnlocked}
                />
              </Suspense>
            </ErrorBoundary>
          ) : webgl ? (
            <ErrorBoundary fallback={<MapFailed />}>
              <Suspense fallback={<MapLoading />}>
                <RaceMap
                  visibleStages={visibleStages}
                  visibleLocations={visibleLocations}
                  selectedStageId={mapSelectedId}
                  selectedLocationId={selectedLocation?.id ?? null}
                  onSelectStage={selectStage}
                  onSelectLocation={selectLocation}
                  layers={layers}
                  resetToken={resetToken}
                  padding={padding}
                  onModernStatus={setModernStatus}
                />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <div className="absolute inset-0 flex flex-col">
              <p className="bg-coal px-4 py-2 text-sm text-paper">
                Your browser has no WebGL, so the archive shows its printed map instead.
              </p>
              <ArchiveMapSvg
                className="min-h-0 flex-1"
                visibleStages={visibleStages}
                visibleLocationIds={new Set(visibleLocations.map((l) => l.id))}
                highlightStageId={selectedStage?.id ?? null}
                onSelectStage={selectStage}
                title="Printed map of the race route"
              />
            </div>
          )}

          {/* Legend and layers */}
          {legendHidden ? (
            <button
              type="button"
              className="poster absolute top-3 left-3 z-10 min-h-11 border-[3px] border-ink bg-ivory px-3 py-1.5 text-base shadow-[4px_4px_0_#121116] hover:bg-lime"
              onClick={() => setLegendHidden(false)}
            >
              Show legend
            </button>
          ) : (
            <div className="absolute top-3 left-3 z-10 max-w-[17rem] text-sm">
              <details
                className="group border-[3px] border-ink bg-ivory text-sm shadow-[6px_6px_0_#121116]"
                open={legendOpen}
                onToggle={(e) => {
                  const o = e.currentTarget.open
                  if (o !== legendOpen) setLegendOpenPref(o)
                }}
              >
                <summary className="poster flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 bg-ink py-1.5 pr-14 pl-3 text-xl text-lime">
                  <span>
                    Legend<span className="hidden sm:inline"> &amp; layers</span>
                  </span>
                </summary>
                <div className="space-y-3 px-3 pt-3 pb-3">
                  {mapView === '1890' ? (
                    <ul className="space-y-1.5">
                      <li className="flex items-center gap-2">
                        <LegendStar fill="#c92c48" /> Moment at a known place
                      </li>
                      <li className="flex items-center gap-2">
                        <LegendStar fill="#cba35c" /> Moment on the stage, spot unknown
                      </li>
                      {sealedMomentIds.size > 0 && (
                        <li className="flex items-center gap-2">
                          <LegendStar fill="#121116" dashed /> Sealed moment, beyond your progress
                        </li>
                      )}
                      <li className="flex items-center gap-2">
                        <span className="poster grid h-4 min-w-4 place-items-center border-2 border-ivory bg-ink px-0.5 text-[0.7rem] leading-none text-ivory outline outline-1 outline-ink">
                          2
                        </span>
                        Stage number, select to open
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="inline-block size-3.5 rounded-full border-[3px] border-ink bg-ivory" />{' '}
                        Start, San Diego
                      </li>
                      <li className="flex items-center gap-2">
                        <LegendStar fill="#121116" /> Finish, Trinity Church
                      </li>
                      <li className="flex items-center gap-2">
                        <svg width="24" height="6" aria-hidden="true">
                          <path d="M0 3h24" stroke="#a51d1d" strokeWidth="4" />
                        </svg>
                        Approximate route reconstruction
                      </li>
                    </ul>
                  ) : (
                    <ul className="space-y-1.5">
                      <li className="flex items-center gap-2">
                        <span className="inline-block size-2.5 rotate-45 border-2 border-ink bg-ink" />{' '}
                        Confirmed real-world place
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="inline-block size-2.5 rotate-45 border-2 border-ink bg-ivory" />{' '}
                        Approximate place
                      </li>
                      <li className="flex items-center gap-2">
                        <svg width="24" height="6" aria-hidden="true">
                          <path
                            d="M0 3h24"
                            stroke="#121116"
                            strokeWidth="2.5"
                            strokeDasharray="4 3"
                          />
                        </svg>
                        Approximate route reconstruction
                      </li>
                      <li className="flex items-center gap-2">
                        <svg width="24" height="6" aria-hidden="true">
                          <path d="M0 3h24" stroke="#d5f542" strokeWidth="6" />
                          <path d="M0 3h24" stroke="#c92c48" strokeWidth="3" />
                        </svg>
                        Selected stage
                      </li>
                    </ul>
                  )}
                  {webgl && mapView === 'modern' && (
                    <fieldset className="space-y-1 border-t border-coal/20 pt-2">
                      <legend className="label">Layers</legend>
                      <LayerToggle
                        label="Modern detail (OpenFreeMap)"
                        checked={layers.modern}
                        onChange={(v) => setLayers((l) => ({ ...l, modern: v }))}
                      />
                      <LayerToggle
                        label="Rivers"
                        checked={layers.rivers}
                        onChange={(v) => setLayers((l) => ({ ...l, rivers: v }))}
                      />
                      <LayerToggle
                        label="Canada and Mexico"
                        checked={layers.neighbours}
                        onChange={(v) => setLayers((l) => ({ ...l, neighbours: v }))}
                      />
                      {layers.modern && modernStatus === 'failed' && (
                        <p className="text-xs text-blood">
                          Modern detail tiles are unreachable; showing the local base map.
                        </p>
                      )}
                    </fieldset>
                  )}
                  <LayerToggle
                    label="Selected stage only"
                    checked={onlySelected}
                    onChange={setOnlySelected}
                  />
                  {(webgl || mapView === '1890') && (
                    <button
                      type="button"
                      className="btn !min-h-8 w-full justify-center !py-1 !text-sm pointer-coarse:!min-h-11"
                      onClick={() => setResetToken((t) => t + 1)}
                    >
                      Reset map view
                    </button>
                  )}
                </div>
              </details>
              {/* Beside <summary>, not in it (a control within a control); also shown when closed. */}
              <button
                type="button"
                className="absolute top-[3px] right-[3px] grid size-11 shrink-0 place-items-center text-lime hover:bg-lime hover:text-ink"
                aria-label="Hide legend"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setLegendHidden(true)
                }}
              >
                <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" fill="none" />
                </svg>
              </button>
            </div>
          )}

          {/* Map style switch */}
          <div
            role="group"
            aria-label="Map style"
            className="absolute bottom-3 left-3 z-10 flex border-[3px] border-ink bg-ivory shadow-[4px_4px_0_#121116]"
          >
            {(
              [
                ['1890', '1890'],
                ['modern', 'Modern'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={mapView === v}
                onClick={() => setMapView(v)}
                className={`poster min-h-11 px-3 py-1.5 text-base ${mapView === v ? 'bg-ink text-lime' : 'hover:bg-lime'}`}
              >
                {l}
                <span className="hidden sm:inline"> map</span>
              </button>
            ))}
          </div>

          {/* Detail drawer (desktop) */}
          {panel && wide && (
            <div className="absolute top-3 right-16 z-10 max-h-[calc(100%-1.5rem)] w-[420px] overflow-y-auto border-[3px] border-ink bg-ivory p-6 shadow-[10px_10px_0_#121116]">
              {panel}
            </div>
          )}
        </div>

        {panel && !wide && (
          <div className="border-t-[3px] border-ink bg-ivory px-4 pt-4 pb-8">{panel}</div>
        )}

        <OffMapMoments
          moments={stageMoments.filter((m) => m.placement === 'unmapped')}
          sealedIds={sealedMomentIds}
          onReveal={revealMoment}
        />

        <div className="border-t-[3px] border-ink">
          <RaceTimeline
            limit={limit}
            viewChapter={view}
            onViewChapter={setViewChapter}
            visibleEvents={visibleEvents}
            selectedStageId={selectedStage?.id ?? null}
            onSelectStage={selectStage}
            revealedStageIds={revealedStageIds}
            protectionOn={settings.enabled}
            onSetProgress={() => setPanelOpen(true)}
          />
        </div>
      </section>
    </div>
  )
}

function LegendStar({ fill, dashed }: { fill: string; dashed?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
        fill={fill}
        stroke={dashed ? '#7a7280' : '#121116'}
        strokeWidth="1.8"
        strokeDasharray={dashed ? '2.2 1.6' : undefined}
      />
    </svg>
  )
}

function LayerToggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 pointer-coarse:min-h-11">
      <input
        type="checkbox"
        className="accent-blood"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  )
}

function MapFailed() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-ivory p-6">
      <p role="status" className="max-w-[40ch] text-sm leading-relaxed">
        <span className="poster block text-2xl">The map could not load.</span>
        Every stage and its record are still in the list of stages; reload the page to try the map
        again.
      </p>
    </div>
  )
}

function MapLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <p className="catalog text-dust">Unrolling the map…</p>
    </div>
  )
}

function SealedRecord({
  label,
  chapter,
  onReveal,
  onClose,
}: {
  label: string
  chapter: number
  onReveal: () => void
  onClose: () => void
}) {
  return (
    <div className="panel-in">
      <div className="flex items-start justify-between">
        <h2 className="text-3xl">{label}</h2>
        <button type="button" onClick={onClose} className="catalog p-1 hover:text-blood">
          close
        </button>
      </div>
      <div className="sealed mt-4 px-4 py-6">
        <p>
          Sealed until <span className="catalog">chapter {chapter}</span>.
        </p>
        <button
          type="button"
          className="btn on-coal mt-3 !min-h-8 !py-1 !text-sm"
          onClick={onReveal}
        >
          Reveal this record
        </button>
      </div>
    </div>
  )
}
