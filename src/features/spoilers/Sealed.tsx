import type { ReactNode } from 'react'
import { useSpoilers } from './useSpoilers'

interface SealedProps {
  chapter: number
  /** Stable key so the reader can unseal just this record. */
  revealKey: string
  children: ReactNode
  /** Neutral description of what is hidden — must not itself spoil. */
  what?: string
  inline?: boolean
}

/**
 * Renders children only when the reader has reached `chapter`. Otherwise shows a redaction
 * block that names the chapter, never the content.
 */
export function Sealed({
  chapter,
  revealKey,
  children,
  what = 'This record',
  inline,
}: SealedProps) {
  const { canSee, reveal } = useSpoilers()
  if (canSee(chapter, revealKey)) return <>{children}</>

  if (inline) {
    return (
      <button
        type="button"
        onClick={() => reveal(revealKey)}
        className="sealed catalog inline-block px-2 align-baseline"
        title={`Sealed until chapter ${chapter}. Select to reveal.`}
      >
        <span className="sr-only">Sealed until chapter {chapter}. Reveal.</span>
        <span aria-hidden="true">sealed, ch. {chapter}</span>
      </button>
    )
  }

  return (
    <div className="sealed flex flex-wrap items-center justify-between gap-3 px-4 py-3" role="note">
      <p className="text-sm">
        {what} is sealed until <span className="catalog">chapter {chapter}</span>.
      </p>
      <button
        type="button"
        className="btn on-coal !min-h-8 !px-3 !py-1 !text-sm"
        onClick={() => reveal(revealKey)}
      >
        Reveal this record
      </button>
    </div>
  )
}
