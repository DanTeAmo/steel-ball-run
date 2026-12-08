import { useMemo, useRef, useState } from 'react'
import {
  GOLDEN_B,
  SPIRAL_DEFAULTS,
  formulaFor,
  maxRadius,
  radiusAt,
  sampleSpiral,
  type SpiralKind,
  type SpiralParams,
} from '../../utils/spirals'
import { PHI } from '../../utils/golden'
import { ControlGroup, Reading, Segmented, Slider, Toggle } from '../../components/ui/Controls'
import { useInView, useProgress } from '../../hooks/motion'

const R = 280 // drawing radius in SVG units

export function SpiralExperiment() {
  const [p, setP] = useState<SpiralParams>(SPIRAL_DEFAULTS.archimedean)
  const [scale, setScale] = useState(1)
  const [grid, setGrid] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box)
  const prog = useProgress(1, 0.35, inView)

  const choose = (kind: SpiralKind) => {
    setP(SPIRAL_DEFAULTS[kind])
    setScale(1)
  }
  const reset = () => {
    setP(SPIRAL_DEFAULTS[p.kind])
    setScale(1)
    prog.reset()
  }

  const pts = useMemo(() => sampleSpiral(p, 240), [p])
  // Fit the whole curve in the frame, then apply the user's scale.
  const fit = (R / Math.max(1e-6, maxRadius(p))) * scale
  const shown = Math.max(2, Math.round(pts.length * prog.value))
  const d = useMemo(
    () =>
      pts
        .slice(0, shown)
        .map((q, i) => `${i ? 'L' : 'M'}${(q.x * fit).toFixed(2)} ${(-q.y * fit).toFixed(2)}`)
        .join(''),
    [pts, shown, fit],
  )
  const f = formulaFor(p)
  const thetaEnd = p.turns * 2 * Math.PI
  const growth =
    p.kind === 'archimedean'
      ? `+${(2 * Math.PI * p.b).toFixed(3)} per turn`
      : p.kind === 'logarithmic'
        ? `×${Math.exp(2 * Math.PI * p.b).toFixed(3)} per turn`
        : `×φ⁴ ≈ ${(PHI ** 4).toFixed(3)} per turn`
  const tip = pts[shown - 1]!

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
      <div>
        <div ref={box} className="border-[3px] border-ivory bg-ink shadow-[12px_12px_0_#7829e8]">
          <svg
            viewBox={`${-R - 30} ${-R - 30} ${2 * R + 60} ${2 * R + 60}`}
            className="mx-auto block max-h-[72vh] w-full"
            role="img"
            aria-label={`${p.kind} spiral, ${p.turns} turns. ${f.instance}`}
          >
            <defs>
              <clipPath id="sp-clip">
                <rect x={-R - 30} y={-R - 30} width={2 * R + 60} height={2 * R + 60} />
              </clipPath>
            </defs>
            {grid && <PolarGrid />}
            <g clipPath="url(#sp-clip)">
              <path d={d} fill="none" stroke="#f2ece0" strokeWidth="2" strokeLinejoin="round" />
              <circle cx={tip.x * fit} cy={-tip.y * fit} r="4.5" fill="#ff4d6d" />
              <line
                x1="0"
                y1="0"
                x2={tip.x * fit}
                y2={-tip.y * fit}
                stroke="#ff4d6d"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.8"
              />
            </g>
          </svg>
        </div>
        <div className="mt-6 border-l-[6px] border-lime pl-4 text-paper">
          <p className="label">Current formula</p>
          <p className="mt-1 font-mono text-xl sm:text-2xl" aria-live="polite">
            {f.instance}
          </p>
          <p className="mt-1 font-mono text-sm text-dust-light">
            general form {f.general}, θ ∈ [0, {p.turns}·2π]
          </p>
        </div>
        <div className="mt-8 grid gap-6 text-[0.95rem] leading-relaxed text-paper/85 md:grid-cols-3">
          <p>
            <span className="poster text-2xl text-lime">Archimedean.</span> The radius grows by the
            same amount, 2πb, each turn, so the arms are evenly spaced, like a rolled rope.
          </p>
          <p>
            <span className="poster text-2xl text-lime">Logarithmic.</span> The radius is multiplied
            by e^(2πb) each turn. The curve crosses every ray at the same angle and looks identical
            at every scale.
          </p>
          <p>
            <span className="poster text-2xl text-lime">Golden.</span> The logarithmic spiral with b
            = ln φ / (π/2) ≈ {GOLDEN_B.toFixed(4)}: the radius grows by φ every quarter turn.
          </p>
        </div>
      </div>

      <aside className="space-y-6 text-paper" aria-label="Experiment controls">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={prog.playing ? prog.pause : prog.play}
          >
            {prog.playing ? 'Pause' : prog.complete ? 'Animate drawing' : 'Resume'}
          </button>
          <button type="button" className="btn" onClick={reset}>
            Reset
          </button>
        </div>
        <ControlGroup title="Spiral">
          <Segmented
            label="Type"
            value={p.kind}
            onChange={choose}
            options={[
              { value: 'archimedean', label: 'Archimedean' },
              { value: 'logarithmic', label: 'Logarithmic' },
              { value: 'golden', label: 'Golden' },
            ]}
          />
          <Slider
            label={p.kind === 'archimedean' ? 'a (start radius)' : 'a (scale)'}
            value={p.a}
            min={p.kind === 'archimedean' ? 0 : 0.1}
            max={p.kind === 'archimedean' ? 10 : 5}
            step={0.1}
            onChange={(a) => setP((o) => ({ ...o, a }))}
            format={(v) => v.toFixed(1)}
          />
          <Slider
            label={p.kind === 'archimedean' ? 'b (spacing per radian)' : 'b (growth rate)'}
            value={p.kind === 'golden' ? GOLDEN_B : p.b}
            min={p.kind === 'archimedean' ? 0.1 : 0.02}
            max={p.kind === 'archimedean' ? 5 : 0.5}
            step={0.01}
            disabled={p.kind === 'golden'}
            onChange={(b) => setP((o) => ({ ...o, b }))}
            format={(v) => v.toFixed(3) + (p.kind === 'golden' ? ' (fixed)' : '')}
          />
          <Slider
            label="Turns"
            value={p.turns}
            min={0.5}
            max={10}
            step={0.5}
            onChange={(turns) => setP((o) => ({ ...o, turns }))}
          />
          <Slider
            label="Scale"
            value={scale}
            min={0.25}
            max={4}
            step={0.05}
            onChange={setScale}
            format={(v) => `×${v.toFixed(2)}`}
          />
          <Toggle label="Polar grid" checked={grid} onChange={setGrid} />
        </ControlGroup>
        <ControlGroup title="Readings">
          <dl>
            <Reading label="r at θ = 0" value={radiusAt(p, 0).toFixed(3)} />
            <Reading label="r at end" value={radiusAt(p, thetaEnd).toExponential(3)} />
            <Reading label="Growth" value={growth} />
            <Reading label="Drawn" value={`${Math.round(prog.value * 100)}%`} />
          </dl>
        </ControlGroup>
      </aside>
    </div>
  )
}

function PolarGrid() {
  const rings = [0.25, 0.5, 0.75, 1].map((k) => k * R)
  const rays = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6)
  return (
    <g stroke="#d5f542" strokeOpacity="0.18" fill="none" aria-hidden="true">
      {rings.map((r) => (
        <circle key={r} r={r} />
      ))}
      {rays.map((a) => (
        <line key={a} x1="0" y1="0" x2={Math.cos(a) * R} y2={-Math.sin(a) * R} />
      ))}
      {rays.map((a, i) => (
        <text
          key={`t${a}`}
          x={Math.cos(a) * (R + 16)}
          y={-Math.sin(a) * (R + 16)}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#a7a2b0"
          stroke="none"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          {i * 30}°
        </text>
      ))}
    </g>
  )
}
