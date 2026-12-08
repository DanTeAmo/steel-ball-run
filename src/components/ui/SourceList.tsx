import { getSource, resolve } from '../../data'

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
  return (
    <span className="catalog whitespace-nowrap text-dust">
      {to && to !== from ? `ch. ${from}–${to}` : `ch. ${from}`}
    </span>
  )
}
