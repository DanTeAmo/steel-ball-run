import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  abilitiesForCharacter,
  eventsForCharacter,
  getCharacter,
  getCharacterBySlug,
  getExperiment,
  getStage,
  locationsForCharacter,
  relationshipsFor,
  RELATIONSHIP_STYLE,
  resolve,
  stagesForCharacter,
} from '../data'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import { Sealed } from '../features/spoilers/Sealed'
import { GatedList } from '../features/spoilers/GatedList'
import { DossierHero } from '../features/dossiers/DossierHero'
import { themeFor } from '../features/dossiers/themes'
import { ChapterTag, SourceList } from '../components/ui/SourceList'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { pad2 } from '../utils/format'
import NotFoundPage from './NotFoundPage'

export default function CharacterPage() {
  const { characterId = '' } = useParams()
  const c = getCharacterBySlug(characterId)
  const { canSee, reveal } = useSpoilers()
  const open = c ? canSee(c.firstChapter, `dossier:${c.id}`) : false
  useDocumentTitle(c ? (open ? c.name : `File ${c.archiveNo}`) : 'File not found')

  if (!c) return <NotFoundPage what="dossier" />

  if (!open) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
        <p className="catalog text-dust">File {c.archiveNo}</p>
        <h1 className="mt-2 text-5xl">Sealed dossier</h1>
        <div className="sealed mt-8 px-6 py-8">
          <p>
            This file opens at <span className="catalog">chapter {c.firstChapter}</span>. Its
            subject&rsquo;s name and portrait stay hidden until then.
          </p>
          <button
            type="button"
            className="btn on-coal mt-4"
            onClick={() => reveal(`dossier:${c.id}`)}
          >
            Reveal this file
          </button>
        </div>
        <Link to="/dossiers" className="link-archive mt-8 inline-block">
          Back to all dossiers
        </Link>
      </div>
    )
  }

  const abilities = abilitiesForCharacter(c.id)
  const stages = stagesForCharacter(c.id)
  const places = locationsForCharacter(c.id)
  const rels = relationshipsFor(c.id)
  const evs = eventsForCharacter(c.id)
  // Cite only abilities the reader can see: a sealed ability's article title is its name.
  // An ability shown under a sealed name (namedChapter) is still unnamed, so it is not cited either.
  const allSources = [
    ...c.sourceIds,
    ...abilities
      .filter(
        (a) =>
          canSee(a.chapter, `ability:${a.id}`) &&
          (!a.namedChapter || canSee(a.namedChapter, `ability-name:${a.id}`)),
      )
      .flatMap((a) => a.sourceIds),
  ]

  const t = themeFor(c.id)
  // Lime reads poorly as text on ivory; characters with a lime accent use their ground colour.
  const accent = t.accent === '#d5f542' ? t.bg : t.accent
  const strip = t.accent === '#d5f542' ? t.accent : t.plate
  // Ink on the strip unless it is too dark for small text (crimson): then ivory (WCAG 4.5:1).
  const stripText = strip === '#c92c48' ? 'text-ivory' : 'text-ink'

  return (
    <article style={{ ['--accent' as string]: accent }}>
      <DossierHero character={c} size="full" as="h1" />

      {/* Fact strip: the file's vital statistics in the character's colours. */}
      <div className={`border-y-[3px] border-ink ${stripText}`} style={{ background: strip }}>
        <dl className="mx-auto grid max-w-[1800px] grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="File">{c.archiveNo}</Field>
          <Field label="Origin">{c.origin}</Field>
          {c.horse && (
            <Field label="Horse">
              <Sealed chapter={c.horse.chapter} revealKey={`horse:${c.id}`} inline>
                {c.horse.text}
              </Sealed>
            </Field>
          )}
          {c.facts.map((f) => (
            <Field key={f.label} label={f.label}>
              <Sealed chapter={f.chapter} revealKey={`fact:${c.id}:${f.label}`} inline>
                {f.value}
                {f.uncertain && (
                  <span className="mt-1 block font-sans text-xs normal-case" title={f.uncertain}>
                    Uncertain: {f.uncertain}
                  </span>
                )}
              </Sealed>
            </Field>
          ))}
        </dl>
      </div>

      <div className="mx-auto max-w-[1800px] px-4 pt-6 pb-24 sm:px-8">
        <nav aria-label="Breadcrumb" className="catalog">
          <Link to="/dossiers" className="link-archive">
            Dossiers
          </Link>{' '}
          / File {c.archiveNo}
        </nav>

        <div className="mt-16 grid gap-12 lg:grid-cols-12">
          <div className="space-y-14 lg:col-span-7">
            <section aria-labelledby="bio">
              <h2 id="bio" className="poster text-[clamp(3rem,6vw,5.5rem)] text-[var(--accent)]">
                Biography
              </h2>
              <div className="prose-archive mt-4 space-y-4">
                <Sealed chapter={c.summary.chapter} revealKey={`dossier:${c.id}`}>
                  <p className="editorial text-3xl leading-tight">{c.summary.text}</p>
                </Sealed>
                <GatedList
                  as="div"
                  className="space-y-4"
                  noun="entry"
                  items={c.biography.map((b, i) => ({
                    key: `bio:${c.id}:${i}`,
                    chapter: b.chapter,
                    node: (
                      <p>
                        {b.text} <ChapterTag from={b.chapter} />
                      </p>
                    ),
                  }))}
                />
              </div>
            </section>

            <section aria-labelledby="motivation">
              <h2
                id="motivation"
                className="poster text-[clamp(3rem,6vw,5.5rem)] text-[var(--accent)]"
              >
                Motivation
              </h2>
              <GatedList
                className="prose-archive mt-4 space-y-3"
                noun="motive"
                empty={<p className="text-dust">Not yet on record at your reading progress.</p>}
                items={c.motivation.map((m, i) => ({
                  key: `motive:${c.id}:${i}`,
                  chapter: m.chapter,
                  node: (
                    <p>
                      {m.text} <ChapterTag from={m.chapter} />
                    </p>
                  ),
                }))}
              />
            </section>

            <section aria-labelledby="abilities">
              <h2
                id="abilities"
                className="poster text-[clamp(3rem,6vw,5.5rem)] text-[var(--accent)]"
              >
                Abilities and Stand
              </h2>
              {abilities.length === 0 && <p className="mt-4 text-dust">No abilities on record.</p>}
              <GatedList
                as="div"
                className="mt-4 space-y-8"
                noun="ability"
                items={abilities.map((a) => ({
                  key: `ability:${a.id}`,
                  chapter: a.chapter,
                  node: (
                    <div
                      className="panel panel-cut p-6"
                      style={{ boxShadow: `10px 10px 0 ${accent}` }}
                    >
                      <p className="label">
                        {a.kind === 'stand'
                          ? 'Stand'
                          : a.kind === 'technique'
                            ? 'Technique'
                            : 'Phenomenon'}
                      </p>
                      <h3 className="mt-1 text-3xl">
                        {a.namedChapter ? (
                          <Sealed
                            chapter={a.namedChapter}
                            revealKey={`ability-name:${a.id}`}
                            inline
                          >
                            {a.name}
                          </Sealed>
                        ) : (
                          a.name
                        )}{' '}
                        <ChapterTag from={a.chapter} />
                      </h3>
                      <GatedList
                        as="div"
                        className="prose-archive mt-2 space-y-2 !text-base"
                        noun="detail"
                        items={a.description.map((d, i) => ({
                          key: `ability-text:${a.id}:${i}`,
                          chapter: d.chapter,
                          node: <p>{d.text}</p>,
                        }))}
                      />
                      {a.stages.length > 0 && (
                        <GatedList
                          as="ol"
                          className="mt-4 grid gap-3 sm:grid-cols-2 [&>li]:border [&>li]:border-coal/25 [&>li]:p-3"
                          noun="form"
                          items={a.stages.map((s) => ({
                            key: `ability-stage:${a.id}:${s.name}`,
                            chapter: s.chapter,
                            node: (
                              <>
                                <p className="font-display text-xl">
                                  {s.name} <ChapterTag from={s.chapter} />
                                </p>
                                <p className="mt-1 text-sm leading-relaxed">{s.text}</p>
                              </>
                            ),
                          }))}
                        />
                      )}
                      {a.relatedExperimentIds.length > 0 && (
                        <p className="mt-4 text-sm">
                          <span className="label">The real mathematics </span>
                          {resolve(a.relatedExperimentIds, getExperiment).map((x, i, arr) => (
                            <span key={x.id}>
                              <Link to={`/spin/${x.slug}`} className="link-archive">
                                Experiment {x.number}: {x.title}
                              </Link>
                              {i < arr.length - 1 ? ', ' : ''}
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                  ),
                }))}
              />
            </section>
          </div>

          <aside className="space-y-12 lg:col-span-4 lg:col-start-9">
            <section aria-labelledby="stages">
              <h2 id="stages" className="label">
                Race stages on record
              </h2>
              <GatedList
                className="mt-2 divide-y divide-coal/15"
                noun="stage record"
                empty={<p className="py-2 text-dust">None.</p>}
                items={stages.map(({ stage, chapter }) => ({
                  key: `stage-link:${c.id}:${stage.id}`,
                  chapter,
                  node: (
                    <Link
                      to={`/race/${stage.slug}`}
                      className="flex items-baseline gap-3 py-2 hover:text-blood"
                    >
                      <span className="font-display text-2xl text-blood">{pad2(stage.number)}</span>
                      <span>
                        {stage.from} to {stage.to}
                      </span>
                    </Link>
                  ),
                }))}
              />
            </section>

            <section aria-labelledby="events">
              <h2 id="events" className="label">
                Events
              </h2>
              <GatedList
                className="mt-2 space-y-2 text-sm"
                noun="event"
                items={evs.map((e) => ({
                  key: `event:${e.id}`,
                  chapter: e.chapter,
                  node: (
                    <>
                      <Link
                        to={`/race/${getStage(e.stageId)?.slug ?? ''}`}
                        className="link-archive"
                      >
                        {e.title}
                      </Link>{' '}
                      <ChapterTag from={e.chapter} to={e.endChapter} />
                    </>
                  ),
                }))}
              />
            </section>

            {places.length > 0 && (
              <section aria-labelledby="places">
                <h2 id="places" className="label">
                  Places
                </h2>
                <GatedList
                  className="mt-2 space-y-1 text-sm"
                  noun="place"
                  items={places.map(({ location, chapter }) => ({
                    key: `place-link:${c.id}:${location.id}`,
                    chapter,
                    node: (
                      <Link to={`/race?place=${location.id}`} className="link-archive">
                        {location.name}
                      </Link>
                    ),
                  }))}
                />
              </section>
            )}

            <section aria-labelledby="rels">
              <h2 id="rels" className="label">
                Relationships
              </h2>
              <GatedList
                className="mt-2 space-y-3"
                noun="relationship"
                items={rels.map((r) => {
                  const other = getCharacter(r.source === c.id ? r.target : r.source)!
                  return {
                    key: `rel:${r.id}`,
                    chapter: Math.max(r.chapter, other.firstChapter),
                    node: (
                      <>
                        <p className="text-sm">
                          <span className="label">{RELATIONSHIP_STYLE[r.type].label} </span>
                          <Link
                            to={`/dossiers/${other.slug}`}
                            className="link-archive font-semibold"
                          >
                            {other.name}
                          </Link>
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-ink">{r.description}</p>
                      </>
                    ),
                  }
                })}
              />
              <Link
                to="/dossiers#network-title"
                className="link-archive mt-2 inline-block py-3 text-sm"
              >
                See the relationship network
              </Link>
            </section>

            <SourceList ids={allSources} />
          </aside>
        </div>
      </div>
    </article>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-r-[3px] border-b-[3px] border-ink px-4 py-4 last:border-r-0">
      <dt className="label !text-current">{label}</dt>
      <dd className="poster mt-1 text-2xl leading-tight">{children}</dd>
    </div>
  )
}
