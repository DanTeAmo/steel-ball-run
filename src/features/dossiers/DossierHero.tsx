import { Link } from 'react-router'
import type { Character } from '../../types'
import { Portrait } from './Portrait'
import { Motif } from './Motif'
import { themeFor } from './themes'

interface Props {
  character: Character
  /** `full` opens a dossier page; `compact` is a chapter opener in the catalogue. */
  size: 'full' | 'compact'
  /** Heading level: the dossier page uses h1, the catalogue h2. */
  as?: 'h1' | 'h2'
  index?: number
}

/**
 * Five different editorial compositions — one per character — sharing one data shape.
 * Layout and colour come from themes.ts; text comes only from the verified record.
 */
export function DossierHero({ character: c, size, as: H = 'h2', index }: Props) {
  const t = themeFor(c.id)
  const [first, ...rest] = c.name.split(' ')
  const last = rest.join(' ')
  const full = size === 'full'
  const h = full ? 'min-h-[calc(100svh-4rem)]' : 'min-h-[78vh]'
  const big = full ? 'text-[clamp(5rem,15vw,17rem)]' : 'text-[clamp(4rem,11vw,12rem)]'
  const kicker = (
    <p className="font-mono text-xs tracking-wide" style={{ color: t.fg }}>
      {index !== undefined && (
        <span className="mr-3">Chapter {String(index + 1).padStart(2, '0')}</span>
      )}
      File {c.archiveNo} — {c.roleLabel}
    </p>
  )
  const link = !full ? (
    <Link
      to={`/dossiers/${c.slug}`}
      className="btn mt-8 self-start"
      style={{ color: t.fg, borderColor: t.fg }}
      aria-label={`Open the dossier of ${c.name}`}
    >
      Open file {c.archiveNo}
    </Link>
  ) : null
  const style = { background: t.bg, color: t.fg }
  // The printed Japanese name runs down the outer edge of every opener.
  const ja = (
    <p
      lang="ja"
      className="jp vertical pointer-events-none absolute top-6 right-3 z-20 text-[clamp(1rem,1.8vw,1.6rem)] opacity-90 sm:right-5"
      style={{ color: t.fg }}
    >
      {c.nameJa}
    </p>
  )

  switch (t.layout) {
    // Johnny: cobalt cover, art bleeding off the right, name breaking across it.
    case 'cover':
      return (
        <section className={`relative isolate overflow-hidden ${h}`} style={style}>
          {ja}
          <Motif
            kind={t.motif}
            color={t.accent}
            className="absolute -bottom-[20%] -left-[10%] -z-10 w-[70%] opacity-50"
          />
          <div
            className="absolute inset-y-0 right-0 -z-10 w-[56%] max-md:w-full max-md:opacity-60"
            style={{ clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0 100%)' }}
          >
            <Portrait character={c} treatment="color" className="h-full" position="center 15%" />
          </div>
          <div className="relative flex h-full min-h-[inherit] flex-col justify-end px-4 pt-10 pb-12 sm:px-8">
            {kicker}
            <H aria-label={c.name} className={`poster mt-3 ${big} leading-[0.8]`}>
              <span className="block" style={{ color: t.accent }}>
                {first}
              </span>
              <span
                className="outline-text block"
                style={{ ['--stroke' as string]: t.fg, WebkitTextStrokeWidth: 3 }}
              >
                {last}
              </span>
            </H>
            <p className="editorial mt-6 max-w-[34ch] text-2xl leading-snug">{c.origin}</p>
            {link}
          </div>
        </section>
      )

    // Gyro: lime field, tilted gold plate with hard shadow, name stacked on the right.
    case 'split':
      return (
        <section
          className={`relative isolate grid overflow-hidden md:grid-cols-2 ${h}`}
          style={style}
        >
          {ja}
          <Motif
            kind={t.motif}
            color={t.accent}
            className="absolute top-[6%] right-[2%] -z-10 w-[34%] opacity-80"
          />
          <div className="relative flex items-center justify-center p-8 md:p-14">
            <div
              className="w-full max-w-[34rem] rotate-[-4deg] border-[3px] border-ink"
              style={{ boxShadow: `14px 14px 0 ${t.accent}` }}
            >
              <Portrait
                character={c}
                treatment="color"
                className="aspect-[4/5]"
                position="center 20%"
              />
            </div>
          </div>
          <div className="relative flex flex-col justify-center px-4 pb-12 sm:px-8 md:py-16">
            {kicker}
            <H aria-label={c.name} className={`poster mt-3 ${big} leading-[0.78]`}>
              {first}
              <br />
              <span style={{ color: t.accent }}>{last}</span>
            </H>
            <p className="editorial mt-6 max-w-[30ch] text-2xl leading-snug">{c.origin}</p>
            {link}
          </div>
        </section>
      )

    // Diego: ink, crimson sash, name stacked behind the art.
    case 'stack':
      return (
        <section className={`on-coal relative isolate overflow-hidden ${h}`} style={style}>
          {ja}
          <Motif
            kind={t.motif}
            color={t.accent}
            className="absolute inset-0 -z-20 h-full w-full opacity-90"
          />
          <div className="mx-auto grid h-full min-h-[inherit] max-w-[1800px] items-center gap-6 px-4 py-12 sm:px-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="relative z-10 md:-mr-[18%]">
              {kicker}
              <H
                aria-label={c.name}
                className={`poster mt-3 ${big} leading-[0.78] [text-shadow:6px_6px_0_#121116]`}
                style={{ color: t.fg }}
              >
                <span style={{ color: t.accent }}>{first}</span>
                <br />
                {last}
              </H>
              <p className="editorial mt-6 text-2xl">{c.origin}</p>
              {link}
            </div>
            <div className="w-full max-w-[28rem] justify-self-end rotate-[3deg] border-[3px] border-ivory shadow-[-14px_14px_0_#c92c48]">
              <Portrait
                character={c}
                treatment="color"
                className="aspect-[3/4]"
                position="62% 15%"
                eager={!full}
              />
            </div>
          </div>
        </section>
      )

    // Valentine: ivory with a striped column, Bodoni italic name — the formal one.
    case 'column':
      return (
        <section
          className={`relative isolate grid overflow-hidden md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${h}`}
          style={style}
        >
          {ja}
          <div className="relative min-h-[60vh]">
            <Motif
              kind={t.motif}
              color={t.plate}
              className="absolute inset-0 -z-10 h-full w-full"
            />
            <div
              className="absolute inset-[8%] border-[3px] border-ink"
              style={{ boxShadow: `-12px 12px 0 ${t.accent}` }}
            >
              <Portrait character={c} treatment="color" className="h-full" position="center 12%" />
            </div>
          </div>
          <div className="flex flex-col justify-center px-4 py-12 sm:px-10">
            {kicker}
            <H
              aria-label={c.name}
              className={`mt-4 normal-case ${full ? 'text-[clamp(4rem,10vw,11rem)]' : 'text-[clamp(3.4rem,7.5vw,8rem)]'} leading-[0.86]`}
            >
              <span className="editorial block">{first}</span>
              <span className="poster block" style={{ color: t.accent }}>
                {last}
              </span>
            </H>
            <p className="poster mt-6 text-3xl" style={{ color: t.plate }}>
              {c.roleLabel}
            </p>
            <p className="editorial mt-2 text-2xl">{c.origin}</p>
            {link}
          </div>
        </section>
      )

    // Lucy: dusty pink, purple frame offset, vertical name.
    case 'frame':
      return (
        <section className={`relative isolate overflow-hidden ${h}`} style={style}>
          {ja}
          <Motif
            kind={t.motif}
            color={t.accent}
            className="absolute -top-[10%] -right-[5%] -z-10 w-[55%] opacity-70"
          />
          <div className="mx-auto grid h-full min-h-[inherit] max-w-[1800px] items-center gap-8 px-4 py-12 sm:px-8 md:grid-cols-[auto_minmax(0,1fr)_auto]">
            <H
              aria-label={c.name}
              className={`poster vertical rotate-180 ${big} leading-[0.8] max-md:[writing-mode:horizontal-tb] max-md:rotate-0`}
              style={{ color: t.title ?? t.accent }}
            >
              {c.name}
            </H>
            <div className="relative mx-auto w-full max-w-[32rem]">
              <div
                className="absolute inset-0 translate-x-6 translate-y-6 border-[3px] border-ink"
                style={{ background: t.accent }}
              />
              <div className="relative border-[3px] border-ink">
                <Portrait
                  character={c}
                  treatment="color"
                  className="aspect-[4/5]"
                  position="center 18%"
                />
              </div>
            </div>
            <div className="max-w-[22rem] self-end border-[3px] border-ink bg-ivory p-5 shadow-[8px_8px_0_#121116]">
              {kicker}
              <p className="editorial mt-3 text-3xl leading-tight">{c.origin}</p>
              {link}
            </div>
          </div>
        </section>
      )
  }
}
