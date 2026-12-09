/**
 * Gyro's steel ball model (see ASSETS.md). Kept free of Three.js so the experiment can start
 * downloading it at the same time as the Three.js chunk instead of after it.
 */
const BASE = `${import.meta.env.BASE_URL}assets/models/steel-ball/`

/** Small touch screens get the variant with 2/3-size textures: a third of the bytes and VRAM. */
export function steelBallUrl(): string {
  const small =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches === true &&
    Math.min(window.screen.width, window.screen.height) < 768
  return BASE + (small ? 'steel-ball-mobile.glb' : 'steel-ball.glb')
}

let pending: Promise<ArrayBuffer> | null = null

/** Starts the download once; repeated calls share it. */
export function prefetchSteelBall(): Promise<ArrayBuffer> {
  pending ??= fetch(steelBallUrl()).then((r) => {
    if (!r.ok) throw new Error(`steel ball: HTTP ${r.status}`)
    return r.arrayBuffer()
  })
  // Keep a rejected download from being cached for the next visit.
  pending.catch(() => (pending = null))
  return pending
}

/** Hands the bytes over and forgets them, so a parsed model is not held twice in memory. */
export function takeSteelBall(): Promise<ArrayBuffer> {
  const p = prefetchSteelBall()
  pending = null
  return p
}
