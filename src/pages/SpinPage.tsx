import { Link } from 'react-router'
import { experiments, getAbility } from '../data'
import { Sealed } from '../features/spoilers/Sealed'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PHI } from '../utils/golden'
import { MoireRings, Stamp } from '../components/graphics/OpArt'

function MiniFigure({ id, stroke }: { id: string; stroke: string }) {
  if (id === 'golden-ratio') {
    return (
      <svg viewBox="0 0 162 100" className="w-full" aria-hidden="true">
        <rect x="1" y="1" width="160" height="98" fill="none" stroke={stroke} strokeWidth="2" />
        <path
          d="M100 1v98M100 62h61M138 62v37M100 76h38"
          stroke={stroke}
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M1 99A99 99 0 0 1 100 1A61 61 0 0 1 161 62A38 38 0 0 1 123 99"
          fill="none"
          stroke={stroke}
          strokeWidth="4"
        />
      </svg>
    )
  }
  if (id === 'rotational-dynamics') {
    return (
      <svg viewBox="0 0 162 100" className="w-full" aria-hidden="true">
        <circle cx="81" cy="50" r="44" fill={stroke} />
        <ellipse cx="81" cy="50" rx="44" ry="13" fill="none" stroke="#121116" strokeWidth="2" />
        <ellipse cx="81" cy="50" rx="15" ry="44" fill="none" stroke="#121116" strokeWidth="2" />
        <path d="M81 0v100" stroke="#121116" strokeWidth="2" strokeDasharray="4 3" />
      </svg>
    )
  }
  const pts = Array.from({ length: 200 }, (_, i) => {
    const t = (i / 199) * 6 * Math.PI
    const r = 2.3 * t
    return `${81 + r * Math.cos(t)},${50 - r * Math.sin(t)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 162 100" className="w-full" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="3" />
    </svg>
  )
}

const BANDS = [
  { bg: 'bg-lime', fg: 'text-ink', stroke: '#121116' },
  { bg: 'bg-crimson', fg: 'text-ivory', stroke: '#f2ece0' },
  { bg: 'bg-cobalt', fg: 'text-ivory', stroke: '#d5f542' },
]

export default function SpinPage() {
  useDocumentTitle('The Spin')
  const spin = getAbility('spin')!
  return (
    <div className="on-coal bg-ink text-ivory">
      {/* Op-art cover */}
      <header className="relative isolate overflow-hidden bg-purple">
        <MoireRings className="absolute top-1/2 left-[62%] -z-10 aspect-square w-[130vw] -translate-x-1/2 -translate-y-1/2 opacity-70 lg:w-[80vw]" />
        <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-[1800px] content-between gap-10 px-4 pt-8 pb-10 sm:px-8">
          <p className="font-mono text-xs">Section 03 — A laboratory of rotation</p>
          <h1 aria-label="The Spin" className="poster text-[clamp(6rem,24vw,26rem)] leading-[0.76]">
            <span className="block text-lime [text-shadow:8px_8px_0_#121116]">The</span>
            <span className="outline-text block [--stroke:#f2ece0] [-webkit-text-stroke-width:4px]">
              Spin
            </span>
          </h1>
          <div className="grid items-end gap-8 lg:grid-cols-2">
            <p className="editorial max-w-[30ch] text-[clamp(1.5rem,2.4vw,2.4rem)] leading-tight">
              In the story, rotation is an inherited art. Here it is what it can honestly be:
              geometry and mechanics you can handle.
            </p>
            <p className="justify-self-end text-right">
              <span className="poster block text-[clamp(5rem,10vw,10rem)] leading-none text-lime normal-case">
                φ
              </span>
              <span className="font-mono text-lg">= {PHI.toFixed(12)}…</span>
            </p>
          </div>
        </div>
      </header>

      {/* Fiction */}
      <section className="bg-ivory text-ink" aria-labelledby="fiction">
        <div className="mx-auto grid max-w-[1800px] gap-10 px-4 py-20 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Stamp tone="fiction">Fiction</Stamp>
            <h2 id="fiction" className="poster mt-6 text-[clamp(3rem,6vw,6rem)]">
              What the manga claims
            </h2>
            <p className="mt-3 text-sm">Story material — not a physical claim.</p>
          </div>
          <div className="panel panel-cut prose-archive space-y-3 !border-ink !bg-paper-light p-8 !text-ink !shadow-[10px_10px_0_#c92c48] lg:col-span-8">
            {spin.description.map((d, i) => (
              <Sealed
                key={i}
                chapter={d.chapter}
                revealKey={`ability-text:spin:${i}`}
                what="A later detail"
              >
                <p>{d.text}</p>
              </Sealed>
            ))}
            {spin.stages.map((s) => (
              <Sealed
                key={s.name}
                chapter={s.chapter}
                revealKey={`ability-stage:spin:${s.name}`}
                what="A later form"
              >
                <p>
                  <span className="poster text-2xl text-crimson">{s.name}.</span> {s.text}
                </p>
              </Sealed>
            ))}
            <p className="text-sm">
              <Link to="/dossiers/gyro-zeppeli" className="link-archive">
                Read Gyro Zeppeli&rsquo;s dossier
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Experiments */}
      <section aria-labelledby="experiments">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-end justify-between gap-6 px-4 pt-20 pb-10 sm:px-8">
          <h2 id="experiments" className="poster text-[clamp(3.5rem,8vw,8rem)]">
            Experiments
          </h2>
          <Stamp tone="fact">Real mathematics</Stamp>
        </div>
        <ol>
          {experiments.map((x, i) => {
            const b = BANDS[i % BANDS.length]!
            return (
              <li key={x.id} className={`${b.bg} ${b.fg} border-t-[3px] border-ink`}>
                <Link
                  to={`/spin/${x.slug}`}
                  className="group mx-auto grid max-w-[1800px] items-center gap-6 px-4 py-10 sm:px-8 md:grid-cols-[auto_1fr_minmax(0,18rem)]"
                >
                  <span className="poster text-[clamp(6rem,12vw,12rem)] leading-[0.8]">
                    {x.number}
                  </span>
                  <span>
                    <span className="poster block text-[clamp(2.6rem,5vw,5rem)] leading-[0.9] transition-transform duration-300 group-hover:translate-x-4">
                      {x.title}
                    </span>
                    <span className="editorial mt-2 block text-xl">{x.subtitle}</span>
                  </span>
                  <span className="transition-transform duration-500 group-hover:rotate-[-6deg] group-hover:scale-105">
                    <MiniFigure id={x.id} stroke={b.stroke} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
