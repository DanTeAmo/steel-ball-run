// Validates src/data before a build. Node >= 22.18 strips TypeScript types natively.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateArchive } from '../src/data/validate.ts'

const read = (p) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../src/data/${p}`, import.meta.url)), 'utf8'))

const errors = validateArchive({
  sources: read('sources.json'),
  characters: read('characters.json'),
  abilities: read('abilities.json'),
  stages: read('race-stages.json'),
  events: read('events.json'),
  relationships: read('relationships.json'),
  experiments: read('experiments.json'),
  locations: read('geo/locations.geojson'),
})

// Asset register (SR-4): every deployed file under public/assets is credited in assets.json, and
// every published literal path exists with the exact case. Smaller portrait copies (-480, -800)
// (scripts/portrait-variants.mjs) are credited through their original.
const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )
const pattern = (path) =>
  new RegExp(
    '^' +
      path
        .replace(/[.+^$()|[\]\\]/g, '\\$&')
        .replace(/\{([^}]*)\}/g, (_, alts) => `(?:${alts.split(',').join('|')})`)
        .replace(/\*/g, '[^/]*') +
      '$',
  )
const assets = read('assets.json').filter((a) => !/^https?:/.test(a.path))
for (const a of assets) {
  if (!a.source?.trim()) errors.push(`asset ${a.id}: no source`)
  if (/[*{]/.test(a.path) || a.published === false) continue
  const parts = a.path.split('/')
  const dir = join(publicDir, ...parts.slice(0, -1))
  if (!existsSync(dir) || !readdirSync(dir).includes(parts.at(-1)))
    errors.push(`asset ${a.id}: ${a.path} is not in public/ (or set "published": false)`)
}
const res = assets.map((a) => pattern(a.path))
for (const f of walk(join(publicDir, 'assets'))) {
  const rel = relative(publicDir, f).split(sep).join('/')
  if (!res.some((r) => r.test(rel) || r.test(rel.replace(/-(480|800)\.webp$/, '.webp'))))
    errors.push(`public/${rel}: deployed but not recorded in assets.json`)
}

if (errors.length) {
  console.error(`Archive data: ${errors.length} problem(s)`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log('Archive data: all records valid.')
