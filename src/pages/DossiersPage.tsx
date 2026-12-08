import { useMemo, useState } from 'react'
import { characters } from '../data'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import { ProgressPrompt } from '../features/spoilers/ProgressPrompt'
import { DossierHero } from '../features/dossiers/DossierHero'
import { RelationshipNetwork } from '../features/dossiers/RelationshipNetwork'
import { themeFor } from '../features/dossiers/themes'
import { SpeedLines } from '../components/graphics/Graphics'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import type { CharacterGroup } from '../types'

type Filter = 'all' | CharacterGroup

export default function DossiersPage() {
  useDocumentTitle('The Dossiers')
  const { canSee, reveal } = useSpoilers()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<Filter>('all')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return characters.filter((c) => {
      const open = canSee(c.firstChapter, `dossier:${c.id}`)
      if (group !== 'all' && (!open || c.group !== group)) return false
      if (!q) return true
      // Sealed dossiers only match on their archive number, so search can't leak names.
      return open
        ? [c.name, c.roleLabel, c.origin, c.archiveNo].some((s) => s.toLowerCase().includes(q))
        : c.archiveNo.toLowerCase().includes(q)
    })
  }, [query, group, canSee])

  return (
    <div>
      <header className="relative isolate overflow-hidden bg-ivory">
        <SpeedLines
          className="absolute inset-0 -z-10 h-full w-full text-crimson/10"
          cx={85}
          cy={110}
          count={70}
        />
        <div className="mx-auto max-w-[1800px] px-4 pt-10 pb-8 sm:px-8">
          <p className="font-mono text-xs">Section 02 — Five files, five chapters</p>
          <h1
            aria-label="The Dossiers"
            className="poster mt-2 text-[clamp(5rem,17vw,19rem)] leading-[0.78]"
          >
            The
            <br />
            <span className="editorial text-crimson normal-case">Dossiers</span>
          </h1>
          <div className="mt-8 grid gap-6 border-t-[3px] border-ink pt-6 lg:grid-cols-[1fr_auto]">
            <label className="flex flex-col">
              <span className="label">Search the files</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, origin or archive number"
                className="poster mt-1 border-b-[3px] border-ink bg-transparent py-1 text-4xl outline-none placeholder:text-dust/50 focus:border-crimson"
              />
            </label>
            <fieldset className="self-end">
              <legend className="label">Show</legend>
              <div className="mt-1 flex gap-2">
                {(
                  [
                    ['all', 'Everyone'],
                    ['rider', 'Riders'],
                    ['non-rider', 'Not riding'],
                  ] as const
                ).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    className="chip"
                    aria-pressed={group === v}
                    onClick={() => setGroup(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="mt-6">
            <ProgressPrompt />
          </div>
        </div>

        {/* Index strip: one coloured tab per file */}
        <ol className="flex border-y-[3px] border-ink" aria-label="Index of files">
          {characters.map((c) => {
            const open = canSee(c.firstChapter, `dossier:${c.id}`)
            const t = themeFor(c.id)
            return (
              <li key={c.id} className="min-w-0 flex-1 border-r-[3px] border-ink last:border-r-0">
                <a
                  href={open ? `#file-${c.id}` : undefined}
                  className="block truncate px-3 py-3 font-mono text-xs"
                  style={open ? { background: t.bg, color: t.fg } : undefined}
                >
                  {c.archiveNo}
                  <span className="poster ml-2 hidden text-lg md:inline">
                    {open ? c.name : 'Sealed'}
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      </header>

      <ol aria-label="Character files">
        {list.map((c) => {
          const open = canSee(c.firstChapter, `dossier:${c.id}`)
          return (
            <li key={c.id} id={`file-${c.id}`} className="border-b-[3px] border-ink">
              {open ? (
                <DossierHero character={c} size="compact" index={characters.indexOf(c)} />
              ) : (
                <div className="sealed flex min-h-[40vh] flex-col items-center justify-center gap-4 !border-l-0 px-4 py-16 text-center">
                  <p className="font-mono text-xs">File {c.archiveNo}</p>
                  <p className="poster text-[clamp(4rem,10vw,9rem)] text-crimson">Sealed</p>
                  <p>
                    Dossier sealed until <span className="catalog">chapter {c.firstChapter}</span>.
                  </p>
                  <button type="button" className="btn" onClick={() => reveal(`dossier:${c.id}`)}>
                    Reveal this file
                  </button>
                </div>
              )}
            </li>
          )
        })}
        {list.length === 0 && (
          <li className="px-4 py-16 text-lg sm:px-8">
            No file matches &ldquo;{query}&rdquo;. Try a name or an archive number such as D-002.
          </li>
        )}
      </ol>

      <section className="on-coal bg-ink text-ivory">
        <div className="mx-auto max-w-[1800px] px-4 py-20 sm:px-8">
          <RelationshipNetwork />
        </div>
      </section>
    </div>
  )
}
