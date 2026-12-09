import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  characters,
  getCharacter,
  relationships,
  RELATIONSHIP_STYLE,
  RELATIONSHIP_TYPES,
} from '../../data'
import { useSpoilers } from '../spoilers/useSpoilers'
import { ChapterTag, SourceList } from '../../components/ui/SourceList'
import type { RelationshipType } from '../../types'
import { ErrorBoundary } from '../../components/ui/ErrorBoundary'

const RelationshipGraph = lazy(() => import('./RelationshipGraph'))

export function RelationshipNetwork() {
  const { canSee, settings } = useSpoilers()
  const [types, setTypes] = useState<Set<RelationshipType>>(() => new Set(RELATIONSHIP_TYPES))
  const [nodeId, setNodeId] = useState<string | null>(null)
  const [edgeId, setEdgeId] = useState<string | null>(null)
  const [resetToken, setResetToken] = useState(0)

  const nodes = useMemo(
    () => characters.filter((c) => canSee(c.firstChapter, `dossier:${c.id}`)),
    [canSee],
  )
  const nodeIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes])
  const known = useMemo(
    () =>
      relationships.filter(
        (r) => nodeIds.has(r.source) && nodeIds.has(r.target) && canSee(r.chapter, `rel:${r.id}`),
      ),
    [nodeIds, canSee],
  )
  const edges = useMemo(() => known.filter((r) => types.has(r.type)), [known, types])
  const sealedCount = relationships.length - known.length

  const counts = useMemo(() => {
    const m = new Map<RelationshipType, number>()
    for (const r of known) m.set(r.type, (m.get(r.type) ?? 0) + 1)
    return m
  }, [known])

  const selectedEdge = edgeId ? edges.find((e) => e.id === edgeId) : undefined
  const selectedNode = nodeId ? nodes.find((n) => n.id === nodeId) : undefined

  const toggle = (t: RelationshipType) =>
    setTypes((s) => {
      const n = new Set(s)
      if (n.has(t)) n.delete(t)
      else n.add(t)
      return n
    })

  const listed = selectedNode
    ? edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
    : edges

  return (
    <section aria-labelledby="network-title" className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      {/* min-w-0: the graph's canvas must not widen the grid column past the screen. */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="network-title" className="poster text-[clamp(3.5rem,8vw,8rem)] text-lime">
              Relationship network
            </h2>
            <p className="mt-2 max-w-[56ch] text-[0.95rem] text-ink">
              Only connections the sources confirm, and only up to your reading progress.
              {sealedCount > 0 &&
                ` ${sealedCount} connection${sealedCount === 1 ? ' is' : 's are'} sealed.`}
            </p>
          </div>
          <button
            type="button"
            className="btn !min-h-9 !py-1 !text-sm pointer-coarse:!min-h-11"
            onClick={() => {
              setNodeId(null)
              setEdgeId(null)
              setTypes(new Set(RELATIONSHIP_TYPES))
              setResetToken((t) => t + 1)
            }}
          >
            Reset view
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="label">Show connection types</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {RELATIONSHIP_TYPES.map((t) => {
              const n = counts.get(t) ?? 0
              return (
                <button
                  key={t}
                  type="button"
                  className="chip"
                  aria-pressed={types.has(t)}
                  onClick={() => toggle(t)}
                  disabled={n === 0}
                  title={
                    n === 0 ? 'No confirmed connection of this type is on record yet' : undefined
                  }
                >
                  <svg width="18" height="6" aria-hidden="true">
                    <path
                      d="M0 3h18"
                      stroke={RELATIONSHIP_STYLE[t].color}
                      strokeWidth="2.5"
                      strokeDasharray={RELATIONSHIP_STYLE[t].dash ? '4 3' : undefined}
                    />
                  </svg>
                  {RELATIONSHIP_STYLE[t].label}
                  <span className="catalog text-dust">{n}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="relative mt-5 h-[360px] border-[3px] border-ivory bg-[#1c1a22] shadow-[10px_10px_0_#7829e8] sm:h-[560px]">
          {nodes.length === 0 ? (
            <p className="absolute inset-0 grid place-items-center px-6 text-center text-dust">
              {settings.enabled
                ? 'Every dossier is still sealed at your reading progress.'
                : 'No dossiers on record.'}
            </p>
          ) : (
            <ErrorBoundary
              fallback={
                <p className="absolute inset-0 grid place-items-center px-6 text-center text-ink">
                  The network drawing could not start in this browser. Every connection is listed
                  alongside.
                </p>
              }
            >
              <Suspense fallback={<p className="catalog p-4 text-dust">Drawing the network…</p>}>
                <RelationshipGraph
                  nodes={nodes}
                  edges={edges}
                  selectedNodeId={nodeId}
                  selectedEdgeId={edgeId}
                  onSelectNode={(id) => {
                    setNodeId(id)
                    setEdgeId(null)
                  }}
                  onSelectEdge={(id) => {
                    setEdgeId(id)
                    setNodeId(null)
                  }}
                  resetToken={resetToken}
                />
              </Suspense>
            </ErrorBoundary>
          )}
          <p className="catalog pointer-events-none absolute bottom-2 left-3 text-dust">
            <span className="pointer-coarse:hidden">
              drag to pan, Ctrl + scroll to zoom, select a name or line
            </span>
            <span className="hidden pointer-coarse:inline">tap a name or a line</span>
          </p>
        </div>
      </div>

      <aside aria-live="polite" className="lg:pt-24">
        {selectedEdge ? (
          <div className="panel-in border-t-2 border-blood pt-4">
            <p className="label">{RELATIONSHIP_STYLE[selectedEdge.type].label}</p>
            <h3 className="mt-1 text-3xl leading-tight">{selectedEdge.label}</h3>
            <p className="mt-1 text-sm">
              {getCharacter(selectedEdge.source)?.name} and{' '}
              {getCharacter(selectedEdge.target)?.name} <ChapterTag from={selectedEdge.chapter} />
            </p>
            <p className="mt-3 leading-relaxed">{selectedEdge.description}</p>
            <SourceList ids={selectedEdge.sourceIds} className="mt-4" />
          </div>
        ) : selectedNode ? (
          <div className="panel-in border-t-2 border-blood pt-4">
            <p className="catalog text-dust-light">{selectedNode.archiveNo}</p>
            <h3 className="mt-1 text-3xl leading-tight">{selectedNode.name}</h3>
            <p className="mt-1 text-sm italic">{selectedNode.roleLabel}</p>
            <Link to={`/dossiers/${selectedNode.slug}`} className="btn btn-primary mt-4">
              Open dossier
            </Link>
          </div>
        ) : (
          <p className="border-t pt-4 rule text-sm text-dust-light">
            Select a name to highlight its connections, or a line to read what links two people.
          </p>
        )}

        {/* The same people without the drawing: plain links, easy to reach on any screen. */}
        {nodes.length > 0 && (
          <>
            <h3 className="label mt-8">Dossiers in the network</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {nodes.map((n) => (
                <li key={n.id}>
                  <Link
                    to={`/dossiers/${n.slug}`}
                    className="chip min-h-11 hover:border-lime hover:text-lime"
                  >
                    <span className="catalog">{n.archiveNo}</span> {n.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3 className="label mt-8">
          {selectedNode ? `Connections of ${selectedNode.name}` : 'All shown connections'}
        </h3>
        <ul className="mt-2 divide-y divide-coal/10 text-sm">
          {listed.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={`min-h-11 w-full py-2 text-left hover:text-blood ${edgeId === r.id ? 'text-blood' : ''}`}
                onClick={() => {
                  setEdgeId(r.id)
                  setNodeId(null)
                }}
              >
                {getCharacter(r.source)?.name} — {getCharacter(r.target)?.name}
                <span className="block text-xs text-dust-light">
                  {RELATIONSHIP_STYLE[r.type].label}: {r.label}
                </span>
              </button>
            </li>
          ))}
          {listed.length === 0 && (
            <li className="py-2 text-dust-light">None at your reading progress.</li>
          )}
        </ul>
      </aside>
    </section>
  )
}
