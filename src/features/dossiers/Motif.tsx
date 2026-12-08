import type { Motif as MotifKind } from './themes'

/** Large background graphic per dossier. Original, abstract, decorative only. */
export function Motif({
  kind,
  color,
  className = '',
}: {
  kind: MotifKind
  color: string
  className?: string
}) {
  const common = { className: `pointer-events-none ${className}`, 'aria-hidden': true } as const
  switch (kind) {
    case 'rings':
      return (
        <svg viewBox="0 0 200 200" {...common}>
          {Array.from({ length: 11 }, (_, i) => (
            <circle
              key={i}
              cx="100"
              cy="100"
              r={8 + i * 9}
              fill="none"
              stroke={color}
              strokeWidth={i % 3 === 0 ? 3 : 1}
            />
          ))}
        </svg>
      )
    case 'balls':
      return (
        <svg viewBox="0 0 200 200" {...common}>
          <circle cx="70" cy="80" r="52" fill={color} />
          <circle cx="140" cy="132" r="46" fill="none" stroke={color} strokeWidth="6" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${18 + i * 6} ${150 + i * 4} q 60 -40 120 -${10 + i * 6}`}
              fill="none"
              stroke={color}
              strokeWidth="1.2"
            />
          ))}
        </svg>
      )
    case 'sash':
      return (
        <svg viewBox="0 0 200 200" preserveAspectRatio="none" {...common}>
          <path d="M0 150 L150 0 L200 0 L200 20 L20 200 L0 200 Z" fill={color} />
          <path d="M0 196 L196 0" stroke={color} strokeWidth="2" />
          <path d="M60 200 L200 60" stroke={color} strokeWidth="1" />
        </svg>
      )
    case 'stripes':
      return (
        <svg viewBox="0 0 200 200" preserveAspectRatio="none" {...common}>
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x="0" y={i * 30} width="200" height="15" fill={color} />
          ))}
        </svg>
      )
    case 'dots':
      return (
        <svg viewBox="0 0 200 200" {...common}>
          {Array.from({ length: 14 }, (_, y) =>
            Array.from({ length: 14 }, (_, x) => {
              const d = Math.hypot(x - 10, y - 4)
              const r = Math.max(0, 6 - d * 0.42)
              return r > 0.3 ? (
                <circle key={`${x}-${y}`} cx={x * 15 + 6} cy={y * 15 + 6} r={r} fill={color} />
              ) : null
            }),
          )}
        </svg>
      )
  }
}
