// Card-size copies of the dossier portraits: public/assets/characters/<name>.webp →
// <name>-480.webp (480 px wide). Same artwork, only resized; the originals stay hand-prepared
// (see CLAUDE.md). Run after adding or replacing a portrait.
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dir = fileURLToPath(new URL('../public/assets/characters/', import.meta.url))
const characters = JSON.parse(
  (await import('node:fs')).readFileSync(
    new URL('../src/data/characters.json', import.meta.url),
    'utf8',
  ),
)
const portraits = new Set(
  characters
    .map((c) => c.portrait)
    .filter(Boolean)
    .map((p) => p.split('/').pop()),
)
for (const f of readdirSync(dir)) {
  if (!portraits.has(f)) continue
  const out = f.replace(/\.webp$/, '-480.webp')
  const info = await sharp(dir + f)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(dir + out)
  console.log(`${out}: ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} kB`)
}
