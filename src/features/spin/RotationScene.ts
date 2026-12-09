import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { takeSteelBall } from './steelBallAsset'
import { steelStudio } from './studio'

export type AxisKey = 'x' | 'y' | 'z' | 'oblique'

export const AXES: Record<AxisKey, THREE.Vector3> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
  oblique: new THREE.Vector3(1, 1, 1).normalize(),
}

export interface SceneParams {
  omega: number // rad/s, magnitude
  direction: 1 | -1
  axis: AxisKey
  paused: boolean
  wireframe: boolean
  showAxes: boolean
  showTrail: boolean
}

export type ModelStatus = 'loading' | 'ready' | 'error'

export interface Telemetry {
  angle: number // total rotation, rad
  rPerp: number // marker's distance from the axis (sphere radius = 1)
  model: ModelStatus
}

/** Gyro's steel ball (steelBallAsset.ts): radius 1, centred on the origin, hexagon axis along +Z. */
/** Camera the model's author lit it for, and the display pose that matches their renders. */
const HOME_CAMERA = new THREE.Vector3(2.6, 1.7, 3.4)
const MODEL_POSE = new THREE.Euler(-0.15, -0.34, 0, 'ZXY')
/** Hand spin after a flick: e-folding rate (1/s) and a ceiling (rad/s). */
const FLICK_DAMPING = 2.2
const FLICK_MAX = 30

interface Drag {
  id: number
  last: THREE.Vector3 // previous point on the virtual trackball, camera space
  time: number
}

const TRAIL = 720
/** Marker sits on the sphere at latitude 35°, longitude 20° of the body frame. */
const MARKER_LOCAL = new THREE.Vector3().setFromSphericalCoords(
  1.0,
  THREE.MathUtils.degToRad(55),
  THREE.MathUtils.degToRad(20),
)

/**
 * Imperative Three.js scene for Experiment 02. Owns every GPU resource it creates and frees
 * them in dispose(). React only pushes parameters in and polls telemetry out.
 */
export class RotationScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private body = new THREE.Group()
  private sphere: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  private trail: THREE.Line
  private trailPositions = new Float32Array(TRAIL * 3)
  private trailCount = 0
  private axisLine: THREE.Line
  private axesGroup = new THREE.Group()
  private marker: THREE.Mesh
  private timer = new THREE.Timer()
  private disposed = false
  /** Orientation of the home camera, used to align the light field and the model's pose. */
  private homeView = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(HOME_CAMERA, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)),
  )
  private raf = 0
  /** Something changed since the last frame; the loop draws only then. */
  private dirty = true
  /** The ball held by one pointer; it ignores the simulated spin while held. */
  private drag: Drag | null = null
  private pointers = new Set<number>()
  /** World-space angular velocity left by the hand after a flick (rad/s). */
  private flick = new THREE.Vector3()
  /** prefers-reduced-motion: the ball stops when the hand lets go (no flick inertia). */
  reducedMotion = false
  private running = false
  private disposables: { dispose: () => void }[] = []
  private params: SceneParams
  private ro: ResizeObserver
  telemetry: Telemetry = { angle: 0, rPerp: 0, model: 'loading' }

  constructor(
    private host: HTMLElement,
    params: SceneParams,
  ) {
    this.params = { ...params }
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    })
    // Touch screens draw at up to 1.5× (with MSAA that stays sharp) to spare phone GPUs.
    const coarse = window.matchMedia?.('(pointer: coarse)').matches === true
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.13
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    this.camera.position.copy(HOME_CAMERA)

    // Studio light field, turned so its key light sits where the author placed it relative to
    // the home camera. It stays fixed in the world: orbiting moves the highlights naturally.
    const env = steelStudio(this.renderer)
    this.scene.environment = env.texture
    this.scene.environmentRotation.setFromQuaternion(this.homeView)
    this.disposables.push(env)
    this.timer.connect(document)
    this.disposables.push(this.timer)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    // One finger or the left button turn the ball itself (see onPointerDown). The camera keeps
    // the right button and two fingers; the wheel and a pinch still zoom.
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    }
    this.controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE }
    this.controls.minDistance = 2.4
    this.controls.maxDistance = 9
    this.controls.addEventListener('change', () => this.renderOnce())

    // --- The ball. A plain sphere in the model's base colour holds its place while the GLB
    // loads (or if it fails); the model then takes over the same mesh and material. ---
    const placeholder = new THREE.SphereGeometry(1, 48, 32)
    this.sphere = new THREE.Mesh(
      placeholder,
      new THREE.MeshStandardMaterial({ color: 0x6f9a45, metalness: 0.88, roughness: 0.3 }),
    )
    this.body.add(this.sphere)
    this.disposables.push(placeholder, this.sphere.material)
    void this.loadModel(placeholder)

    const markerGeo = new THREE.SphereGeometry(0.045, 16, 12)
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xb4473f, toneMapped: false })
    this.disposables.push(markerGeo, markerMat)
    this.marker = new THREE.Mesh(markerGeo, markerMat)
    this.marker.position.copy(MARKER_LOCAL).multiplyScalar(1.01)
    this.body.add(this.marker)
    this.scene.add(this.body)

    // --- Trajectory of the marker in world space. ---
    const trailGeo = new THREE.BufferGeometry()
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3))
    trailGeo.setDrawRange(0, 0)
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xb4473f,
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    })
    this.trail = new THREE.Line(trailGeo, trailMat)
    this.trail.frustumCulled = false
    this.scene.add(this.trail)
    this.disposables.push(trailGeo, trailMat)

    // --- Rotation axis and coordinate axes. ---
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -1.7, 0),
      new THREE.Vector3(0, 1.7, 0),
    ])
    const axisMat = new THREE.LineDashedMaterial({
      color: 0xe4d8bd,
      dashSize: 0.08,
      gapSize: 0.06,
      toneMapped: false,
    })
    this.axisLine = new THREE.Line(axisGeo, axisMat)
    this.axisLine.computeLineDistances()
    this.scene.add(this.axisLine)
    this.disposables.push(axisGeo, axisMat)

    const axisColors: [THREE.Vector3, number][] = [
      [new THREE.Vector3(1, 0, 0), 0x8b2929],
      [new THREE.Vector3(0, 1, 0), 0xad8c55],
      [new THREE.Vector3(0, 0, 1), 0x9a917f],
    ]
    for (const [dir, color] of axisColors) {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        dir.clone().multiplyScalar(1.45),
      ])
      const m = new THREE.LineBasicMaterial({ color, toneMapped: false })
      this.axesGroup.add(new THREE.Line(g, m))
      this.disposables.push(g, m)
    }
    const grid = new THREE.PolarGridHelper(1.6, 12, 6, 64, 0x3a3630, 0x2a2722)
    grid.position.y = -1.25
    this.axesGroup.add(grid)
    ;(grid.material as THREE.Material).toneMapped = false
    this.disposables.push(grid.geometry, grid.material as THREE.Material)
    this.scene.add(this.axesGroup)

    const canvas = this.renderer.domElement
    canvas.style.cursor = 'grab'
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.apply(params, true)
  }

  private async loadModel(placeholder: THREE.BufferGeometry) {
    try {
      const data = await takeSteelBall()
      if (this.disposed) return
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const { scene } = await loader.parseAsync(data, '')
      const mesh = scene.getObjectByName('SteelBall')
      if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial))
        throw new Error('Expected the SteelBall mesh with its PBR material')
      const geometry = mesh.geometry as THREE.BufferGeometry
      const material = mesh.material
      // Colour, normals and the wear map (glTF packs roughness and metalness in one texture,
      // so the loader hands the same object to both slots: count it once).
      const textures = [
        ...new Set(
          [material.map, material.normalMap, material.roughnessMap, material.metalnessMap].filter(
            (t) => t !== null,
          ),
        ),
      ]
      if (this.disposed) {
        geometry.dispose()
        material.dispose()
        for (const t of textures) t.dispose()
        return
      }
      // Rotate about the geometric centre: the file is authored centred, but re-centre on the
      // bounding box anyway so a re-export can never make the ball wobble on its axis.
      geometry.computeBoundingBox()
      const centre = geometry.boundingBox!.getCenter(new THREE.Vector3())
      if (centre.lengthSq() > 1e-10) geometry.translate(-centre.x, -centre.y, -centre.z)
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy()
      for (const t of textures) {
        t.anisotropy = Math.min(8, maxAniso)
        t.needsUpdate = true
      }
      // Swap into the existing mesh, keep the file's material as is (colour, maps, PBR values).
      const old = this.sphere.material
      material.wireframe = this.params.wireframe
      this.sphere.geometry = geometry
      this.sphere.material = material
      // Display pose only: the body frame, the marker and the telemetry are unchanged.
      this.sphere.quaternion
        .copy(this.homeView)
        .multiply(new THREE.Quaternion().setFromEuler(MODEL_POSE))
      old.dispose()
      placeholder.dispose()
      this.disposables.push(geometry, material, ...textures)
      // Upload the 3k texture now rather than stalling the first animated frame.
      this.renderer.compile(this.scene, this.camera)
      for (const t of textures) this.renderer.initTexture(t)
      this.telemetry.model = 'ready'
      this.renderOnce()
    } catch (error) {
      if (this.disposed) return
      this.telemetry.model = 'error'
      console.error('Steel ball model failed to load; showing a plain sphere instead.', error)
    }
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderOnce()
  }

  apply(p: SceneParams, force = false) {
    const prev = this.params
    this.params = { ...p }
    if (force || prev.axis !== p.axis) {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXES[p.axis])
      this.axisLine.quaternion.copy(q)
      this.clearTrail()
    }
    this.sphere.material.wireframe = p.wireframe
    this.axesGroup.visible = p.showAxes
    this.axisLine.visible = p.showAxes
    this.trail.visible = p.showTrail
    this.marker.visible = p.showTrail // the marked point belongs to its trajectory
    this.updateTelemetry()
    this.renderOnce()
  }

  clearTrail() {
    this.trailCount = 0
    this.trail.geometry.setDrawRange(0, 0)
  }

  // --- Direct manipulation: a virtual trackball centred on the ball's image. The point under the
  // pointer stays under it, so the axis is whatever the gesture implies: dragging across the
  // face turns the ball about an axis in the screen plane, circling near the rim turns it about
  // the line of sight. Both keep the ball's centre fixed. ---

  /** Pointer position → unit vector on the trackball, in camera space (Holroyd's sheet). */
  private trackball(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const toPx = (v: THREE.Vector3) =>
      new THREE.Vector2(
        rect.left + ((v.x + 1) / 2) * rect.width,
        rect.top + ((1 - v.y) / 2) * rect.height,
      )
    const centre = toPx(new THREE.Vector3().project(this.camera))
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion)
    const radius = Math.max(24, toPx(right.project(this.camera)).distanceTo(centre))
    const x = (clientX - centre.x) / radius
    const y = -(clientY - centre.y) / radius
    const d2 = x * x + y * y
    const z = d2 <= 0.5 ? Math.sqrt(1 - d2) : 0.5 / Math.sqrt(d2)
    return new THREE.Vector3(x, y, z).normalize()
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.add(e.pointerId)
    if (this.pointers.size > 1) {
      // A second finger hands over to the camera: the ball keeps no speed from the hand.
      this.drag = null
      this.flick.set(0, 0, 0)
      this.renderer.domElement.style.cursor = 'grab'
      return
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    this.renderer.domElement.setPointerCapture(e.pointerId)
    this.renderer.domElement.style.cursor = 'grabbing'
    this.flick.set(0, 0, 0)
    this.drag = { id: e.pointerId, last: this.trackball(e.clientX, e.clientY), time: e.timeStamp }
  }

  private onPointerMove = (e: PointerEvent) => {
    const drag = this.drag
    if (!drag || e.pointerId !== drag.id) return
    const next = this.trackball(e.clientX, e.clientY)
    // Camera-space turn from the last point to this one, carried into world space.
    const turn = new THREE.Quaternion().setFromUnitVectors(drag.last, next)
    const cam = this.camera.quaternion
    turn.premultiply(cam).multiply(cam.clone().invert())
    this.body.quaternion.premultiply(turn).normalize()
    // Track the hand's angular velocity so a flick can carry on after release.
    const dt = Math.max(1e-3, (e.timeStamp - drag.time) / 1000)
    const angle = 2 * Math.acos(Math.min(1, Math.abs(turn.w)))
    if (angle > 1e-6) {
      const axis = new THREE.Vector3(turn.x, turn.y, turn.z).normalize()
      if (turn.w < 0) axis.negate()
      this.flick.lerp(axis.multiplyScalar(angle / dt), 0.5)
    }
    drag.last = next
    drag.time = e.timeStamp
    this.pushTrail()
    this.updateTelemetry()
    this.renderOnce()
  }

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    const drag = this.drag
    if (!drag || e.pointerId !== drag.id) return
    // A hand that stopped before letting go leaves the ball still.
    if (this.reducedMotion || e.type === 'pointercancel' || e.timeStamp - drag.time > 80)
      this.flick.set(0, 0, 0)
    if (this.flick.length() > FLICK_MAX) this.flick.setLength(FLICK_MAX)
    this.drag = null
    this.renderer.domElement.style.cursor = 'grab'
  }

  /** Back to the initial orientation and camera. */
  reset() {
    this.flick.set(0, 0, 0)
    this.body.quaternion.identity()
    this.telemetry.angle = 0
    this.camera.position.copy(HOME_CAMERA)
    this.controls.target.set(0, 0, 0)
    this.controls.update()
    this.clearTrail()
    this.updateTelemetry()
    this.renderOnce()
  }

  setRunning(on: boolean) {
    if (on === this.running) return
    this.running = on
    if (on) {
      this.timer.reset()
      this.loop()
    } else cancelAnimationFrame(this.raf)
  }

  private loop = () => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(0.05, this.timer.update().getDelta())
    let moved = false
    if (!this.drag && this.flick.lengthSq() > 1e-6) {
      const speed = this.flick.length()
      const q = new THREE.Quaternion().setFromAxisAngle(
        this.flick.clone().divideScalar(speed),
        speed * dt,
      )
      this.body.quaternion.premultiply(q)
      this.flick.multiplyScalar(Math.exp(-FLICK_DAMPING * dt))
      if (this.flick.lengthSq() < 0.0025) this.flick.set(0, 0, 0)
      moved = true
    }
    if (!this.drag && !this.params.paused && this.params.omega > 0) {
      const dAngle = this.params.omega * this.params.direction * dt
      const q = new THREE.Quaternion().setFromAxisAngle(AXES[this.params.axis], dAngle)
      this.body.quaternion.premultiply(q)
      this.telemetry.angle += Math.abs(dAngle)
      moved = true
    }
    if (moved) this.pushTrail()
    const cameraMoved = this.controls.update()
    // A paused, untouched ball costs nothing: skip frames in which nothing changed.
    if (!moved && !cameraMoved && !this.dirty) return
    this.dirty = false
    this.updateTelemetry()
    this.renderer.render(this.scene, this.camera)
  }

  private pushTrail() {
    const p = MARKER_LOCAL.clone().multiplyScalar(1.012).applyQuaternion(this.body.quaternion)
    if (this.trailCount < TRAIL) {
      this.trailPositions.set([p.x, p.y, p.z], this.trailCount * 3)
      this.trailCount++
    } else {
      this.trailPositions.copyWithin(0, 3)
      this.trailPositions.set([p.x, p.y, p.z], (TRAIL - 1) * 3)
    }
    const attr = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute
    attr.needsUpdate = true
    this.trail.geometry.setDrawRange(0, this.trailCount)
  }

  private updateTelemetry() {
    const p = MARKER_LOCAL.clone().applyQuaternion(this.body.quaternion)
    const axis = AXES[this.params.axis]
    this.telemetry.rPerp = p
      .clone()
      .sub(axis.clone().multiplyScalar(p.dot(axis)))
      .length()
  }

  renderOnce() {
    if (this.running) this.dirty = true
    else this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    this.setRunning(false)
    this.ro.disconnect()
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.controls.dispose()
    for (const d of this.disposables) d.dispose()
    this.scene.environment = null
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
