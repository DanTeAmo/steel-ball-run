// Repacks the Steel Ball GLB for the web: every embedded PNG becomes a lossless WebP
// (EXT_texture_webp). Geometry, materials and accessors are copied byte for byte, and each
// image is decoded again and compared pixel by pixel before the file is written.
// Run: node scripts/pack-steel-ball.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const input = join(root, 'assets-src/models/steel-ball/steel-ball.glb')
const output = join(root, 'public/assets/models/steel-ball/steel-ball.glb')

const glb = readFileSync(input)
if (glb.toString('latin1', 0, 4) !== 'glTF' || glb.readUInt32LE(4) !== 2)
  throw new Error('not glTF 2')
const jsonLen = glb.readUInt32LE(12)
const doc = JSON.parse(glb.toString('utf8', 20, 20 + jsonLen))
const binStart = 20 + jsonLen + 8
const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen))

async function pixels(buf) {
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
  return { data, info }
}

// Encode the replacement images first.
const replaced = new Map()
for (const [i, image] of doc.images.entries()) {
  if (image.mimeType !== 'image/png') continue
  const view = doc.bufferViews[image.bufferView]
  const png = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
  const webp = await sharp(png).webp({ lossless: true, effort: 6 }).toBuffer()
  const a = await pixels(png)
  const b = await pixels(webp)
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) throw new Error('size')
  for (let p = 0; p < a.info.width * a.info.height; p++)
    for (let c = 0; c < Math.max(a.info.channels, b.info.channels); c++) {
      const va = a.data[p * a.info.channels + Math.min(c, a.info.channels - 1)]
      const vb = b.data[p * b.info.channels + Math.min(c, b.info.channels - 1)]
      if (va !== vb) throw new Error(`image ${i}: pixel ${p} differs after WebP encoding`)
    }
  replaced.set(image.bufferView, webp)
  console.log(
    `image ${i}: ${a.info.width}×${a.info.height} PNG ${png.length} → WebP ${webp.length} (identical)`,
  )
}

// Rebuild the binary chunk with the same view order and 4-byte alignment.
const parts = []
let offset = 0
for (const [v, view] of doc.bufferViews.entries()) {
  const bytes =
    replaced.get(v) ?? bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
  const pad = -offset & 3
  if (pad) parts.push(Buffer.alloc(pad))
  offset += pad
  view.byteOffset = offset
  view.byteLength = bytes.length
  parts.push(bytes)
  offset += bytes.length
}
const newBin = Buffer.concat(parts)
doc.buffers = [{ byteLength: newBin.length }]
for (const image of doc.images) if (replaced.has(image.bufferView)) image.mimeType = 'image/webp'
for (const texture of doc.textures) {
  if (doc.images[texture.source].mimeType !== 'image/webp') continue
  texture.extensions = { EXT_texture_webp: { source: texture.source } }
  delete texture.source
}
doc.extensionsUsed = [...new Set([...(doc.extensionsUsed ?? []), 'EXT_texture_webp'])]
doc.extensionsRequired = [...new Set([...(doc.extensionsRequired ?? []), 'EXT_texture_webp'])]

function chunk(type, payload, padByte) {
  const pad = -payload.length & 3
  const head = Buffer.alloc(8)
  head.writeUInt32LE(payload.length + pad, 0)
  head.write(type, 4, 'latin1')
  return Buffer.concat([head, payload, Buffer.alloc(pad, padByte)])
}
const body = Buffer.concat([
  chunk('JSON', Buffer.from(JSON.stringify(doc)), 0x20),
  chunk('BIN\0', newBin, 0),
])
const header = Buffer.alloc(12)
header.write('glTF', 0, 'latin1')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(12 + body.length, 8)
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, Buffer.concat([header, body]))
console.log(`${output}: ${glb.length} → ${12 + body.length} bytes`)
