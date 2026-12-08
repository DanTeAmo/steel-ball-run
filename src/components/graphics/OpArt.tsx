/**
 * Moiré field: two sets of concentric rings, slightly offset, rotating in opposite
 * directions. The interference pattern is the optical illusion; nothing is drawn but circles.
 */
export function MoireRings({
  className = '',
  color = '#121116',
}: {
  className?: string
  color?: string
}) {
  const rings = (offset: number) =>
    Array.from({ length: 34 }, (_, i) => (
      <circle
        key={i}
        cx={50 + offset}
        cy={50}
        r={1.5 + i * 1.5}
        fill="none"
        stroke={color}
        strokeWidth={0.55}
      />
    ))
  return (
    <div className={`pointer-events-none ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="spin-slow absolute inset-0 h-full w-full">
        {rings(0)}
      </svg>
      <svg
        viewBox="0 0 100 100"
        className="spin-slow absolute inset-0 h-full w-full"
        style={{ animationDirection: 'reverse', animationDuration: '45s' }}
      >
        {rings(3.2)}
      </svg>
    </div>
  )
}

/** Rubber-stamp label separating fiction from fact. */
export function Stamp({ children, tone }: { children: string; tone: 'fiction' | 'fact' }) {
  return (
    <span
      className={`poster inline-block border-[3px] px-3 py-1 text-2xl ${
        tone === 'fiction'
          ? '-rotate-3 border-crimson text-crimson'
          : 'rotate-2 border-lime text-lime'
      }`}
    >
      {children}
    </span>
  )
}
