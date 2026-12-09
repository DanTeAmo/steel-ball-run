import { useState } from 'react'
import { MomentCard, SealedMomentCard } from './MomentCard'
import type { Moment } from './moments'

/**
 * Moments with no known place: a rail of stars under the map, grouped by stage. The caller passes
 * only moments on stages in view; sealed ones show as dashed stars with no title.
 */
export function OffMapMoments({
  moments: shown,
  sealedIds,
  onReveal,
}: {
  moments: Moment[]
  sealedIds: ReadonlySet<string>
  onReveal: (id: string) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  if (shown.length === 0) return null
  const byStage = new Map<number, Moment[]>()
  for (const m of shown) byStage.set(m.stage.number, [...(byStage.get(m.stage.number) ?? []), m])
  const current = shown.find((m) => m.id === open)

  return (
    <section
      className="on-coal relative border-t-[3px] border-ink bg-ink px-4 py-3 text-ivory sm:px-6"
      aria-label="Moments without a mapped place"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="label !text-ivory/70">Off the map</p>
        {[...byStage].map(([n, list]) => (
          <div key={n} className="flex items-center gap-1">
            <span className="font-mono text-[0.7rem] text-ivory/60">St.{n}</span>
            {list.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-label={
                  sealedIds.has(m.id)
                    ? `Sealed moment on stage ${m.stage.number}`
                    : `${m.event.title}, chapter ${m.event.chapter}`
                }
                aria-expanded={open === m.id}
                onClick={() => setOpen((o) => (o === m.id ? null : m.id))}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(m.id)}
                className="p-0.5 pointer-coarse:p-2.5"
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`size-6 transition-transform ${open === m.id ? 'scale-125' : ''}`}
                  aria-hidden="true"
                >
                  <path
                    d="M12 1.5l3.1 7.3 7.9.7-6 5.2 1.8 7.8L12 18.4l-6.8 4.1L7 14.7 1 9.5l7.9-.7z"
                    fill={open === m.id ? '#d5f542' : 'none'}
                    stroke={open === m.id ? '#d5f542' : sealedIds.has(m.id) ? '#8a8290' : '#f2ece0'}
                    strokeWidth="1.8"
                    strokeDasharray={sealedIds.has(m.id) ? '2.2 1.6' : undefined}
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ))}
          </div>
        ))}
      </div>
      {current && (
        <div
          className="panel-in absolute bottom-full left-4 z-20 mb-2 w-72 sm:left-6"
          onPointerLeave={() => setOpen(null)}
        >
          {sealedIds.has(current.id) ? (
            <SealedMomentCard moment={current} onReveal={() => onReveal(current.id)} />
          ) : (
            <>
              <MomentCard moment={current} />
              <p className="catalog bg-ivory px-2 py-1 text-ink">
                No place is given in the sources.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  )
}
