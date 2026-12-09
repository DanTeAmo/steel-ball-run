// Packs the Steel Ball GLB for the web, in two variants:
//   steel-ball.glb         full-size textures (desktop)
//   steel-ball-mobile.glb  colour and wear maps at 2/3 size (small touch screens)
// Geometry: vertices renumbered for locality (same triangles, same vertex data), then
// EXT_meshopt_compression, which is lossless (both steps are checked below). Textures: the colour atlas and the
// roughness/metalness wear map become high-quality WebP (PSNR is printed and must stay
// above MIN_PSNR); the tiling normal map is random noise, so it stays lossless.
// Run: node scripts/pack-steel-ball.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { MeshoptDecoder } from 'meshoptimizer/decoder'

const root = fileURLToPath(new URL('..', import.meta.url))
const input = join(root, 'assets-src/models/steel-ball/steel-ball.glb')
const outDir = join(root, 'public/assets/models/steel-ball')
const QUALITY = 95
const MIN_PSNR = 44

const VARIANTS = [
  { file: 'steel-ball.glb', scale: 1 },
  { file: 'steel-ball-mobile.glb', scale: 2 / 3 },
]

const glb = readFileSync(input)
if (glb.toString('latin1', 0, 4) !== 'glTF' || glb.readUInt32LE(4) !== 2)
  throw new Error('not glTF 2')
const jsonLen = glb.readUInt32LE(12)
const source = JSON.parse(glb.toString('utf8', 20, 20 + jsonLen))
const binStart = 20 + jsonLen + 8
const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen))
const viewBytes = (view) =>
  bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)

await MeshoptEncoder.ready
await MeshoptDecoder.ready

async function psnr(a, b) {
  const x = await sharp(a).raw().toBuffer({ resolveWithObject: true })
  const y = await sharp(b)
    .resize(x.info.width, x.info.height)
    .raw()
    .toBuffer({ resolveWithObject: true })
  const n = x.info.width * x.info.height
  let se = 0
  for (let p = 0; p < n; p++)
    for (let c = 0; c < x.info.channels; c++) {
      const d =
        x.data[p * x.info.channels + c] -
        y.data[p * y.info.channels + Math.min(c, y.info.channels - 1)]
      se += d * d
    }
  return 10 * Math.log10((255 * 255) / (se / (n * x.info.channels)))
}

/**
 * Vertex-cache and fetch order: the same triangles over the same vertices, renumbered so the
 * codec sees coherent runs. Returns the reordered bytes of every geometry view.
 */
function reorderGeometry() {
  const prim = source.meshes[0].primitives[0]
  const idxAcc = source.accessors[prim.indices]
  const idxView = viewBytes(source.bufferViews[idxAcc.bufferView])
  const oldIdx = Uint32Array.from(
    new Uint16Array(idxView.buffer.slice(idxView.byteOffset, idxView.byteOffset + idxView.length)),
  )
  const newIdx = oldIdx.slice()
  const [remap, unique] = MeshoptEncoder.reorderMesh(newIdx, true, true)
  const vertexCount = source.accessors[prim.attributes.POSITION].count
  if (unique !== vertexCount) throw new Error('unreferenced vertices')
  const key = (a, t, map) => {
    const c = [a[t], a[t + 1], a[t + 2]].map((x) => (map ? map[x] : x))
    const k = c.indexOf(Math.min(...c))
    return `${c[k]},${c[(k + 1) % 3]},${c[(k + 2) % 3]}`
  }
  const before = []
  const after = []
  for (let t = 0; t < oldIdx.length; t += 3) {
    before.push(key(oldIdx, t, remap))
    after.push(key(newIdx, t))
  }
  if (before.sort().join(';') !== after.sort().join(';'))
    throw new Error('reorder changed the mesh')
  const out = new Map()
  for (const accIndex of Object.values(prim.attributes)) {
    const acc = source.accessors[accIndex]
    const raw = viewBytes(source.bufferViews[acc.bufferView])
    const stride = raw.length / acc.count
    const moved = Buffer.alloc(raw.length)
    for (let i = 0; i < acc.count; i++)
      raw.copy(moved, remap[i] * stride, i * stride, (i + 1) * stride)
    out.set(acc.bufferView, moved)
  }
  out.set(idxAcc.bufferView, Buffer.from(Uint16Array.from(newIdx).buffer))
  return out
}
const reordered = reorderGeometry()

/** Which images are which: read from the material, not from their order in the file. */
const material = source.materials[0]
const imageOf = (texInfo) => source.textures[texInfo.index].source
const NORMAL = imageOf(material.normalTexture)

async function encodeImage(i, png, scale) {
  const meta = await sharp(png).metadata()
  if (i === NORMAL) {
    // Tiling noise: keep it exact at every size.
    const webp = await sharp(png).webp({ lossless: true, effort: 6 }).toBuffer()
    const a = await sharp(png).raw().toBuffer()
    const b = await sharp(webp).raw().toBuffer()
    if (!a.equals(b)) throw new Error('normal map changed in lossless WebP')
    return { webp, note: `${meta.width}×${meta.height} lossless` }
  }
  const width = Math.round(meta.width * scale)
  const height = Math.round(meta.height * scale)
  let pipe = sharp(png)
  if (scale !== 1) pipe = pipe.resize(width, height, { kernel: 'lanczos3' })
  const webp = await pipe.webp({ quality: QUALITY, effort: 6, smartSubsample: true }).toBuffer()
  const reference = scale === 1 ? png : await sharp(png).resize(width, height).png().toBuffer()
  const db = await psnr(reference, webp)
  if (db < MIN_PSNR) throw new Error(`image ${i}: PSNR ${db.toFixed(1)} dB below ${MIN_PSNR}`)
  return { webp, note: `${width}×${height} q${QUALITY}, PSNR ${db.toFixed(1)} dB` }
}

function chunk(type, payload, padByte) {
  const pad = -payload.length & 3
  const head = Buffer.alloc(8)
  head.writeUInt32LE(payload.length + pad, 0)
  head.write(type, 4, 'latin1')
  return Buffer.concat([head, payload, Buffer.alloc(pad, padByte)])
}

mkdirSync(outDir, { recursive: true })
for (const variant of VARIANTS) {
  const doc = structuredClone(source)
  const imageViews = new Map(doc.images.map((im, i) => [im.bufferView, i]))
  // Stride and count of every geometry view, from the accessors that read it.
  const geometry = new Map()
  for (const acc of doc.accessors) {
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type]
    const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType]
    if (acc.byteOffset) throw new Error('interleaved accessors are not expected')
    geometry.set(acc.bufferView, { stride: size * bytes, count: acc.count })
  }

  const parts = []
  let offset = 0
  let fallbackOffset = 0
  const push = (bytes) => {
    const pad = -offset & 3
    if (pad) parts.push(Buffer.alloc(pad))
    offset += pad
    const at = offset
    parts.push(bytes)
    offset += bytes.length
    return at
  }
  for (const [v, view] of doc.bufferViews.entries()) {
    const raw = viewBytes(source.bufferViews[v])
    if (imageViews.has(v)) {
      const i = imageViews.get(v)
      const { webp, note } = await encodeImage(i, raw, variant.scale)
      console.log(`${variant.file} image ${i}: ${note}, ${raw.length} → ${webp.length}`)
      view.byteOffset = push(webp)
      view.byteLength = webp.length
      doc.images[i].mimeType = 'image/webp'
      continue
    }
    const g = geometry.get(v)
    const plain = reordered.get(v)
    const isIndex = view.target === 34963
    const mode = isIndex ? 'TRIANGLES' : 'ATTRIBUTES'
    const stride = g.stride
    const encoded = Buffer.from(
      MeshoptEncoder.encodeGltfBuffer(new Uint8Array(plain), g.count, stride, mode),
    )
    // Lossless check: decode and compare with the original bytes.
    const back = new Uint8Array(g.count * stride)
    MeshoptDecoder.decodeGltfBuffer(back, g.count, stride, encoded, mode)
    if (isIndex) {
      // The index codec may rotate a triangle's corners; the triangles themselves must match.
      const tris = (u8) => {
        const a = new Uint16Array(u8.buffer, u8.byteOffset, u8.length / 2)
        const out = []
        for (let t = 0; t < a.length; t += 3) {
          const c = [a[t], a[t + 1], a[t + 2]]
          const k = c.indexOf(Math.min(...c))
          out.push(`${c[k]},${c[(k + 1) % 3]},${c[(k + 2) % 3]}`)
        }
        return out.join(';')
      }
      if (tris(back) !== tris(new Uint8Array(plain))) throw new Error('index buffer changed')
    } else if (!Buffer.from(back).equals(plain)) throw new Error(`view ${v} changed`)
    const at = push(encoded)
    view.extensions = {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: at,
        byteLength: encoded.length,
        byteStride: stride,
        count: g.count,
        mode,
      },
    }
    // The plain view now points into an empty fallback buffer that is never fetched.
    view.buffer = 1
    view.byteOffset = fallbackOffset
    view.byteLength = raw.length
    if (!isIndex) view.byteStride = stride
    fallbackOffset += (raw.length + 3) & ~3
  }
  const newBin = Buffer.concat(parts)
  doc.buffers = [
    { byteLength: newBin.length },
    { byteLength: fallbackOffset, extensions: { EXT_meshopt_compression: { fallback: true } } },
  ]
  for (const texture of doc.textures) {
    texture.extensions = { EXT_texture_webp: { source: texture.source } }
    delete texture.source
  }
  const required = ['EXT_texture_webp', 'EXT_meshopt_compression']
  doc.extensionsUsed = [...new Set([...(doc.extensionsUsed ?? []), ...required])]
  doc.extensionsRequired = [...new Set([...(doc.extensionsRequired ?? []), ...required])]

  const body = Buffer.concat([
    chunk('JSON', Buffer.from(JSON.stringify(doc)), 0x20),
    chunk('BIN\0', newBin, 0),
  ])
  const header = Buffer.alloc(12)
  header.write('glTF', 0, 'latin1')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + body.length, 8)
  writeFileSync(join(outDir, variant.file), Buffer.concat([header, body]))
  console.log(`${variant.file}: ${glb.length} → ${12 + body.length} bytes`)
}
