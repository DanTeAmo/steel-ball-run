/** Camera for a flat image map: screen = sheet * s + t. */
export interface View {
  s: number
  tx: number
  ty: number
}

/** Rescale to `s`, keeping the sheet point under screen point (mx, my) where it is. */
export function zoomAround(v: View, mx: number, my: number, s: number): View {
  return { s, tx: mx - ((mx - v.tx) / v.s) * s, ty: my - ((my - v.ty) / v.s) * s }
}

/** Two-finger state: midpoint (screen px, relative to the map box) and finger distance. */
export interface Pinch {
  x: number
  y: number
  d: number
}

/**
 * View during a pinch that started at `start` with view `v0`: scales by the change in finger
 * distance and keeps the sheet point that was under the starting midpoint under the current one,
 * so zooming and two-finger panning happen together. Clamping is left to the caller.
 */
export function pinchView(v0: View, start: Pinch, now: Pinch): View {
  const s = start.d > 0 ? v0.s * (now.d / start.d) : v0.s
  const wx = (start.x - v0.tx) / v0.s
  const wy = (start.y - v0.ty) / v0.s
  return { s, tx: now.x - wx * s, ty: now.y - wy * s }
}
