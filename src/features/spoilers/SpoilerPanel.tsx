import { useEffect, useId, useRef } from 'react'
import { TOTAL_CHAPTERS } from './spoilerStore'
import { useSpoilers } from './useSpoilers'

/** Modal dialog for spoiler settings. Uses the native <dialog> for focus trapping and Esc. */
export function SpoilerPanel() {
  const { settings, setEnabled, setMaxChapter, resealAll, panelOpen, setPanelOpen } = useSpoilers()
  const ref = useRef<HTMLDialogElement>(null)
  const sliderId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (panelOpen && !d.open) {
      if (typeof d.showModal === 'function') d.showModal()
      else d.setAttribute('open', '')
    } else if (!panelOpen && d.open) {
      if (typeof d.close === 'function') d.close()
      else d.removeAttribute('open')
    }
  }, [panelOpen])

  const small = 'btn !min-h-8 !py-1 !text-sm'

  return (
    <dialog
      ref={ref}
      onClose={() => setPanelOpen(false)}
      onClick={(e) => {
        if (e.target === ref.current) setPanelOpen(false)
      }}
      aria-labelledby="spoiler-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] border border-coal bg-paper-light p-0 text-coal backdrop:bg-coal/70"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id="spoiler-title" className="text-3xl">
            Reading progress
          </h2>
          <button
            type="button"
            className="catalog p-2 hover:text-blood"
            onClick={() => setPanelOpen(false)}
            aria-label="Close reading progress"
          >
            close
          </button>
        </div>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-ink">
          The archive hides abilities, events, results and relationships from chapters you have not
          read yet. The setting is stored in this browser only.
        </p>

        <label className="mt-6 flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-blood"
            checked={settings.enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>Hide content beyond my progress</span>
        </label>

        <div className={settings.enabled ? 'mt-6' : 'mt-6 opacity-40'}>
          <label htmlFor={sliderId} className="flex items-baseline justify-between">
            <span className="label">Last chapter read</span>
            <span className="font-display text-4xl tabular-nums">
              {settings.maxChapter}
              <span className="catalog ml-2 text-dust">/ {TOTAL_CHAPTERS}</span>
            </span>
          </label>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={TOTAL_CHAPTERS}
            step={1}
            value={settings.maxChapter}
            disabled={!settings.enabled}
            onChange={(e) => setMaxChapter(Number(e.target.value))}
            className="mt-2 w-full"
            aria-valuetext={`Chapter ${settings.maxChapter} of ${TOTAL_CHAPTERS}`}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={small}
              disabled={!settings.enabled}
              onClick={() => setMaxChapter(0)}
            >
              Not started
            </button>
            <button
              type="button"
              className={small}
              disabled={!settings.enabled}
              onClick={() => setMaxChapter(TOTAL_CHAPTERS)}
            >
              Finished the series
            </button>
          </div>
        </div>

        <div className="rule mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm text-dust">
            {settings.revealed.length === 0
              ? 'No records unsealed one by one.'
              : `${settings.revealed.length} record${settings.revealed.length === 1 ? '' : 's'} unsealed one by one.`}
          </p>
          <button
            type="button"
            className="link-archive text-sm disabled:opacity-40"
            onClick={resealAll}
            disabled={settings.revealed.length === 0}
          >
            Reseal all
          </button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-dust">
          This is a courtesy filter, not access control: the archive is a static site and its data
          files are public.
        </p>
      </div>
    </dialog>
  )
}
