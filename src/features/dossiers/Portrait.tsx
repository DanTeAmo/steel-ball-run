import type { CSSProperties } from 'react'
import type { Character } from '../../types'
import { themeFor } from './themes'

const url = (p: string) => `${import.meta.env.BASE_URL}${p}`

/**
 * Character artwork. `duotone` multiplies greyscale art into the theme's plate colour for the
 * editorial look; `color` shows the original. Without artwork, an explicitly labelled empty
 * plate is shown — never an invented likeness.
 */
export function Portrait({
  character,
  size = 'lg',
  treatment = 'duotone',
  className = '',
  style,
  fit = 'cover',
  position = 'center top',
  eager,
  // Narrow screens ask for 60vw: at 2.6–3× density that caps the art near 1.6×, which keeps
  // phones on the 800 px copy (a deliberate weight-for-sharpness trade on halftone art).
  sizes = '(min-width: 1024px) 50vw, 60vw',
}: {
  character: Character
  size?: 'sm' | 'lg'
  treatment?: 'duotone' | 'color'
  className?: string
  style?: CSSProperties
  fit?: 'cover' | 'contain'
  position?: string
  /** Load immediately (for art that is visible as soon as its section appears). */
  eager?: boolean
  /** Rendered width, so a phone or a small card loads the 480 px copy (scripts/portrait-variants.mjs). */
  sizes?: string
}) {
  const t = themeFor(character.id)
  const small = size === 'sm'
  if (!character.portrait) {
    return (
      <div
        className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden border-[3px] border-ink p-3 ${className}`}
        style={{ background: t.plate, color: '#121116', ...style }}
        role="img"
        aria-label={`Portrait of ${character.name} not yet supplied`}
      >
        <span className="halftone absolute inset-0 opacity-25" />
        <span className="catalog relative">Plate {character.archiveNo}</span>
        <span
          className={`relative bg-ivory px-2 py-1 ${small ? 'text-xs' : 'text-sm'} leading-snug`}
        >
          Portrait not yet supplied.
        </span>
      </div>
    )
  }
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: treatment === 'duotone' ? t.plate : undefined, ...style }}
    >
      <img
        src={url(character.portrait)}
        srcSet={[480, 800]
          .map((w) => `${url(character.portrait!.replace(/\.webp$/, `-${w}.webp`))} ${w}w`)
          .concat(`${url(character.portrait)} 1000w`)
          .join(', ')}
        sizes={sizes}
        alt={`${character.name}, artwork by Hirohiko Araki`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={`h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${treatment === 'duotone' ? 'duotone' : ''}`}
        style={{ objectPosition: position }}
      />
    </div>
  )
}
