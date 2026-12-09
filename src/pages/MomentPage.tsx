import { Link, Navigate, useParams } from 'react-router'
import { getCharacter, resolve } from '../data'
import { getMomentBySlug, moments, placementNote } from '../features/race/moments'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import { GatedList } from '../features/spoilers/GatedList'
import { ChapterTag, SourceList } from '../components/ui/SourceList'
import { SpeedLines, Star } from '../components/graphics/Graphics'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { formatCoord, pad2 } from '../utils/format'
import NotFoundPage from './NotFoundPage'

const url = (p: string) => `${import.meta.env.BASE_URL}${p}`

/**
 * Old slugs that still arrive by link. "d4c" became "valentines-stand": the abbreviation is first
 * used in ch. 69, after the moment opens (ch. 61).
 */
const RENAMED: Record<string, string> = { d4c: 'valentines-stand' }

/** A short article for one key moment of the race, assembled from verified records only. */
export default function MomentPage() {
  const { slug = '' } = useParams()
  const m = getMomentBySlug(slug)
  const renamed = RENAMED[slug]
  const { canSee, reveal } = useSpoilers()
  const open = m ? canSee(m.event.chapter, `event:${m.event.id}`) : false
  useDocumentTitle(m ? (open ? m.event.title : 'Sealed moment') : 'Moment not found')

  if (renamed) return <Navigate to={`/race/moments/${renamed}`} replace />
  if (!m) return <NotFoundPage what="moment" />

  if (!open) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="font-mono text-xs">{m.stage.title}</p>
        <h1 className="poster mt-2 text-7xl">Sealed moment</h1>
        <div className="sealed mt-8 px-6 py-8">
          <p>
            This record opens at <span className="catalog">chapter {m.event.chapter}</span>.
          </p>
          <button type="button" className="btn mt-4" onClick={() => reveal(`event:${m.event.id}`)}>
            Reveal this record
          </button>
        </div>
        <Link to="/race" className="link-archive mt-8 inline-block">
          Back to the map
        </Link>
      </div>
    )
  }

  const people = resolve(m.event.characterIds, getCharacter).filter((c) =>
    canSee(c.firstChapter, `dossier:${c.id}`),
  )
  const artChar = m.art.characterId ? getCharacter(m.art.characterId) : undefined
  const artOk = !artChar || canSee(artChar.firstChapter, `dossier:${artChar.id}`)

  // Chronological neighbours the reader is allowed to see.
  const seen = moments.filter((x) => canSee(x.event.chapter, `event:${x.event.id}`))
  const i = seen.findIndex((x) => x.id === m.id)
  const prev = seen[i - 1]
  const next = seen[i + 1]

  return (
    <article>
      {/* Hero: image panel slanting into a crimson field */}
      <header className="on-coal relative isolate overflow-hidden bg-crimson text-ivory">
        <SpeedLines className="absolute inset-0 -z-10 h-full w-full text-ink/20" cx={80} cy={50} />
        <div className="mx-auto grid max-w-[1800px] gap-8 px-4 pt-8 pb-12 sm:px-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <nav aria-label="Breadcrumb" className="font-mono text-xs">
              <Link to="/race" className="link-archive">
                The Race
              </Link>{' '}
              /{' '}
              <Link to={`/race/${m.stage.slug}`} className="link-archive">
                {m.stage.title}
              </Link>
            </nav>
            <p className="poster outline-text mt-6 text-[7rem] leading-[0.8] [--stroke:#f2ece0] [-webkit-text-stroke-width:3px]">
              {pad2(m.stage.number)}
            </p>
            <h1 className="poster text-[clamp(3.5rem,8vw,8rem)] leading-[0.82] [text-shadow:6px_6px_0_#121116]">
              {m.event.title}
            </h1>
            <p className="mt-4 flex flex-wrap items-center gap-3 font-mono text-sm [&_.catalog]:!text-ivory">
              <Star size={14} className="text-lime" />
              <ChapterTag from={m.event.chapter} to={m.event.endChapter} />
              <span>
                — {m.stage.from} to {m.stage.to}
              </span>
            </p>
          </div>
          <figure className="lg:col-span-6">
            <div
              className="relative aspect-[16/11] overflow-hidden border-[3px] border-ink shadow-[12px_12px_0_#121116]"
              style={{ clipPath: 'polygon(8% 0, 100% 0, 100% 100%, 0 100%)' }}
            >
              {artOk && m.art.src ? (
                <img
                  src={url(m.art.src)}
                  alt={m.art.alt}
                  className="h-full w-full object-cover object-[center_20%]"
                />
              ) : (
                <span className="halftone-lg absolute inset-0 bg-ink text-ivory/30" />
              )}
            </div>
            {/* The caption names the subject, so it goes with the picture it describes. */}
            {artOk && m.art.src && (
              <figcaption className="catalog mt-3 text-right">
                {m.art.alt} — {m.art.credit}
              </figcaption>
            )}
          </figure>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1800px] gap-12 px-4 py-16 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="editorial text-[clamp(1.6rem,2.6vw,2.4rem)] leading-tight">
            {m.event.summary}
          </p>

          <section className="mt-14" aria-labelledby="stage-ctx">
            <h2 id="stage-ctx" className="poster text-5xl text-crimson">
              On this stage
            </h2>
            <GatedList
              as="div"
              className="prose-archive mt-4 space-y-4"
              noun="passage"
              items={m.stage.summary.map((p, k) => ({
                key: `stage-text:${m.stage.id}:${k}`,
                chapter: p.chapter,
                node: <p>{p.text}</p>,
              }))}
            />
            <Link to={`/race/${m.stage.slug}`} className="btn mt-6">
              Follow {m.stage.title.toLowerCase()} on the map
            </Link>
          </section>
        </div>

        <aside className="space-y-8 lg:col-span-4 lg:col-start-9">
          <section className="panel panel-cut p-5" aria-labelledby="where">
            <h2 id="where" className="poster text-3xl">
              Where
            </h2>
            {m.location && (
              <>
                <p className="poster mt-2 text-2xl">{m.location.name}</p>
                <p className="catalog">{formatCoord(m.location.coordinates)}</p>
              </>
            )}
            <p className="mt-2 text-sm leading-relaxed">{placementNote(m)}</p>
            {m.location && <p className="mt-2 text-sm leading-relaxed">{m.location.note}</p>}
            {m.placement !== 'unmapped' && (
              <Link to="/race" className="link-archive mt-3 inline-block text-sm">
                See it on the 1890 map
              </Link>
            )}
          </section>

          {people.length > 0 && (
            <section aria-labelledby="who">
              <h2 id="who" className="label">
                People in this record
              </h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {people.map((c) => (
                  <li key={c.id}>
                    <Link to={`/dossiers/${c.slug}`} className="chip hover:bg-lime">
                      <span className="catalog">{c.archiveNo}</span> {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <SourceList ids={m.event.sourceIds} />
        </aside>
      </div>

      <nav
        aria-label="Moments"
        className="on-coal grid border-t-[3px] border-ink bg-ink text-ivory sm:grid-cols-2"
      >
        {prev ? (
          <Link
            to={`/race/moments/${prev.slug}`}
            className="group block p-6 hover:bg-crimson sm:p-8"
          >
            <span className="font-mono text-xs">Previous moment — ch. {prev.event.chapter}</span>
            <span className="poster mt-1 block text-3xl group-hover:text-lime">
              {prev.event.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            to={`/race/moments/${next.slug}`}
            className="group block border-ivory/20 p-6 text-right hover:bg-crimson sm:border-l-[3px] sm:p-8"
          >
            <span className="font-mono text-xs">Next moment — ch. {next.event.chapter}</span>
            <span className="poster mt-1 block text-3xl group-hover:text-lime">
              {next.event.title}
            </span>
          </Link>
        ) : (
          <span className="p-6 text-right font-mono text-xs text-ivory/60 sm:p-8">
            Later moments are sealed beyond your progress, or this is the last.
          </span>
        )}
      </nav>
    </article>
  )
}
