import { Link, useParams } from 'react-router'
import { experiments, getAbility, getCharacter, getExperimentBySlug, resolve } from '../data'
import { Sealed } from '../features/spoilers/Sealed'
import { SourceList } from '../components/ui/SourceList'
import { GoldenRatioExperiment } from '../features/spin/GoldenRatioExperiment'
import { RotationExperiment } from '../features/spin/RotationExperiment'
import { SpiralExperiment } from '../features/spin/SpiralExperiment'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import NotFoundPage from './NotFoundPage'
import { MoireRings, Stamp } from '../components/graphics/OpArt'

const COMPONENTS: Record<string, () => React.JSX.Element> = {
  'golden-ratio': GoldenRatioExperiment,
  'rotational-dynamics': RotationExperiment,
  'spiral-geometry': SpiralExperiment,
}

export default function ExperimentPage() {
  const { experimentId = '' } = useParams()
  const x = getExperimentBySlug(experimentId)
  const { canSee } = useSpoilers()
  useDocumentTitle(x ? `Experiment ${x.number}: ${x.title}` : 'Experiment not found')
  if (!x) return <NotFoundPage what="experiment" />

  const Body = COMPONENTS[x.id]!
  const i = experiments.findIndex((e) => e.id === x.id)
  const prev = experiments[i - 1]
  const next = experiments[i + 1]
  const people = resolve(x.relatedCharacterIds, getCharacter).filter((c) =>
    canSee(c.firstChapter, `dossier:${c.id}`),
  )
  const abilities = resolve(x.relatedAbilityIds, getAbility)

  return (
    <div className="on-coal bg-blueprint text-ivory">
      <div className="relative isolate overflow-hidden border-b-[3px] border-ink bg-purple">
        <MoireRings className="absolute top-1/2 right-[-20%] -z-10 aspect-square w-[70vw] -translate-y-1/2 opacity-50" />
        <div className="mx-auto max-w-[1800px] px-4 pt-8 pb-12 sm:px-8">
          <nav aria-label="Breadcrumb" className="catalog text-ivory">
            <Link to="/spin" className="link-archive inline-block py-3">
              The Spin
            </Link>{' '}
            / Experiment {x.number}
          </nav>
          <header className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="poster outline-text text-[7rem] leading-[0.8] [--stroke:#d5f542] [-webkit-text-stroke-width:3px]">
                No.{x.number}
              </p>
              <h1 className="poster mt-2 text-[clamp(4rem,9vw,9.5rem)] leading-[0.8] text-lime [text-shadow:6px_6px_0_#121116]">
                {x.title}
              </h1>
              <p className="editorial mt-4 text-2xl">{x.subtitle}</p>
            </div>
            <p className="self-end border-[3px] border-ink bg-ivory p-5 text-[1rem] leading-relaxed text-ink shadow-[8px_8px_0_#121116] lg:col-span-4">
              {x.summary}
            </p>
          </header>
        </div>
      </div>
      <div className="mx-auto max-w-[1800px] px-4 pb-24 sm:px-8">
        <div className="mt-12">
          <Body />
        </div>

        <section
          className="mt-16 grid gap-8 border-t border-paper/15 pt-10 lg:grid-cols-12"
          aria-labelledby="canon"
        >
          <div className="lg:col-span-4">
            <Stamp tone="fiction">Fiction</Stamp> <Stamp tone="fact">Fact</Stamp>
            <h2 id="canon" className="poster mt-5 text-5xl">
              Fiction and fact
            </h2>
          </div>
          <div className="space-y-4 lg:col-span-8">
            {x.canonNote ? (
              <Sealed
                chapter={x.canonNote.chapter}
                revealKey={`canon-note:${x.id}`}
                what="The story note"
              >
                <p className="prose-archive">{x.canonNote.text}</p>
              </Sealed>
            ) : (
              <p className="prose-archive">
                This experiment is pure geometry: it makes no claim about the story.
              </p>
            )}
            {(people.length > 0 || abilities.length > 0) && (
              <p className="text-sm">
                <span className="label">Related records </span>
                {people.map((c) => (
                  <Link key={c.id} to={`/dossiers/${c.slug}`} className="link-archive mr-3">
                    {c.name}
                  </Link>
                ))}
              </p>
            )}
            <SourceList ids={x.sourceIds} className="!text-dust-light" />
          </div>
        </section>

        <nav
          className="mt-16 flex flex-wrap justify-between gap-4 border-t border-paper/15 pt-6"
          aria-label="Experiments"
        >
          {prev ? (
            <Link to={`/spin/${prev.slug}`} className="link-archive inline-block py-3">
              Previous: {prev.number} {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link to={`/spin/${next.slug}`} className="link-archive inline-block py-3">
              Next: {next.number} {next.title}
            </Link>
          )}
        </nav>
      </div>
    </div>
  )
}
