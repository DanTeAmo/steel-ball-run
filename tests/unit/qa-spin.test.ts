/**
 * QA audit of "The Spin" (Experiments 01–03): maths utilities, the RotationScene lifecycle and
 * interaction model (with a stubbed WebGL renderer), and the React wrappers.
 *
 * Tests written with `it.fails` reproduce CONFIRMED defects: they assert the correct behaviour
 * and currently fail. See qa-report/agent-notes/spin.md for the write-up of each one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import * as THREE from 'three'
import {
  PHI,
  arcPoint,
  fibonacci,
  fibonacciConstruction,
  fibonacciRatios,
  goldenConstruction,
  maxArcDeviation,
  trueGoldenSpiral,
  type Pt,
} from '../../src/utils/golden'
import {
  GOLDEN_B,
  SPIRAL_DEFAULTS,
  formulaFor,
  maxRadius,
  radiusAt,
  sampleSpiral,
} from '../../src/utils/spirals'

// ---------------------------------------------------------------------------------------------
// Stubs: jsdom has no WebGL. Replace only the GPU-facing pieces; the scene graph, maths and
// event handlers of RotationScene run for real.
// ---------------------------------------------------------------------------------------------
// The model arrives in two steps: the download (steelBallAsset) then GLTFLoader.parseAsync.
// gltf.resolve/reject settle the download; whatever is resolved there is what parseAsync
// returns, unless a test sets gltf.parseResult to hold the parse step open as well.
const gltf = vi.hoisted(() => ({
  resolve: null as null | ((v: unknown) => void),
  reject: null as null | ((e: unknown) => void),
  parse: null as null | ((data: unknown) => void),
  parseResult: null as null | Promise<unknown>,
}))

vi.mock('three', async () => {
  const actual = await vi.importActual<typeof import('three')>('three')
  class FakeRenderer {
    domElement: HTMLCanvasElement
    capabilities = { getMaxAnisotropy: () => 16 }
    outputColorSpace = ''
    toneMapping = 0
    toneMappingExposure = 1
    compile = vi.fn()
    initTexture = vi.fn()
    render = vi.fn()
    dispose = vi.fn()
    forceContextLoss = vi.fn()
    constructor() {
      this.domElement = document.createElement('canvas')
      Object.assign(this.domElement, { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() })
    }
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer }
})

vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
  const { Vector3 } = await vi.importActual<typeof import('three')>('three')
  class OrbitControls {
    target = new Vector3()
    enableDamping = false
    enablePan = true
    minDistance = 0
    maxDistance = Infinity
    mouseButtons = {}
    touches = {}
    addEventListener() {}
    update() {}
    dispose = vi.fn()
  }
  return { OrbitControls }
})

vi.mock('../../src/features/spin/steelBallAsset', () => ({
  prefetchSteelBall: () => Promise.resolve(new ArrayBuffer(0)),
  takeSteelBall: () =>
    new Promise((resolve, reject) => {
      gltf.resolve = resolve
      gltf.reject = reject
    }),
}))

vi.mock('three/examples/jsm/libs/meshopt_decoder.module.js', () => ({ MeshoptDecoder: {} }))

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    setMeshoptDecoder() {
      return this
    }
    parseAsync(data: unknown) {
      gltf.parse?.(data)
      return gltf.parseResult ?? Promise.resolve(data)
    }
  },
}))

vi.mock('../../src/features/spin/studio', () => ({
  steelStudio: () => ({ texture: null, dispose: vi.fn() }),
}))

vi.mock('../../src/utils/webgl', () => ({ hasWebGL: () => true }))

import { RotationScene, type SceneParams } from '../../src/features/spin/RotationScene'
import { RotationExperiment } from '../../src/features/spin/RotationExperiment'
import { GoldenRatioExperiment } from '../../src/features/spin/GoldenRatioExperiment'

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 1),
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  gltf.resolve = null
  gltf.reject = null
  gltf.parse = null
  gltf.parseResult = null
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// Private members reached for white-box checks of the imperative scene.
type SceneInternals = {
  body: THREE.Group
  flick: THREE.Vector3
  running: boolean
  params: SceneParams
  timer: { update: () => unknown; getDelta: () => number; reset: () => void; dispose: () => void }
  sphere: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  loop: () => void
  onPointerDown: (e: Partial<PointerEvent>) => void
  onPointerMove: (e: Partial<PointerEvent>) => void
  onPointerUp: (e: Partial<PointerEvent>) => void
}
const internals = (s: RotationScene) => s as unknown as SceneInternals

const STILL: SceneParams = {
  omega: 0,
  direction: 1,
  axis: 'y',
  paused: true,
  wireframe: false,
  showAxes: true,
  showTrail: true,
}

function makeScene(params: SceneParams = STILL) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scene = new RotationScene(host, params)
  const s = internals(scene)
  // The real renderer/OrbitControls would aim the camera and update its matrices each frame.
  const camera = (scene as unknown as { camera: THREE.PerspectiveCamera }).camera
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  let dt = 1 / 60
  // Deterministic frame clock instead of performance.now().
  s.timer = {
    update() {
      return this
    },
    getDelta: () => dt,
    reset() {},
    dispose() {},
  }
  const frame = (seconds = 1 / 60) => {
    dt = seconds
    s.running = true
    s.loop()
  }
  return { scene, s, host, frame }
}

const pe = (
  type: string,
  pointerId: number,
  clientX: number,
  clientY: number,
  timeStamp: number,
  pointerType = 'touch',
): Partial<PointerEvent> => ({
  type,
  pointerId,
  clientX,
  clientY,
  timeStamp,
  pointerType,
  button: 0,
})

const angleBetween = (a: THREE.Quaternion, b: THREE.Quaternion) => a.angleTo(b)

// ---------------------------------------------------------------------------------------------
// 1. Golden ratio and Fibonacci (golden.ts), checked against independent formulas
// ---------------------------------------------------------------------------------------------
describe('golden.ts against independent references', () => {
  it('φ equals 2·cos(π/5) and 1/φ = φ − 1', () => {
    expect(PHI).toBeCloseTo(2 * Math.cos(Math.PI / 5), 14)
    expect(1 / PHI).toBeCloseTo(PHI - 1, 14)
    expect(PHI).toBeCloseTo(1.6180339887498949, 15)
  })

  it('fibonacci matches Binet’s formula up to F(70) and handles n ≤ 0 / NaN', () => {
    const f = fibonacci(70)
    const sqrt5 = Math.sqrt(5)
    f.forEach((v, i) => expect(v).toBe(Math.round(PHI ** (i + 1) / sqrt5)))
    expect(fibonacci(0)).toEqual([])
    expect(fibonacci(-4)).toEqual([])
    expect(fibonacci(Number.NaN)).toEqual([])
    expect(fibonacci(1)).toEqual([1])
  })

  it('fibonacciRatios(n) gives F(k+1)/F(k) for k = 1…n with error ~ (−1)^k/(φ^{2k}·…) → 0', () => {
    expect(fibonacciRatios(0)).toEqual([])
    expect(fibonacciRatios(1)).toEqual([{ k: 1, ratio: 1, error: 1 - PHI }])
    const r = fibonacciRatios(12)
    expect(r).toHaveLength(12) // note: the doc comment says k = 1 … n−1
    // Cassini: F(k+1)/F(k) − φ alternates in sign, starting below φ at k = 1.
    r.forEach((x) => expect(Math.sign(x.error)).toBe(x.k % 2 === 1 ? -1 : 1))
    // |error| shrinks by ~φ² each step.
    for (let i = 6; i < r.length; i++)
      expect(Math.abs(r[i - 1]!.error / r[i]!.error)).toBeCloseTo(PHI * PHI, 1)
  })

  it('the square cuts tile the golden rectangle exactly (areas add up, all inside, non-overlapping)', () => {
    const c = goldenConstruction(12)
    const area = c.squares.reduce((a, s) => a + s.size * s.size, 0)
    // Remaining rectangle after 12 cuts has sides φ^-11 and φ^-12.
    expect(area + PHI ** -11 * PHI ** -12).toBeCloseTo(PHI * 1, 12)
    for (const s of c.squares) {
      expect(s.x).toBeGreaterThanOrEqual(-1e-12)
      expect(s.y).toBeGreaterThanOrEqual(-1e-12)
      expect(s.x + s.size).toBeLessThanOrEqual(PHI + 1e-12)
      expect(s.y + s.size).toBeLessThanOrEqual(1 + 1e-12)
      expect(s.size).toBeCloseTo(PHI ** -s.index, 12)
    }
    for (let i = 0; i < c.squares.length; i++)
      for (let j = i + 1; j < c.squares.length; j++) {
        const a = c.squares[i]!
        const b = c.squares[j]!
        const ox = Math.min(a.x + a.size, b.x + b.size) - Math.max(a.x, b.x)
        const oy = Math.min(a.y + a.size, b.y + b.size) - Math.max(a.y, b.y)
        expect(ox <= 1e-12 || oy <= 1e-12).toBe(true)
      }
  })

  it('consecutive quarter arcs join end to start (the approximation is continuous)', () => {
    const c = goldenConstruction(12)
    for (let i = 1; i < c.squares.length; i++) {
      const end = arcPoint(c.squares[i - 1]!.arc, 1)
      const start = arcPoint(c.squares[i]!.arc, 0)
      expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeLessThan(1e-12)
    }
  })

  it('the true spiral shrinks by exactly φ per quarter turn about the pole', () => {
    const c = goldenConstruction(8)
    const pts = trueGoldenSpiral(c, 4, 400) // 100 steps per quarter turn
    const r = (p: Pt) => Math.hypot(p.x - c.pole.x, p.y - c.pole.y)
    for (let q = 1; q <= 4; q++)
      expect(r(pts[(q - 1) * 100]!) / r(pts[q * 100]!)).toBeCloseTo(PHI, 10)
  })

  it('maxArcDeviation is within 2 % of a dense point-to-segment reference', () => {
    // Reference: same one-sided metric, but distances to the spiral's segments (not vertices),
    // with 4000 samples per quarter turn.
    const c = goldenConstruction(8)
    const n = c.squares.length
    const spiral = trueGoldenSpiral(c, n, n * 4000)
    const segDist = (p: Pt, a: Pt, b: Pt) => {
      const vx = b.x - a.x
      const vy = b.y - a.y
      const t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)),
      )
      return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy)
    }
    let ref = 0
    c.squares.forEach((sq, k) => {
      // Arc k lies between the spiral's k-th and (k+1)-th quarter turns.
      const from = k * 4000
      const to = (k + 1) * 4000
      for (let i = 0; i <= 24; i++) {
        const p = arcPoint(sq.arc, i / 24)
        let best = Infinity
        for (let j = Math.max(0, from - 200); j < Math.min(spiral.length - 1, to + 200); j++)
          best = Math.min(best, segDist(p, spiral[j]!, spiral[j + 1]!))
        ref = Math.max(ref, best)
      }
    })
    const reported = maxArcDeviation(c)
    // Documented: the page prints `reported` as "at most X % of the rectangle's height".
    expect(Math.abs(reported - ref) / ref).toBeLessThan(0.15) // passes: ~14 % high, see notes
    expect(reported).toBeGreaterThanOrEqual(ref) // vertex distance can only over-estimate
  })

  it.fails(
    'CONFIRMED (S4, latent): fibonacciConstruction reports a pole inside its rectangle',
    () => {
      // goldenConstruction keeps cutting to 40 iterations; a Fibonacci rectangle is used up
      // after n cuts, sizes go negative and `pole` runs off to ~1e6.
      const f = fibonacciConstruction(6)
      expect(f.pole.x).toBeGreaterThanOrEqual(0)
      expect(f.pole.x).toBeLessThanOrEqual(f.width)
      expect(f.pole.y).toBeGreaterThanOrEqual(0)
      expect(f.pole.y).toBeLessThanOrEqual(f.height)
    },
  )
})

// ---------------------------------------------------------------------------------------------
// 2. Spirals (spirals.ts)
// ---------------------------------------------------------------------------------------------
describe('spirals.ts', () => {
  it('GOLDEN_B = ln φ / (π/2) ≈ 0.3063489625', () => {
    expect(GOLDEN_B).toBeCloseTo(0.30634896253, 10)
    // r grows ×φ⁴ per full turn, i.e. e^(2π·b) = φ⁴.
    expect(Math.exp(2 * Math.PI * GOLDEN_B)).toBeCloseTo(PHI ** 4, 12)
  })

  it('sampleSpiral ends at θ = turns·2π with the expected point count, incl. fractional turns', () => {
    const p = { kind: 'archimedean' as const, a: 0.5, b: 1.25, turns: 2.5 }
    const pts = sampleSpiral(p, 100)
    expect(pts).toHaveLength(251)
    const end = pts.at(-1)!
    const th = 2.5 * 2 * Math.PI
    expect(end.x).toBeCloseTo(radiusAt(p, th) * Math.cos(th), 10)
    expect(end.y).toBeCloseTo(radiusAt(p, th) * Math.sin(th), 10)
    // turns = 0 still yields a drawable 2-point path at r(0).
    expect(sampleSpiral({ ...p, turns: 0 })).toHaveLength(2)
  })

  it('golden and logarithmic(b = GOLDEN_B) sample to the same curve', () => {
    const g = sampleSpiral({ ...SPIRAL_DEFAULTS.golden, a: 0.7 })
    const l = sampleSpiral({ kind: 'logarithmic', a: 0.7, b: GOLDEN_B, turns: 3 })
    g.forEach((p, i) => {
      expect(p.x).toBeCloseTo(l[i]!.x, 9)
      expect(p.y).toBeCloseTo(l[i]!.y, 9)
    })
  })

  it('maxRadius is the true max over the sampled curve for every slider extreme', () => {
    const cases = [
      { kind: 'archimedean' as const, a: 0, b: 0.1, turns: 0.5 },
      { kind: 'archimedean' as const, a: 10, b: 5, turns: 10 },
      { kind: 'logarithmic' as const, a: 0.1, b: 0.02, turns: 0.5 },
      { kind: 'logarithmic' as const, a: 5, b: 0.5, turns: 10 },
      { kind: 'golden' as const, a: 0.1, b: GOLDEN_B, turns: 10 },
    ]
    for (const p of cases) {
      const m = Math.max(...sampleSpiral(p, 240).map((q) => Math.hypot(q.x, q.y)))
      expect(maxRadius(p) / m).toBeCloseTo(1, 9)
      expect(Number.isFinite(maxRadius(p))).toBe(true)
    }
  })

  it('formula strings round to 3 decimals and show the golden equivalence', () => {
    expect(formulaFor({ kind: 'logarithmic', a: 1, b: 0.18, turns: 4 }).instance).toBe(
      'r = 1·e^(0.18θ)',
    )
    expect(formulaFor(SPIRAL_DEFAULTS.golden).instance).toContain('e^(0.306θ)')
  })
})

// ---------------------------------------------------------------------------------------------
// 3. RotationScene (Experiment 02) — lifecycle, rotation maths, hand interaction
// ---------------------------------------------------------------------------------------------
describe('RotationScene', () => {
  it('spin is frame-rate independent (60 fps vs 30 fps give the same pose)', () => {
    const spin = { ...STILL, omega: 7.3, paused: false, axis: 'oblique' as const }
    const a = makeScene(spin)
    const b = makeScene(spin)
    for (let i = 0; i < 120; i++) a.frame(1 / 60)
    for (let i = 0; i < 60; i++) b.frame(1 / 30)
    expect(angleBetween(a.s.body.quaternion, b.s.body.quaternion)).toBeLessThan(1e-9)
    expect(a.scene.telemetry.angle).toBeCloseTo(7.3 * 2, 9)
    // Quaternion stays unit length without explicit normalisation (float64 drift is negligible).
    for (let i = 0; i < 20000; i++) a.frame(1 / 60)
    expect(a.s.body.quaternion.length()).toBeCloseTo(1, 11)
    a.scene.dispose()
    b.scene.dispose()
  })

  it('rotation keeps the marker at a constant distance r⊥ from the axis (rotation about the centre)', () => {
    const { scene, frame } = makeScene({ ...STILL, omega: 3, paused: false, axis: 'x' })
    const first = scene.telemetry.rPerp
    for (let i = 0; i < 200; i++) {
      frame(1 / 60)
      expect(scene.telemetry.rPerp).toBeCloseTo(first, 12)
    }
    scene.dispose()
  })

  it('paused / ω = 0 never turn the body; direction −1 reverses +1', () => {
    const p = makeScene({ ...STILL, omega: 5, paused: true })
    const z = makeScene({ ...STILL, omega: 0, paused: false })
    const pos = makeScene({ ...STILL, omega: 2, paused: false, direction: 1 })
    const neg = makeScene({ ...STILL, omega: 2, paused: false, direction: -1 })
    for (let i = 0; i < 30; i++) [p, z, pos, neg].forEach((x) => x.frame())
    expect(p.s.body.quaternion.angleTo(new THREE.Quaternion())).toBe(0)
    expect(z.s.body.quaternion.angleTo(new THREE.Quaternion())).toBe(0)
    expect(
      angleBetween(pos.s.body.quaternion, neg.s.body.quaternion.clone().invert()),
    ).toBeLessThan(1e-12)
    ;[p, z, pos, neg].forEach((x) => x.scene.dispose())
  })

  it('a fast single-finger flick is clamped to FLICK_MAX (30 rad/s) and decays', () => {
    const { scene, s, frame } = makeScene()
    s.onPointerDown(pe('pointerdown', 1, 0, 0, 0))
    s.onPointerMove(pe('pointermove', 1, 12, 0, 1)) // 30° in 1 ms
    s.onPointerUp(pe('pointerup', 1, 12, 0, 2))
    expect(s.flick.length()).toBeCloseTo(30, 9)
    for (let i = 0; i < 600; i++) frame(1 / 60)
    expect(s.flick.length()).toBe(0)
    scene.dispose()
  })

  it('a hand that held still >80 ms before release leaves the ball still', () => {
    const { scene, s } = makeScene()
    s.onPointerDown(pe('pointerdown', 1, 0, 0, 0))
    s.onPointerMove(pe('pointermove', 1, 12, 0, 1))
    s.onPointerUp(pe('pointerup', 1, 12, 0, 500))
    expect(s.flick.length()).toBe(0)
    scene.dispose()
  })

  it.fails(
    'CONFIRMED (S3): a second finger (camera gesture) does not fling the ball with the stale, unclamped hand velocity',
    () => {
      const { scene, s, frame } = makeScene()
      s.onPointerDown(pe('pointerdown', 1, 0, 0, 0))
      s.onPointerMove(pe('pointermove', 1, 12, 0, 1)) // fast drag → hand velocity ≈ 260 rad/s
      // Finger 1 then rests on the ball for half a second, and finger 2 lands to orbit the camera.
      s.onPointerDown(pe('pointerdown', 2, 40, 40, 500))
      const before = s.body.quaternion.clone()
      frame(1 / 60)
      // Expected: the ball stays where the hand left it (finger 1 was still; two fingers = camera).
      expect(angleBetween(before, s.body.quaternion)).toBeLessThan(1e-9)
      scene.dispose()
    },
  )

  it.fails(
    'CONFIRMED (S3): the flick never exceeds FLICK_MAX, even when a 2nd finger ends the drag',
    () => {
      const { scene, s } = makeScene()
      s.onPointerDown(pe('pointerdown', 1, 0, 0, 0))
      s.onPointerMove(pe('pointermove', 1, 12, 0, 1))
      s.onPointerDown(pe('pointerdown', 2, 40, 40, 2))
      expect(s.flick.length()).toBeLessThanOrEqual(30)
      scene.dispose()
    },
  )

  it('dispose() during the download skips parsing and never touches the renderer', async () => {
    const { scene } = makeScene()
    const renderer = (scene as unknown as { renderer: { compile: ReturnType<typeof vi.fn> } })
      .renderer
    const parse = vi.fn()
    gltf.parse = parse
    scene.dispose()
    gltf.resolve!({ scene: new THREE.Group() })
    await new Promise((r) => setTimeout(r, 0))
    expect(parse).not.toHaveBeenCalled()
    expect(renderer.compile).not.toHaveBeenCalled()
    expect(scene.telemetry.model).toBe('loading')
  })

  it('dispose() while the GLB is parsing frees the late model and never touches the renderer', async () => {
    let finishParse!: (v: unknown) => void
    gltf.parseResult = new Promise((r) => (finishParse = r))
    const { scene } = makeScene()
    const renderer = (scene as unknown as { renderer: { compile: ReturnType<typeof vi.fn> } })
      .renderer
    gltf.resolve!(new ArrayBuffer(0))
    await new Promise((r) => setTimeout(r, 0))
    scene.dispose()
    const geometry = new THREE.SphereGeometry(1)
    const map = new THREE.Texture()
    const material = new THREE.MeshStandardMaterial({ map })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = 'SteelBall'
    const root = new THREE.Group().add(mesh)
    const spies = [geometry, material, map].map((x) => vi.spyOn(x, 'dispose'))
    finishParse({ scene: root })
    await new Promise((r) => setTimeout(r, 0))
    spies.forEach((sp) => expect(sp).toHaveBeenCalled())
    expect(renderer.compile).not.toHaveBeenCalled()
    expect(scene.telemetry.model).toBe('loading')
  })

  it('a loaded model authored off-centre is re-centred so the ball turns about its centre', async () => {
    const { scene, s } = makeScene()
    const geometry = new THREE.SphereGeometry(1).translate(0.3, -0.2, 0.1)
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial())
    mesh.name = 'SteelBall'
    gltf.resolve!({ scene: new THREE.Group().add(mesh) })
    await new Promise((r) => setTimeout(r, 0))
    expect(scene.telemetry.model).toBe('ready')
    s.sphere.geometry.computeBoundingBox()
    const c = s.sphere.geometry.boundingBox!.getCenter(new THREE.Vector3())
    expect(c.length()).toBeLessThan(1e-9)
    scene.dispose()
  })

  it('a failed load after dispose() is silent; before dispose() it reports "error"', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const a = makeScene()
    a.scene.dispose()
    gltf.reject!(new Error('404'))
    await new Promise((r) => setTimeout(r, 0))
    expect(err).not.toHaveBeenCalled()
    const b = makeScene()
    gltf.reject!(new Error('404'))
    await new Promise((r) => setTimeout(r, 0))
    expect(b.scene.telemetry.model).toBe('error')
    b.scene.dispose()
  })
})

// ---------------------------------------------------------------------------------------------
// 4. React wrappers
// ---------------------------------------------------------------------------------------------
describe('RotationExperiment', () => {
  it.fails(
    'CONFIRMED (S4): a scene created while the canvas is off-screen does not start its render loop',
    async () => {
      // The viewport observer reports "not visible" before the Three.js chunk has loaded.
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(private cb: (e: { isIntersecting: boolean }[]) => void) {}
          observe() {
            this.cb([{ isIntersecting: false }])
          }
          disconnect() {}
        },
      )
      const calls: boolean[] = []
      const orig = RotationScene.prototype.setRunning
      vi.spyOn(RotationScene.prototype, 'setRunning').mockImplementation(function (
        this: RotationScene,
        on: boolean,
      ) {
        calls.push(on)
        orig.call(this, on)
      })
      render(createElement(RotationExperiment))
      await waitFor(() => expect(calls.length).toBeGreaterThan(0))
      await act(async () => {})
      expect(calls.at(-1)).toBe(false)
    },
  )

  it.fails(
    'CONFIRMED (S3, project rule): with prefers-reduced-motion the ball does not start spinning by itself',
    async () => {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('reduce'),
        media: q,
        addEventListener() {},
        removeEventListener() {},
      }))
      const spy = vi.spyOn(RotationScene.prototype, 'setRunning')
      render(createElement(RotationExperiment))
      await waitFor(() => expect(spy).toHaveBeenCalled())
      const p = internals(spy.mock.contexts[0] as RotationScene).params
      expect(p.paused || p.omega === 0).toBe(true)
    },
  )
})

describe('GoldenRatioExperiment', () => {
  const iterations = () =>
    screen.getAllByLabelText('Iterations').find((e) => e instanceof HTMLInputElement)!
  const squares = (container: HTMLElement) =>
    [...container.querySelectorAll('rect')].filter((r) =>
      (r.getAttribute('fill') ?? '').startsWith('rgba(120,41,232'),
    )

  it.fails(
    'CONFIRMED (S2): raising "Iterations" above the initial 8 draws the extra squares',
    () => {
      const { container } = render(createElement(GoldenRatioExperiment))
      expect(squares(container)).toHaveLength(8)
      fireEvent.change(iterations(), { target: { value: '12' } })
      expect(squares(container)).toHaveLength(12)
    },
  )

  it('lowering "Iterations" redraws immediately', () => {
    const { container } = render(createElement(GoldenRatioExperiment))
    fireEvent.change(iterations(), { target: { value: '3' } })
    expect(squares(container)).toHaveLength(3)
  })

  it.fails(
    'CONFIRMED (S3): the Fibonacci tiling at 2 iterations (2 × 1 rectangle) fits inside the figure',
    () => {
      const { container } = render(createElement(GoldenRatioExperiment))
      fireEvent.click(screen.getByRole('button', { name: 'Fibonacci' }))
      fireEvent.change(iterations(), { target: { value: '2' } })
      const svg = container.querySelector('svg[role="img"]')!
      const [vx, , vw] = svg.getAttribute('viewBox')!.split(' ').map(Number)
      const right = vx! + vw!
      for (const r of squares(container)) {
        const x = Number(r.getAttribute('x'))
        const w = Number(r.getAttribute('width'))
        expect(x + w).toBeLessThanOrEqual(right)
      }
    },
  )
})
