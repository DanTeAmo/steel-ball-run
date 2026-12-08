import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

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

export interface Telemetry {
  angle: number // total rotation, rad
  rPerp: number // marker's distance from the axis (sphere radius = 1)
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
  private sphereMat: THREE.MeshStandardMaterial
  private trail: THREE.Line
  private trailPositions = new Float32Array(TRAIL * 3)
  private trailCount = 0
  private axisLine: THREE.Line
  private axesGroup = new THREE.Group()
  private marker: THREE.Mesh
  private clock = new THREE.Clock()
  private raf = 0
  private running = false
  private disposables: { dispose: () => void }[] = []
  private params: SceneParams
  private ro: ResizeObserver
  telemetry: Telemetry = { angle: 0, rPerp: 0 }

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    this.camera.position.set(2.6, 1.7, 3.4)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environment = env
    this.disposables.push(env, pmrem)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 2.4
    this.controls.maxDistance = 9
    this.controls.addEventListener('change', () => this.renderOnce())

    // --- The ball: a faceted steel sphere with engraved meridians and a gilt equator. ---
    const sphereGeo = new THREE.IcosahedronGeometry(1, 5)
    this.sphereMat = new THREE.MeshStandardMaterial({
      color: 0xb8b1a2,
      metalness: 0.9,
      roughness: 0.38,
      flatShading: false,
    })
    const sphere = new THREE.Mesh(sphereGeo, this.sphereMat)
    this.body.add(sphere)
    this.disposables.push(sphereGeo, this.sphereMat)

    const engraving = new THREE.LineBasicMaterial({
      color: 0x2a2722,
      transparent: true,
      opacity: 0.55,
    })
    const gilt = new THREE.LineBasicMaterial({ color: 0xad8c55 })
    this.disposables.push(engraving, gilt)
    const ring = (r: number, y: number, mat: THREE.Material, rotX = 0, rotZ = 0) => {
      const pts = Array.from({ length: 129 }, (_, i) => {
        const a = (i / 128) * Math.PI * 2
        return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      })
      const g = new THREE.BufferGeometry().setFromPoints(pts)
      this.disposables.push(g)
      const l = new THREE.Line(g, mat)
      l.rotation.set(rotX, 0, rotZ)
      this.body.add(l)
    }
    const R = 1.004
    ring(R, 0, gilt) // equator
    for (const lat of [-60, -30, 30, 60]) {
      const phi = THREE.MathUtils.degToRad(lat)
      ring(R * Math.cos(phi), R * Math.sin(phi), engraving)
    }
    for (let k = 0; k < 6; k++) ring(R, 0, engraving, Math.PI / 2, (k * Math.PI) / 6) // meridians

    const markerGeo = new THREE.SphereGeometry(0.045, 16, 12)
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xb4473f })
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
    const axisMat = new THREE.LineDashedMaterial({ color: 0xe4d8bd, dashSize: 0.08, gapSize: 0.06 })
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
      const m = new THREE.LineBasicMaterial({ color })
      this.axesGroup.add(new THREE.Line(g, m))
      this.disposables.push(g, m)
    }
    const grid = new THREE.PolarGridHelper(1.6, 12, 6, 64, 0x3a3630, 0x2a2722)
    grid.position.y = -1.25
    this.axesGroup.add(grid)
    this.disposables.push(grid.geometry, grid.material as THREE.Material)
    this.scene.add(this.axesGroup)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.apply(params, true)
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
    this.sphereMat.wireframe = p.wireframe
    this.axesGroup.visible = p.showAxes
    this.axisLine.visible = p.showAxes
    this.trail.visible = p.showTrail
    this.updateTelemetry()
    this.renderOnce()
  }

  clearTrail() {
    this.trailCount = 0
    this.trail.geometry.setDrawRange(0, 0)
  }

  /** Back to the initial orientation and camera. */
  reset() {
    this.body.quaternion.identity()
    this.telemetry.angle = 0
    this.camera.position.set(2.6, 1.7, 3.4)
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
      this.clock.getDelta()
      this.loop()
    } else cancelAnimationFrame(this.raf)
  }

  private loop = () => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(0.05, this.clock.getDelta())
    if (!this.params.paused && this.params.omega > 0) {
      const dAngle = this.params.omega * this.params.direction * dt
      const q = new THREE.Quaternion().setFromAxisAngle(AXES[this.params.axis], dAngle)
      this.body.quaternion.premultiply(q)
      this.telemetry.angle += Math.abs(dAngle)
      this.pushTrail()
    }
    this.controls.update()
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
    if (!this.running) this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.setRunning(false)
    this.ro.disconnect()
    this.controls.dispose()
    for (const d of this.disposables) d.dispose()
    this.scene.environment = null
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
