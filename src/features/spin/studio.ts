import * as THREE from 'three'

type Lobe = [axis: THREE.Vector3, width: number, color: [number, number, number]]

/**
 * Studio light field supplied with the Steel Ball model (assets-src/models/steel-ball, studio.js):
 * a neutral room, a warm photographic key and broad cool bounce cards. The values are the
 * model author's; only the storage changed. Half floats keep it filterable on mobile GPUs,
 * and it is baked once through PMREM so the equirect source can be freed straight away.
 */
export function steelStudio(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const w = 512
  const h = 256
  const pixels = new Uint16Array(w * h * 4)
  const lobes: Lobe[] = (
    [
      [[-0.48, 0.32, 0.81], 0.042, [150, 120, 110]],
      [[-0.48, 0.32, 0.81], 0.135, [7, 4.9, 1.5]],
      [[-0.48, 0.32, 0.81], 0.36, [1.85, 1.39, 0.48]],
      [[0.83, -0.48, 0.12], 0.54, [0.34, 0.42, 0.5]],
      [[-0.87, -0.27, -0.41], 0.38, [0.65, 0.83, 0.96]],
      [[0.23, 0.72, -0.68], 0.26, [0.86, 0.97, 1.12]],
      [[0.1, -0.91, -0.25], 0.46, [0.33, 0.39, 0.48]],
    ] as const
  ).map(([axis, width, color]) => [
    new THREE.Vector3(...axis).normalize(),
    width,
    [color[0], color[1], color[2]],
  ])
  const d = new THREE.Vector3()
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = ((x + 0.5) / w - 0.5) * 2 * Math.PI
      const b = ((y + 0.5) / h - 0.5) * Math.PI
      d.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b))
      let r = 0.045
      let g = 0.093
      let bl = 0.086
      for (const [axis, width, color] of lobes) {
        const f = Math.exp((d.dot(axis) - 1) / (width * width))
        r += color[0] * f
        g += color[1] * f
        bl += color[2] * f
      }
      const bounce = (1 - Math.tanh((d.y + 0.53 + 0.11 * d.x) * 29)) * 0.5
      const i = 4 * (y * w + x)
      pixels[i] = THREE.DataUtils.toHalfFloat(r + 0.12 * bounce)
      pixels[i + 1] = THREE.DataUtils.toHalfFloat(g + 0.13 * bounce)
      pixels[i + 2] = THREE.DataUtils.toHalfFloat(bl + 0.16 * bounce)
      pixels[i + 3] = THREE.DataUtils.toHalfFloat(1)
    }
  const source = new THREE.DataTexture(pixels, w, h, THREE.RGBAFormat, THREE.HalfFloatType)
  source.mapping = THREE.EquirectangularReflectionMapping
  source.colorSpace = THREE.LinearSRGBColorSpace
  source.minFilter = THREE.LinearFilter
  source.magFilter = THREE.LinearFilter
  source.needsUpdate = true
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromEquirectangular(source)
  source.dispose()
  pmrem.dispose()
  return target
}
