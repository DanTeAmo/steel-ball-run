import { Link } from 'react-router'
import { getCharacter } from '../../data'
import { useSpoilers } from '../spoilers/useSpoilers'
import type { Moment } from './moments'

const url = (p: string) => `${import.meta.env.BASE_URL}${p}`

/** Hover/focus card for one moment: picture, chapter, title, two-line summary. */
export function MomentCard({ moment: m, compact }: { moment: Moment; compact?: boolean }) {
  const { canSee } = useSpoilers()
  const artChar = m.art.characterId ? getCharacter(m.art.characterId) : undefined
  const artOk = !artChar || canSee(artChar.firstChapter, `dossier:${artChar.id}`)
  return (
    <Link
      to={`/race/moments/${m.slug}`}
      className="group block border-[3px] border-ink bg-ivory text-ink shadow-[6px_6px_0_#121116] transition-transform hover:-translate-y-0.5"
    >
      {!compact && (
        <div className="relative aspect-[16/10] overflow-hidden border-b-[3px] border-ink bg-crimson">
          {artOk && m.art.src ? (
            <img
              src={url(m.art.src)}
              alt={m.art.alt}
              className="h-full w-full object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <span className="halftone-lg absolute inset-0 text-ink/40" />
          )}
          <span className="catalog absolute right-2 bottom-2 bg-ink px-1.5 text-ivory">
            ch. {m.event.chapter}
            {m.event.endChapter && m.event.endChapter !== m.event.chapter
              ? `–${m.event.endChapter}`
              : ''}
          </span>
        </div>
      )}
      <div className="p-3">
        <p className="font-mono text-[0.7rem]">
          {m.stage.title}
          {compact && ` — ch. ${m.event.chapter}`}
        </p>
        <p className="poster mt-1 text-2xl leading-[0.95]">{m.event.title}</p>
        {!compact && <p className="mt-2 line-clamp-3 text-sm leading-snug">{m.event.summary}</p>}
        <p className="poster mt-2 text-sm text-crimson group-hover:underline">Read the record</p>
      </div>
    </Link>
  )
}

/**
 * Card for a moment beyond the reader's progress on a stage they can see. It names only the
 * stage: no title, picture or chapter, so it does not hint at what or when.
 */
export function SealedMomentCard({
  moment: m,
  onReveal,
}: {
  moment: Moment
  onReveal: () => void
}) {
  return (
    <div className="border-[3px] border-ink bg-ivory text-ink shadow-[6px_6px_0_#121116]">
      <div className="sealed px-3 py-2">
        <p className="poster text-xl leading-none text-ivory">Sealed moment</p>
      </div>
      <div className="p-3">
        <p className="font-mono text-[0.7rem]">{m.stage.title}</p>
        <p className="mt-1 text-sm leading-snug">
          A moment on this stage lies beyond your reading progress.
        </p>
        <button
          type="button"
          onClick={onReveal}
          className="poster mt-2 text-sm text-crimson underline-offset-2 hover:underline"
        >
          Reveal this moment
        </button>
      </div>
    </div>
  )
}
