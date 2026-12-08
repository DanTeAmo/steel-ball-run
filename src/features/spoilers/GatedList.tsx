import type { ReactNode } from 'react'
import { useSpoilers } from './useSpoilers'

export interface GatedItem {
  key: string
  chapter: number
  node: ReactNode
}

/**
 * Renders the items the reader may see, followed by one neutral line for everything sealed.
 * Unlike per-item redaction bars, it does not reveal which chapters hold future entries.
 */
export function GatedList({
  items,
  as: Tag = 'ul',
  className,
  noun = 'entry',
  empty,
}: {
  items: GatedItem[]
  as?: 'ul' | 'ol' | 'div'
  className?: string
  noun?: string
  empty?: ReactNode
}) {
  const { canSee, reveal } = useSpoilers()
  const shown = items.filter((i) => canSee(i.chapter, i.key))
  const hidden = items
    .filter((i) => !canSee(i.chapter, i.key))
    .sort((a, b) => a.chapter - b.chapter)
  const Item = Tag === 'div' ? 'div' : 'li'
  return (
    <>
      <Tag className={className}>
        {shown.map((i) => (
          <Item key={i.key}>{i.node}</Item>
        ))}
        {shown.length === 0 && hidden.length === 0 && empty && <Item>{empty}</Item>}
      </Tag>
      {hidden.length > 0 && (
        <p className="sealed mt-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
          <span>
            {hidden.length} later {hidden.length === 1 ? noun : plural(noun)} sealed beyond your
            progress.
          </span>
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => reveal(hidden[0]!.key)}
          >
            Reveal the next one
          </button>
        </p>
      )}
    </>
  )
}

const plural = (n: string) => (n.endsWith('y') ? `${n.slice(0, -1)}ies` : `${n}s`)
