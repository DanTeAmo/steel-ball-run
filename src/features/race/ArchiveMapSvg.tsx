import { useLayoutEffect, useMemo, useRef } from 'react'
import outline from '../../data/generated/us-outline.json'
import { getLocation, locations } from '../../data'
import { toView } from '../../utils/projection'
import { greatCircle, stageLine } from './route'
import type { RaceStage } from '../../types'
import { PAPER_PALETTE, type MapPalette } from './mapPalette'

interface Props {
  palette?: MapPalette
  /** Stages whose reconstructed route may be drawn (already spoiler-filtered). */
  visibleStages: RaceStage[]
  /** Location ids whose markers may be drawn (already spoiler-filtered). */
  visibleLocationIds?: Set<string>
  highlightStageId?: string | null
  /** Draw the route progressively once on mount (respecting reduced motion via CSS). */
  animate?: boolean
  /** Dotted line from the last visible point to New York, the race's announced finish. */
  showCourseAhead?: boolean
  onSelectStage?: (stageId: string) => void
  className?: string
  title: string
}

const path = (pts: [number, number][]) =>
  'M' + pts.map(([lng, lat]) => toView(lng, lat).join(' ')).join('L')

export function ArchiveMapSvg({
  visibleStages,
  visibleLocationIds,
  highlightStageId,
  animate,
  showCourseAhead,
  onSelectStage,
  className,
  title,
  palette: P = PAPER_PALETTE,
}: Props) {
  const routeRef = useRef<SVGGElement>(null)

  const legs = useMemo(
    () =>
      visibleStages
        .map((s) => ({ stage: s, line: stageLine(s) }))
        .filter((x): x is { stage: RaceStage; line: [number, number][] } => x.line !== null),
    [visibleStages],
  )

  const ahead = useMemo(() => {
    if (!showCourseAhead) return null
    const finish = getLocation('trinity-church')!.coordinates
    const last = legs.at(-1)?.line.at(-1) ?? getLocation('san-diego')!.coordinates
    if (Math.abs(last[0] - finish[0]) < 0.05 && Math.abs(last[1] - finish[1]) < 0.05) return null
    return path(greatCircle(last, finish, 48))
  }, [legs, showCourseAhead])

  // Stroke-dash "drawing" of the route, staggered by stage. CSS handles reduced motion.
  useLayoutEffect(() => {
    if (!animate || !routeRef.current) return
    const els = routeRef.current.querySelectorAll<SVGPathElement>('path[data-draw]')
    els.forEach((el, i) => {
      const len = el.getTotalLength?.() ?? 0
      if (!len) return
      el.style.strokeDasharray = `${len}`
      el.style.strokeDashoffset = `${len}`
      el.style.animation = `route-draw 1.1s ${0.5 + i * 0.32}s var(--ease-archive) forwards`
    })
  }, [animate, legs])

  const shownLocations = locations.filter(
    (l) => !visibleLocationIds || visibleLocationIds.has(l.id),
  )
  const start = toView(...getLocation('san-diego')!.coordinates)
  const finish = toView(...getLocation('trinity-church')!.coordinates)

  return (
    <svg viewBox={outline.viewBox} className={className} role="img" aria-labelledby="svgmap-title">
      <title id="svgmap-title">{title}</title>
      <defs>
        <pattern
          id="hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke={P.line} strokeWidth="0.5" opacity="0.35" />
        </pattern>
      </defs>

      {/* Graticule: every 5° of latitude and longitude, projected. */}
      <g fill="none" stroke={P.line} strokeWidth="0.4" opacity="0.35">
        {Array.from({ length: 7 }, (_, i) => 25 + i * 5).map((lat) => (
          <path
            key={`lat${lat}`}
            d={path(Array.from({ length: 31 }, (_, k) => [-128 + k * 2, lat] as [number, number]))}
          />
        ))}
        {Array.from({ length: 13 }, (_, i) => -125 + i * 5).map((lng) => (
          <path
            key={`lng${lng}`}
            d={path(Array.from({ length: 13 }, (_, k) => [lng, 23 + k * 2.5] as [number, number]))}
          />
        ))}
      </g>

      <g>
        {outline.states.map((s) => (
          <path
            key={s.name}
            d={s.d}
            fill="url(#hatch)"
            stroke={P.state}
            strokeWidth="0.6"
            strokeOpacity="0.55"
          />
        ))}
      </g>
      <g fill={P.lake} stroke={P.line} strokeWidth="0.4">
        {outline.lakes.map((l, i) => (
          <path key={`${l.name}${i}`} d={l.d} />
        ))}
      </g>
      <g fill="none" stroke={P.line} strokeWidth="0.7" opacity="0.6">
        {outline.rivers.map((r, i) => (
          <path key={`${r.name}${i}`} d={r.d} />
        ))}
      </g>

      {ahead && (
        <path
          d={ahead}
          fill="none"
          stroke={P.state}
          strokeWidth="1.2"
          strokeDasharray="1 6"
          strokeLinecap="round"
          opacity="0.6"
        />
      )}

      <g ref={routeRef} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {legs.map(({ stage, line }) => {
          const hl = highlightStageId === stage.id
          return (
            <g key={stage.id}>
              <path
                data-draw
                d={path(line)}
                stroke={hl ? P.highlight : P.route}
                strokeWidth={hl ? 3.2 : 1.8}
                strokeDasharray={animate ? undefined : '6 4'}
              />
              {onSelectStage && (
                <path
                  d={path(line)}
                  stroke="transparent"
                  strokeWidth="16"
                  className="cursor-pointer"
                  onClick={() => onSelectStage(stage.id)}
                >
                  <title>{`${stage.title}: ${stage.from} to ${stage.to}`}</title>
                </path>
              )}
            </g>
          )
        })}
      </g>

      <g>
        {shownLocations.map((l) => {
          const [x, y] = toView(...l.coordinates)
          return (
            <circle
              key={l.id}
              cx={x}
              cy={y}
              r={3}
              fill={l.precision === 'exact' ? P.point : P.pointFill}
              stroke={P.point}
              strokeWidth="1.2"
            />
          )
        })}
      </g>

      {/* Start and announced finish of the race. */}
      <g className="font-mono" fontSize="11" fill={P.point}>
        <circle cx={start[0]} cy={start[1]} r="7" fill="none" stroke={P.ends} strokeWidth="1.5" />
        <text x={start[0] + 12} y={start[1] + 20}>
          San Diego
        </text>
        <circle cx={finish[0]} cy={finish[1]} r="7" fill="none" stroke={P.ends} strokeWidth="1.5" />
        <text x={finish[0] + 4} y={finish[1] - 14} textAnchor="middle">
          New York
        </text>
      </g>
    </svg>
  )
}
