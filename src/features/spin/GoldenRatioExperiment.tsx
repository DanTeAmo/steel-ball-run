import { useMemo, useRef, useState } from 'react'
import {
  PHI,
  arcPoint,
  fibonacci,
  fibonacciConstruction,
  fibonacciRatios,
  goldenConstruction,
  maxArcDeviation,
  trueGoldenSpiral,
  type GoldenConstruction,
  type Pt,
} from '../../utils/golden'
import { ControlGroup, Reading, Segmented, Slider, Toggle } from '../../components/ui/Controls'
import { useInView, useProgress } from '../../hooks/motion'

type Mode = 'golden' | 'fibonacci'

const H = 600 // drawing height in SVG units
const PAD = 40

const DEFAULTS = {
  mode: 'golden' as Mode,
  iterations: 8,
  zoom: 1,
  grid: true,
  numbers: true,
  arcs: true,
  trueSpiral: true,
}

const poly = (pts: Pt[]) =>
  pts.map((p) => `${(p.x * H).toFixed(2)},${(p.y * H).toFixed(2)}`).join(' ')

export function GoldenRatioExperiment() {
  const [s, setS] = useState(DEFAULTS)
  const set = <K extends keyof typeof DEFAULTS>(k: K, v: (typeof DEFAULTS)[K]) =>
    setS((o) => ({ ...o, [k]: v }))
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box)
  const prog = useProgress(s.iterations, 1.6, inView)

  const c: GoldenConstruction & { sides?: number[] } = useMemo(
    () =>
      s.mode === 'golden' ? goldenConstruction(s.iterations) : fibonacciConstruction(s.iterations),
    [s.mode, s.iterations],
  )
  // The true spiral always comes from the exact golden rectangle, so the Fibonacci tiling
  // can be compared against it.
  const golden = useMemo(() => goldenConstruction(s.iterations), [s.iterations])
  const t = prog.value
  const spiral = useMemo(
    () => trueGoldenSpiral(golden, Math.min(t, s.iterations) + 0.0001, 600),
    [golden, t, s.iterations],
  )
  const deviation = useMemo(() => maxArcDeviation(golden), [golden])
  const ratios = fibonacciRatios(Math.max(2, s.iterations))
  const fib = fibonacci(s.iterations + 1)

  const W = c.width * H
  // The figure is a golden rectangle, but a short Fibonacci tiling (2 × 1 at n = 2) is wider.
  const FW = Math.max(PHI, c.width) * H
  // Zoom about the pole of the golden construction.
  const px = golden.pole.x * H
  const py = golden.pole.y * H
  const transform = `translate(${px} ${py}) scale(${s.zoom}) translate(${-px} ${-py})`

  const reset = () => {
    setS(DEFAULTS)
    prog.reset()
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
      <div>
        <div
          ref={box}
          className="relative border-[3px] border-ivory bg-ink shadow-[12px_12px_0_#7829e8]"
        >
          <svg
            viewBox={`${-PAD} ${-PAD} ${FW + PAD * 2} ${H + PAD * 2}`}
            className="mx-auto block max-h-[68vh] w-full"
            role="img"
            aria-label={`Golden rectangle divided into ${s.iterations} squares, with the quarter-arc approximation and the true golden spiral`}
          >
            <defs>
              <clipPath id="gr-clip">
                <rect x={-PAD} y={-PAD} width={FW + PAD * 2} height={H + PAD * 2} />
              </clipPath>
            </defs>
            {s.grid && <Grid w={FW} h={H} />}
            <g
              transform={transform}
              clipPath="url(#gr-clip)"
              style={{ transition: 'transform .35s var(--ease-archive)' }}
            >
              <rect
                x={0}
                y={0}
                width={W}
                height={H}
                fill="none"
                stroke="#d5f542"
                strokeWidth={1.5 / s.zoom}
              />
              {c.squares.map((sq, i) => {
                const vis = Math.max(0, Math.min(1, t - i))
                if (vis <= 0) return null
                const side = s.mode === 'fibonacci' ? c.sides?.[i] : null
                return (
                  <g key={i} opacity={Math.min(1, vis * 2)}>
                    <rect
                      x={sq.x * H}
                      y={sq.y * H}
                      width={sq.size * H}
                      height={sq.size * H}
                      fill={i % 2 ? 'rgba(120,41,232,0.18)' : 'rgba(120,41,232,0.32)'}
                      stroke="#d5f542"
                      strokeWidth={1 / s.zoom}
                      strokeOpacity={0.75}
                    />
                    {s.numbers && sq.size * H * s.zoom > 34 && (
                      <text
                        x={(sq.x + sq.size / 2) * H}
                        y={(sq.y + sq.size / 2) * H}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#f2ece0"
                        opacity={0.75}
                        fontFamily="IBM Plex Mono, monospace"
                        fontSize={Math.min(28, sq.size * H * 0.16) / s.zoom}
                      >
                        {side !== null && side !== undefined
                          ? side
                          : i === 0
                            ? '1'
                            : i === 1
                              ? '1/φ'
                              : `1/φ${superscript(i)}`}
                      </text>
                    )}
                    {s.arcs && (
                      <polyline
                        points={poly(
                          Array.from({ length: 33 }, (_, k) => arcPoint(sq.arc, (k / 32) * vis)),
                        )}
                        fill="none"
                        stroke="#f2ece0"
                        strokeWidth={2.2 / s.zoom}
                      />
                    )}
                  </g>
                )
              })}
              {s.trueSpiral && (
                <polyline
                  points={poly(spiral)}
                  fill="none"
                  stroke="#ff4d6d"
                  strokeWidth={2 / s.zoom}
                  strokeDasharray={`${6 / s.zoom} ${4 / s.zoom}`}
                />
              )}
              <circle cx={px} cy={py} r={4 / s.zoom} fill="#ff4d6d" />
            </g>
          </svg>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t-[3px] border-ivory px-4 py-3 text-sm text-paper">
            <span className="flex items-center gap-2">
              <svg width="26" height="6" aria-hidden="true">
                <path d="M0 3h26" stroke="#f2ece0" strokeWidth="2.2" />
              </svg>
              Quarter-arc approximation
            </span>
            <span className="flex items-center gap-2">
              <svg width="26" height="6" aria-hidden="true">
                <path d="M0 3h26" stroke="#ff4d6d" strokeWidth="2" strokeDasharray="6 4" />
              </svg>
              True golden spiral
            </span>
            <span className="flex items-center gap-2">
              <svg width="10" height="10" aria-hidden="true">
                <circle cx="5" cy="5" r="4" fill="#ff4d6d" />
              </svg>
              Pole
            </span>
          </div>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <section>
            <h3 className="poster text-3xl text-lime">Formulas</h3>
            <dl className="mt-3 space-y-2 font-mono text-sm text-paper/90">
              <Formula f="φ = (1 + √5) / 2 ≈ 1.6180339887" note="the golden ratio" />
              <Formula
                f="φ² = φ + 1,   1/φ = φ − 1"
                note="why a square cut leaves a golden rectangle"
              />
              <Formula f="F(n) = F(n−1) + F(n−2),  F(1) = F(2) = 1" note="Fibonacci sequence" />
              <Formula f="F(n+1) / F(n) → φ as n → ∞" note="ratios of successive terms" />
              <Formula f="r(θ) = a · φ^(2θ/π)" note="golden spiral: ×φ every quarter turn" />
            </dl>
          </section>
          <section className="text-[0.95rem] leading-relaxed text-paper/85">
            <h3 className="poster text-3xl text-lime">Two spirals, not one</h3>
            <p className="mt-3">
              The quarter-arc curve is made of circular arcs, so its curvature is constant inside
              each square and jumps at every corner. The golden spiral is a logarithmic spiral whose
              curvature changes continuously.
            </p>
            <p className="mt-3">
              The two meet exactly at each square&rsquo;s corner but separate in between: here by at
              most{' '}
              <span className="font-mono text-gold">{((deviation / 1) * 100).toFixed(2)}%</span> of
              the rectangle&rsquo;s height. The arcs are an approximation, not the spiral itself.
            </p>
          </section>
        </div>
      </div>

      <aside className="space-y-6 text-paper" aria-label="Experiment controls">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={prog.playing ? prog.pause : prog.play}
          >
            {prog.playing ? 'Pause' : prog.complete ? 'Animate construction' : 'Resume'}
          </button>
          <button type="button" className="btn" onClick={reset}>
            Reset
          </button>
        </div>

        <ControlGroup title="Construction">
          <Segmented
            label="Tiling"
            value={s.mode}
            onChange={(v) => set('mode', v)}
            options={[
              { value: 'golden', label: 'Golden (φ)' },
              { value: 'fibonacci', label: 'Fibonacci' },
            ]}
          />
          <Slider
            label="Iterations"
            value={s.iterations}
            min={1}
            max={12}
            step={1}
            onChange={(v) => set('iterations', v)}
          />
          <Slider
            label="Zoom toward the pole"
            value={s.zoom}
            min={1}
            max={40}
            step={0.5}
            onChange={(v) => set('zoom', v)}
            format={(v) => `×${v.toFixed(1)}`}
          />
        </ControlGroup>

        <ControlGroup title="Display">
          <Toggle label="Coordinate grid" checked={s.grid} onChange={(v) => set('grid', v)} />
          <Toggle label="Square sizes" checked={s.numbers} onChange={(v) => set('numbers', v)} />
          <Toggle
            label="Quarter-arc approximation"
            checked={s.arcs}
            onChange={(v) => set('arcs', v)}
          />
          <Toggle
            label="True golden spiral"
            checked={s.trueSpiral}
            onChange={(v) => set('trueSpiral', v)}
          />
        </ControlGroup>

        <ControlGroup title="Readings">
          <dl>
            <Reading label="φ" value={PHI.toFixed(10)} />
            <Reading label="Rectangle ratio" value={`${c.width.toFixed(6)} : 1`} />
            <Reading label="Fibonacci terms" value={fib.slice(0, s.iterations + 1).join(', ')} />
          </dl>
          <table className="mt-2 w-full text-left font-mono text-xs">
            <caption className="label pb-1 text-left">
              F(k+1)/F(k) against <span className="normal-case">φ</span>
            </caption>
            <thead>
              <tr className="text-dust-light">
                <th className="py-1 font-normal">k</th>
                <th className="py-1 font-normal">ratio</th>
                <th className="py-1 text-right font-normal">error</th>
              </tr>
            </thead>
            <tbody>
              {ratios.map((r) => (
                <tr key={r.k} className="border-t border-paper/10">
                  <td className="py-0.5">{r.k}</td>
                  <td className="py-0.5">{r.ratio.toFixed(6)}</td>
                  <td className="py-0.5 text-right">
                    {r.error >= 0 ? '+' : ''}
                    {r.error.toExponential(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ControlGroup>
      </aside>
    </div>
  )
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const superscript = (n: number) =>
  String(n)
    .split('')
    .map((d) => SUP[Number(d)])
    .join('')

function Formula({ f, note }: { f: string; note: string }) {
  return (
    <div>
      <dt>{f}</dt>
      <dd className="font-serif text-xs italic text-dust-light">{note}</dd>
    </div>
  )
}

function Grid({ w, h }: { w: number; h: number }) {
  const step = h / 10
  const xs = Array.from({ length: Math.floor(w / step) + 1 }, (_, i) => i * step)
  const ys = Array.from({ length: 11 }, (_, i) => i * step)
  return (
    <g stroke="#d5f542" strokeOpacity="0.14" strokeWidth="0.6" aria-hidden="true">
      {xs.map((x) => (
        <line key={`x${x}`} x1={x} y1={0} x2={x} y2={h} />
      ))}
      {ys.map((y) => (
        <line key={`y${y}`} x1={0} y1={y} x2={w} y2={y} />
      ))}
      {ys.map((y, i) => (
        <text
          key={`t${y}`}
          x={-8}
          y={y}
          textAnchor="end"
          dominantBaseline="central"
          fill="#a7a2b0"
          stroke="none"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          {(i / 10).toFixed(1)}
        </text>
      ))}
    </g>
  )
}
