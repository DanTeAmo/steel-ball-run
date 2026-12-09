import { useEffect, useRef, useState } from 'react'
import { ControlGroup, Reading, Segmented, Slider, Toggle } from '../../components/ui/Controls'
import { useInView, usePrefersReducedMotion } from '../../hooks/motion'
import { hasWebGL } from '../../utils/webgl'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { MoireRings } from '../../components/graphics/OpArt'
import type { AxisKey, RotationScene, SceneParams, Telemetry } from './RotationScene'
import { prefetchSteelBall } from './steelBallAsset'

const DEFAULTS: SceneParams = {
  omega: 2,
  direction: 1,
  axis: 'y',
  paused: false,
  wireframe: false,
  showAxes: true,
  showTrail: false,
}

export function RotationExperiment() {
  const host = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<RotationScene | null>(null)
  // With reduced motion the ball waits for the reader instead of spinning by itself.
  const reduced = usePrefersReducedMotion()
  const initial: SceneParams = reduced ? { ...DEFAULTS, paused: true } : DEFAULTS
  const [p, setP] = useState<SceneParams>(initial)
  // The scene is built after an async import: it starts from the latest controls and visibility,
  // not from the defaults, so nothing set during the download is lost.
  const pRef = useRef(p)
  const runRef = useRef(false)
  const reducedRef = useRef(reduced)
  const [tele, setTele] = useState<Telemetry>({ angle: 0, rPerp: 0, model: 'loading' })
  const [failed, setFailed] = useState(() => !hasWebGL())
  const inView = useInView(host)
  const coarse = useMediaQuery('(pointer: coarse)')
  const [wheelHint, setWheelHint] = useState(false)
  // A plain mouse wheel over the ball scrolls the page; Ctrl/⌘ + wheel (or a trackpad pinch,
  // which arrives as Ctrl + wheel) zooms the camera. Stopped in the capture phase, before the
  // orbit controls on the canvas see it.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let t = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      e.stopPropagation()
      setWheelHint(true)
      window.clearTimeout(t)
      t = window.setTimeout(() => setWheelHint(false), 1600)
    }
    el.addEventListener('wheel', onWheel, { capture: true })
    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true })
      window.clearTimeout(t)
    }
  }, [failed])
  const set = <K extends keyof SceneParams>(k: K, v: SceneParams[K]) =>
    setP((o) => ({ ...o, [k]: v }))

  // Three.js loads only with this experiment.
  useEffect(() => {
    if (failed || !host.current) return
    let disposed = false
    // Fetch the model alongside the Three.js chunk rather than after it.
    void prefetchSteelBall().catch(() => undefined)
    import('./RotationScene')
      .then(({ RotationScene }) => {
        if (disposed || !host.current) return
        const scene = new RotationScene(host.current, pRef.current)
        scene.reducedMotion = reducedRef.current
        scene.setRunning(runRef.current)
        sceneRef.current = scene
      })
      .catch(() => setFailed(true))
    return () => {
      disposed = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [failed])

  useEffect(() => {
    reducedRef.current = reduced
    if (sceneRef.current) sceneRef.current.reducedMotion = reduced
  }, [reduced])
  useEffect(() => {
    pRef.current = p
    sceneRef.current?.apply(p)
  }, [p])
  useEffect(() => {
    const run = () => {
      runRef.current = inView && !document.hidden
      sceneRef.current?.setRunning(runRef.current)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [inView])

  // Read-outs at 10 Hz rather than every frame.
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = sceneRef.current?.telemetry
      if (t) setTele({ angle: t.angle, rPerp: t.rPerp, model: t.model })
    }, 100)
    return () => window.clearInterval(id)
  }, [])

  const reset = () => {
    setP(initial)
    sceneRef.current?.apply(initial, true)
    sceneRef.current?.reset()
  }

  const w = p.omega * p.direction
  const rpm = (p.omega * 60) / (2 * Math.PI)
  const period = p.omega > 0 ? (2 * Math.PI) / p.omega : Infinity

  return (
    // Phones: ball, then its controls, then the formulas. Wide screens: controls in a side column.
    <div className="grid gap-8 xl:grid-cols-[1fr_22rem] xl:grid-rows-[auto_1fr]">
      <div className="xl:col-start-1 xl:row-start-1">
        <div className="relative isolate aspect-[4/3] max-h-[78vh] w-full overflow-hidden border-[3px] border-ivory bg-lime shadow-[12px_12px_0_#7829e8] sm:aspect-[16/10]">
          {failed ? (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-paper">
              <p className="max-w-[40ch]">
                This experiment needs WebGL, which your browser has not made available. The
                equations and read-outs alongside still describe the motion.
              </p>
            </div>
          ) : (
            <>
              {/* Op-art field behind the transparent WebGL canvas */}
              <MoireRings className="absolute top-1/2 left-1/2 -z-10 aspect-square w-[120%] -translate-x-1/2 -translate-y-1/2 opacity-[0.22]" />
              <div ref={host} className="absolute inset-0 touch-none" />
              {tele.model !== 'ready' && (
                <p
                  role="status"
                  className="catalog pointer-events-none absolute top-2 right-3 bg-ink px-2 text-lime"
                >
                  {tele.model === 'loading'
                    ? 'loading the steel ball…'
                    : 'model unavailable: plain sphere shown'}
                </p>
              )}
            </>
          )}
          <p className="catalog pointer-events-none absolute right-3 bottom-2 left-3 w-fit bg-ink px-2 text-lime">
            {coarse
              ? 'drag the ball to turn it · two fingers: camera and zoom'
              : 'drag the ball to turn it · right-drag: camera · Ctrl + scroll: zoom'}
          </p>
          <p
            aria-live="polite"
            className={`poster pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ink/90 px-4 py-2 text-xl whitespace-nowrap text-ivory transition-opacity ${wheelHint ? 'opacity-100' : 'opacity-0'}`}
          >
            {wheelHint ? 'Ctrl / ⌘ + scroll zooms' : ''}
          </p>
        </div>
      </div>
      <div className="max-xl:order-last xl:col-start-1 xl:row-start-2">
        <div className="grid gap-8 md:grid-cols-2">
          <section>
            <h3 className="font-display text-2xl text-paper">Formulas</h3>
            <dl className="mt-3 space-y-2 font-mono text-sm text-paper/90">
              <div>
                <dt>θ(t) = θ₀ + ω t</dt>
                <dd className="font-serif text-xs italic text-dust-light">
                  angle swept at constant angular velocity
                </dd>
              </div>
              <div>
                <dt>T = 2π / ω, f = ω / 2π</dt>
                <dd className="font-serif text-xs italic text-dust-light">period and frequency</dd>
              </div>
              <div>
                <dt>v = ω × r, |v| = ω r⊥</dt>
                <dd className="font-serif text-xs italic text-dust-light">
                  speed of a point at distance r⊥ from the axis
                </dd>
              </div>
            </dl>
          </section>
          <p className="text-[0.95rem] leading-relaxed text-paper/85">
            Every point of a rigid body shares the same angular velocity, but its speed depends on
            how far it sits from the axis. Move the axis and the marked point&rsquo;s circle grows
            or shrinks: on the axis it would not move at all. The red trace is its path in space.
          </p>
        </div>
      </div>

      <aside
        className="space-y-6 text-paper xl:col-start-2 xl:row-span-2 xl:row-start-1"
        aria-label="Experiment controls"
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => set('paused', !p.paused)}
            disabled={failed}
          >
            {p.paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="btn" onClick={reset} disabled={failed}>
            Reset
          </button>
        </div>
        <ControlGroup title="Motion">
          <Slider
            label="Angular velocity ω"
            value={p.omega}
            min={0}
            max={12}
            step={0.1}
            onChange={(v) => set('omega', v)}
            format={(v) => `${v.toFixed(1)} rad/s`}
          />
          <Segmented<AxisKey>
            label="Axis of rotation"
            value={p.axis}
            onChange={(v) => set('axis', v)}
            options={[
              { value: 'x', label: 'x' },
              { value: 'y', label: 'y' },
              { value: 'z', label: 'z' },
              { value: 'oblique', label: '(1,1,1)/√3' },
            ]}
          />
          <Segmented<'1' | '-1'>
            label="Direction"
            value={String(p.direction) as '1' | '-1'}
            onChange={(v) => set('direction', v === '1' ? 1 : -1)}
            options={[
              { value: '1', label: 'Counter-clockwise' },
              { value: '-1', label: 'Clockwise' },
            ]}
          />
        </ControlGroup>
        <ControlGroup title="Display">
          <Toggle
            label="Coordinate axes"
            checked={p.showAxes}
            onChange={(v) => set('showAxes', v)}
          />
          <Toggle
            label="Trajectory of the marked point"
            checked={p.showTrail}
            onChange={(v) => set('showTrail', v)}
          />
          <Toggle label="Wireframe" checked={p.wireframe} onChange={(v) => set('wireframe', v)} />
        </ControlGroup>
        <ControlGroup title="Readings">
          <dl>
            <Reading label="ω (signed)" value={`${w.toFixed(2)} rad/s`} />
            <Reading label="Revolutions per minute" value={rpm.toFixed(1)} />
            <Reading
              label="Period T"
              value={Number.isFinite(period) ? `${period.toFixed(3)} s` : '∞'}
            />
            <Reading label="Angle swept" value={`${tele.angle.toFixed(1)} rad`} />
            <Reading label="Revolutions" value={(tele.angle / (2 * Math.PI)).toFixed(2)} />
            <Reading label="Point's r⊥" value={`${tele.rPerp.toFixed(3)} R`} />
            <Reading label="Point's speed" value={`${(p.omega * tele.rPerp).toFixed(3)} R/s`} />
          </dl>
        </ControlGroup>
      </aside>
    </div>
  )
}
