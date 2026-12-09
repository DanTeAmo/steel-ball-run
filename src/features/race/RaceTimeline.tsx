import { useId } from 'react'
import { stages } from '../../data'
import { TOTAL_CHAPTERS } from '../spoilers/spoilerStore'
import type { ArchiveEvent } from '../../types'

interface Props {
  /** Highest chapter the reader allows (spoiler limit). */
  limit: number
  /** Chapter the map is currently showing (≤ limit). */
  viewChapter: number
  onViewChapter: (c: number) => void
  visibleEvents: ArchiveEvent[]
  selectedStageId: string | null
  onSelectStage: (id: string) => void
  revealedStageIds: Set<string>
  /** Spoiler protection is on, so the scrubber stops at the reader's progress. */
  protectionOn: boolean
  /** Opens the reading-progress settings. */
  onSetProgress: () => void
}

const X = (ch: number) => ((ch - 1) / (TOTAL_CHAPTERS - 1)) * 100

/** Chapter axis 1–95 with stage bands, event ticks and a "map at chapter" scrubber. */
export function RaceTimeline({
  limit,
  viewChapter,
  onViewChapter,
  visibleEvents,
  selectedStageId,
  onSelectStage,
  revealedStageIds,
  protectionOn,
  onSetProgress,
}: Props) {
  const id = useId()
  const nothingRead = limit < 1
  return (
    <div className="on-coal bg-ink px-4 pt-3 pb-3 text-ivory sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <label htmlFor={nothingRead ? undefined : id} className="label">
          Map at chapter
        </label>
        <p className="catalog text-ivory/70">
          {nothingRead ? (
            'nothing read yet: the map shows only stages you reveal'
          ) : (
            <>
              showing ch. {viewChapter === 1 ? '1' : `1–${viewChapter}`}
              {limit < TOTAL_CHAPTERS && ` · sealed beyond ch. ${limit}`}
            </>
          )}
          {protectionOn && !nothingRead && (
            <>
              {' · '}
              <button
                type="button"
                onClick={onSetProgress}
                className="-my-2 inline-block px-1 py-2 underline underline-offset-2 hover:text-lime pointer-coarse:py-3"
              >
                change
              </button>
            </>
          )}
        </p>
      </div>

      <div className="relative mt-2 h-12" aria-hidden="true">
        {/* Sealed region beyond the reader's progress */}
        {limit < TOTAL_CHAPTERS && (
          <div
            className="sealed absolute inset-y-0 right-0 opacity-25"
            style={{ left: `${X(limit + 0.5)}%` }}
          />
        )}
        {stages.map((s) => {
          const known = s.startChapter <= limit || revealedStageIds.has(s.id)
          const left = X(s.startChapter)
          const width = Math.max(0.8, X(s.endChapter) - left)
          const sel = s.id === selectedStageId
          return (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              disabled={!known}
              onClick={() => onSelectStage(s.id)}
              title={known ? `${s.title}` : undefined}
              className={`absolute top-0 h-5 border-l-2 text-left transition-colors ${
                sel
                  ? 'border-lime bg-crimson text-ivory'
                  : known
                    ? 'border-ivory bg-ivory/15 hover:bg-lime hover:text-ink'
                    : 'border-ivory/20'
              }`}
              style={{ left: `${left}%`, width: `${width}%` }}
            >
              <span className="catalog block truncate px-1 leading-5">{known ? s.number : ''}</span>
            </button>
          )
        })}
        {visibleEvents.map((e) => (
          <span
            key={e.id}
            className="absolute top-6 h-3 w-0.5 bg-ivory"
            style={{ left: `${X(e.chapter)}%` }}
          />
        ))}
        <span className="absolute -top-1 h-14 w-1 bg-lime" style={{ left: `${X(viewChapter)}%` }} />
        <div className="absolute inset-x-0 bottom-0 flex justify-between">
          {[1, 20, 40, 60, 80, 95].map((c) => (
            <span
              key={c}
              className="catalog absolute -translate-x-1/2 text-[10px] text-ivory/60"
              style={{ left: `${X(c)}%` }}
            >
              {c}
            </span>
          ))}
        </div>
      </div>

      {nothingRead ? (
        // With nothing read there is nothing to replay: offer the setting instead of a dead slider.
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={onSetProgress}
            className="poster border-[3px] border-lime bg-lime px-3 py-1 text-base text-ink shadow-[3px_3px_0_#7829e8] hover:bg-ivory"
          >
            Set my chapter
          </button>
          <span className="text-sm text-ivory/70">
            Tell the archive how far you have read and the map replays the race up to there.
          </span>
        </div>
      ) : (
        <input
          id={id}
          type="range"
          min={1}
          max={Math.max(1, limit)}
          value={Math.max(1, Math.min(viewChapter, limit))}
          onChange={(e) => onViewChapter(Number(e.target.value))}
          className="scrubber mt-4 w-full pointer-coarse:min-h-11"
          style={{ width: `${Math.min(100, Math.max(6, X(Math.max(1, limit)) + 1.2))}%` }}
          aria-valuetext={`Chapter ${viewChapter}`}
        />
      )}
    </div>
  )
}
