import { Link } from 'react-router'
import {
  charactersForStage,
  eventsForStage,
  getCharacter,
  getLocation,
  nameGate,
  resolve,
} from '../../data'
import type { Location, RaceStage } from '../../types'
import { Sealed } from '../spoilers/Sealed'
import { GatedList } from '../spoilers/GatedList'
import { useSpoilers } from '../spoilers/useSpoilers'
import { ChapterTag, SourceList } from '../../components/ui/SourceList'
import { formatCoord } from '../../utils/format'
import { STAGE_PHOTO } from './moments'

export function StagePanel({
  stage,
  onClose,
  onSelectLocation,
}: {
  stage: RaceStage
  onClose: () => void
  onSelectLocation: (id: string) => void
}) {
  const { canSee } = useSpoilers()
  const evs = eventsForStage(stage.id)
  const people = charactersForStage(stage)
  const places = resolve(stage.routeLocationIds, getLocation)
  const winner = stage.winnerId ? getCharacter(stage.winnerId) : null
  // A stage open only because the reader unsealed it by hand shows all of its places; otherwise
  // each place keeps its own gate (a stage can open before its later places are reached).
  const byHand = !canSee(stage.startChapter)
  const photo = STAGE_PHOTO[stage.id]
  // The caption and alt text name the pictured place: neutral until that place is reached.
  const photoText =
    photo && (byHand || canSee(nameGate(photo.alt)))
      ? photo.alt
      : `Stage ${stage.number}, a period photograph`

  return (
    <article className="panel-in" aria-labelledby={`stage-${stage.id}`}>
      <header className="relative flex items-start justify-between gap-4">
        <div>
          <p
            aria-hidden="true"
            className="poster outline-text -mb-4 text-[8.5rem] leading-[0.8] [--stroke:#c92c48] [-webkit-text-stroke-width:3px]"
          >
            {String(stage.number).padStart(2, '0')}
          </p>
          <h2 id={`stage-${stage.id}`} className="poster relative text-6xl leading-[0.85]">
            {stage.title}
          </h2>
          <p className="catalog mt-2">
            Stage {stage.number} of 9 —{' '}
            <ChapterTag from={stage.startChapter} to={stage.endChapter} />
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="poster border-[3px] border-ink bg-lime px-2 py-0.5 text-lg hover:bg-ink hover:text-lime"
          aria-label="Close stage record"
        >
          close
        </button>
      </header>

      {photo && (
        <figure className="mt-4">
          <div className="aspect-[16/9] overflow-hidden border-[3px] border-ink">
            <img
              src={`${import.meta.env.BASE_URL}${photo.src}`}
              alt={photoText}
              className="h-full w-full object-cover sepia-[0.15]"
              loading="lazy"
            />
          </div>
          <figcaption className="catalog mt-1 text-dust">
            {photoText} — {photo.credit}
          </figcaption>
        </figure>
      )}
      <p className="editorial mt-5 text-3xl leading-[1.05]">
        {stage.from} <span className="poster not-italic text-crimson">→</span> {stage.to}
      </p>

      <dl className="mt-5 grid grid-cols-2 border-[3px] border-ink bg-ivory text-sm [&>div]:p-3 [&>div+div]:border-l-[3px] [&>div+div]:border-ink">
        <div>
          <dt className="label">Distance</dt>
          <dd className="poster text-3xl">
            {stage.distance ?? <span className="text-crimson">Disputed</span>}
          </dd>
        </div>
        <div>
          <dt className="label">Stage winner</dt>
          <dd>
            {stage.winnerChapter !== null ? (
              <Sealed chapter={stage.winnerChapter} revealKey={`stage-result:${stage.id}`} inline>
                {winner ? (
                  <Link to={`/dossiers/${winner.slug}`} className="link-archive">
                    {winner.name}
                  </Link>
                ) : (
                  stage.winnerName
                )}
              </Sealed>
            ) : (
              'Unknown'
            )}
          </dd>
        </div>
      </dl>
      {stage.conflict && (
        <p className="mt-2 text-xs leading-relaxed text-blood">{stage.conflict}</p>
      )}

      <GatedList
        as="div"
        className="prose-archive mt-4 space-y-3 !text-[0.95rem]"
        noun="passage"
        items={stage.summary.map((p, i) => ({
          key: `stage-text:${stage.id}:${i}`,
          chapter: p.chapter,
          node: <p>{p.text}</p>,
        }))}
      />

      {evs.length > 0 && (
        <section className="mt-6">
          <h3 className="label">Events on this stage</h3>
          <GatedList
            as="ol"
            className="mt-3 space-y-5 [&>li]:border-[3px] [&>li]:border-ink [&>li]:bg-ivory [&>li]:p-4 [&>li]:shadow-[6px_6px_0_#121116] [&>li:nth-child(odd)]:-rotate-[0.6deg] [&>li:nth-child(even)]:rotate-[0.5deg] [&>li:nth-child(3n)]:bg-lime"
            noun="event"
            empty={<p className="text-sm text-dust">None yet at your reading progress.</p>}
            items={evs.map((e) => ({
              key: `event:${e.id}`,
              chapter: e.chapter,
              node: (
                <>
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="poster text-2xl leading-none">{e.title}</span>
                    <ChapterTag from={e.chapter} to={e.endChapter} />
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">{e.summary}</p>
                  {e.locationId && (
                    <button
                      type="button"
                      className="link-archive mt-1 text-xs"
                      onClick={() => onSelectLocation(e.locationId!)}
                    >
                      Show {getLocation(e.locationId)?.name} on the map
                    </button>
                  )}
                </>
              ),
            }))}
          />
        </section>
      )}

      {people.some((p) => canSee(Math.max(p.chapter, p.character.firstChapter))) && (
        <section className="mt-6">
          <h3 className="label">Riders and figures in this record</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {people
              .filter((p) => canSee(Math.max(p.chapter, p.character.firstChapter)))
              .map(({ character }) => (
                <li key={character.id}>
                  <Link
                    to={`/dossiers/${character.slug}`}
                    className="chip hover:border-blood hover:text-blood"
                  >
                    <span className="catalog">{character.archiveNo}</span> {character.name}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h3 className="label">Mapped places</h3>
        <GatedList
          className="mt-2 divide-y divide-coal/10 text-sm"
          noun="place"
          items={places.map((l) => ({
            key: `place:${l.id}`,
            chapter: byHand ? 0 : l.chapter,
            node: <PlaceRow loc={l} onSelect={() => onSelectLocation(l.id)} />,
          }))}
        />
        {stage.routeLocationIds.length < 2 && (
          <p className="mt-2 text-xs text-dust">
            This stage&rsquo;s goal, {stage.to}, cannot be tied to a real site, so no route is
            drawn.
          </p>
        )}
        <p className="mt-2 text-xs italic text-dust">
          Approximate route reconstruction between named places.
        </p>
      </section>

      <SourceList ids={stage.sourceIds} className="mt-6" />
    </article>
  )
}

function PlaceRow({ loc, onSelect }: { loc: Location; onSelect: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-baseline justify-between gap-3 py-2 text-left hover:text-blood"
      >
        <span>
          {loc.name}
          {loc.precision === 'approximate' && (
            <span className="ml-1 text-xs text-dust">(approx.)</span>
          )}
        </span>
        <span className="catalog text-dust">{formatCoord(loc.coordinates)}</span>
      </button>
    </>
  )
}

export function LocationPanel({ loc, onClose }: { loc: Location; onClose: () => void }) {
  return (
    <article className="panel-in" aria-labelledby={`loc-${loc.id}`}>
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="catalog text-dust">{formatCoord(loc.coordinates)}</p>
          <h2 id={`loc-${loc.id}`} className="mt-1 text-4xl leading-none">
            {loc.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="catalog p-1 hover:text-blood"
          aria-label="Close place record"
        >
          close
        </button>
      </header>
      <p className="mt-3 italic">{loc.modernName}</p>
      <p className="mt-1 text-sm">
        <span className="label">Precision </span>
        {loc.precision === 'exact'
          ? 'Confirmed real-world place'
          : 'Approximate: reference point for a wider area'}
      </p>
      <p className="mt-4 text-[0.95rem] leading-relaxed">{loc.note}</p>
      <SourceList ids={loc.sourceIds} className="mt-6" />
    </article>
  )
}
