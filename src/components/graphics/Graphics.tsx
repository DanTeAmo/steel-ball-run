import { useMemo, type CSSProperties, type ReactNode } from 'react'

/** Deterministic pseudo-random sequence so procedural art is stable between renders. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/**
 * Manga speed lines radiating from a focal point (in viewBox units 0–100), drawn as thin
 * wedges. Purely decorative.
 */
export function SpeedLines({
  cx = 50,
  cy = 50,
  count = 90,
  inner = 18,
  seed = 7,
  className,
  style,
}: {
  cx?: number
  cy?: number
  count?: number
  inner?: number
  seed?: number
  className?: string
  style?: CSSProperties
}) {
  const d = useMemo(() => {
    const r = rng(seed)
    const parts: string[] = []
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.04
      const w = 0.004 + r() * 0.018
      const r0 = inner + r() * 22
      const r1 = 160
      const p = (ang: number, rad: number) =>
        `${(cx + Math.cos(ang) * rad).toFixed(2)} ${(cy + Math.sin(ang) * rad).toFixed(2)}`
      parts.push(`M${p(a, r0)}L${p(a - w, r1)}L${p(a + w, r1)}Z`)
    }
    return parts.join('')
  }, [cx, cy, count, inner, seed])
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}

/** The archive's mark: a steel ball carrying a spiral. Original artwork. */
export function SpinMark({ size = 28, className }: { size?: number; className?: string }) {
  const spiral = useMemo(() => {
    const pts: string[] = []
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * 2.6 * Math.PI
      const r = 1.6 * Math.exp(0.306 * t)
      pts.push(`${(20 + r * Math.cos(t)).toFixed(2)},${(20 - r * Math.sin(t)).toFixed(2)}`)
    }
    return pts.join(' ')
  }, [])
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="currentColor" />
      <polyline
        points={spiral}
        fill="none"
        stroke="var(--mark-ink, #121116)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="13" cy="12" r="3" fill="var(--mark-ink, #121116)" opacity="0.18" />
    </svg>
  )
}

/** Kinetic type strip. Content is duplicated once so the loop is seamless. */
export function Marquee({
  children,
  className = '',
  reverse,
}: {
  children: ReactNode
  className?: string
  reverse?: boolean
}) {
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`} aria-hidden="true">
      <div
        className="marquee inline-flex"
        style={reverse ? { animationDirection: 'reverse' } : undefined}
      >
        <span className="inline-flex shrink-0 items-center">{children}</span>
        <span className="inline-flex shrink-0 items-center">{children}</span>
      </div>
    </div>
  )
}

/** Hand-placed five-point star, used as a separator glyph. */
export function Star({ className, size = 18 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
        fill="currentColor"
      />
    </svg>
  )
}
