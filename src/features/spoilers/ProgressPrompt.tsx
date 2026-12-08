import { TOTAL_CHAPTERS } from './spoilerStore'
import { useSpoilers } from './useSpoilers'

/** Shown until the reader sets their progress once; explains why records may look empty. */
export function ProgressPrompt({ tone = 'paper' }: { tone?: 'paper' | 'coal' }) {
  const { settings, setMaxChapter, setEnabled, setPanelOpen } = useSpoilers()
  if (settings.configured) return null
  const coal = tone === 'coal'
  return (
    <aside
      aria-label="Spoiler protection"
      className={`flex flex-wrap items-center gap-x-6 gap-y-3 border px-4 py-3 text-[0.95rem] ${
        coal ? 'on-coal border-gold/50 text-paper' : 'border-blood/60 bg-paper-light'
      }`}
    >
      <p className="min-w-[16rem] flex-1">
        Spoiler protection is on, and nothing past chapter {settings.maxChapter} is shown yet. How
        far have you read?
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn !min-h-9 !py-1 !text-sm"
          onClick={() => setPanelOpen(true)}
        >
          Set my chapter
        </button>
        <button
          type="button"
          className="btn !min-h-9 !py-1 !text-sm"
          onClick={() => {
            setMaxChapter(TOTAL_CHAPTERS)
            setEnabled(false)
          }}
        >
          I&rsquo;ve finished the series
        </button>
      </div>
    </aside>
  )
}
