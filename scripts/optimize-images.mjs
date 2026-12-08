// Converts full-size originals in assets-src/ to web-sized WebP files in public/assets/.
// Originals are kept out of public/ so they never ship. Run: node scripts/optimize-images.mjs
import { readdirSync, mkdirSync, statSync } from 'node:fs'
import { join, relative, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const src = join(root, 'assets-src')
const out = join(root, 'public', 'assets')

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (/\.(jpe?g|png|tiff?)$/i.test(name)) yield p
  }
}

for (const file of walk(src)) {
  const rel = relative(src, file)
  const target = join(out, rel.slice(0, -extname(rel).length) + '.webp')
  mkdirSync(dirname(target), { recursive: true })
  const info = await sharp(file)
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 74, effort: 5 })
    .toFile(target)
  console.log(
    `${rel} -> ${relative(root, target)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)} KB`,
  )
}
