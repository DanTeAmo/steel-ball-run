import { useContext } from 'react'
import { getSource, resolve } from '../../data'
import { SpoilerContext } from '../../features/spoilers/SpoilerContext'

/** Compact citation line for a record. */
export function SourceList({ ids, className = '' }: { ids: string[]; className?: string }) {
  const list = resolve([...new Set(ids)], getSource)
  if (list.length === 0) return null
  return (
    <p className={`text-xs leading-relaxed text-dust ${className}`}>
      <span className="label !text-xs">Sources </span>
      {list.map((s, i) => (
        <span key={s.id}>
          <a href={s.url} target="_blank" rel="noreferrer" className="link-archive">
            {s.publisher === 'JoJo’s Bizarre Encyclopedia' ||
            s.publisher === "JoJo's Bizarre Encyclopedia"
              ? `JoJo Wiki: ${s.title}`
              : `${s.publisher}: ${s.title}`}
          </a>
          {i < list.length - 1 ? '; ' : ''}
        </span>
      ))}
    </p>
  )
}

export function ChapterTag({ from, to }: { from: number; to?: number }) {
  // An end chapter past the reader's progress would tell how long the arc lasts: leave it off.
  const spoilers = useContext(SpoilerContext)
  const end = to && (!spoilers || spoilers.canSee(to)) ? to : undefined
  return (
    <span className="catalog whitespace-nowrap text-dust">
      {end && end !== from ? `ch. ${from}–${end}` : `ch. ${from}`}
    </span>
  )
}
