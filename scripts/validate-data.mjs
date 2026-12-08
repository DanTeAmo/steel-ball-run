// Validates src/data before a build. Node >= 22.18 strips TypeScript types natively.
import { readFileSync } from 'node:fs'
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

if (errors.length) {
  console.error(`Archive data: ${errors.length} problem(s)`)
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log('Archive data: all records valid.')
