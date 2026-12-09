// Finds gated text whose own chapter is earlier than terms it mentions (data-level spoiler).
import fs from 'node:fs'
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const chars = J('src/data/characters.json'), abil = J('src/data/abilities.json'), ev = J('src/data/events.json')
const rel = J('src/data/relationships.json'), st = J('src/data/race-stages.json')
const geo = J('src/data/geo/locations.geojson').features.map((f) => f.properties)
const terms = [
  ...chars.map((c) => [c.name.split(' ')[0] === 'Funny' ? 'Valentine' : c.name.split(' ')[0], c.firstChapter]),
  ...abil.filter((a) => a.id !== 'spin').map((a) => [a.name, a.chapter]),
  ['Love Train', 77], ['ACT2', 43], ['ACT3', 59], ['ACT4', 85], ['Golden Spin', 43], ['Corpse', 20],
  ["Corpse's host", 71], ['killed', 75], ['kills', 75], ['parallel', 61], ['Ferdinand', 28],
  ['Scarlet', 48], ['Hot Pants', 32], ['Sloop John B', 91], ['Norisuke', 40], ['Sandman', 12],
  ...geo.filter((g) => g.id !== 'trinity-church' && g.id !== 'san-diego').map((g) => [g.name, g.chapter]),
]
const items = []
const push = (where, chapter, text) => text && items.push({ where, chapter, text })
for (const c of chars) {
  for (const [k, v] of Object.entries(c)) if (Array.isArray(v)) v.forEach((x, i) => x && typeof x === 'object' && 'chapter' in x && push(`characters ${c.id}.${k}[${i}]`, x.chapter, x.text ?? x.name))
}
for (const a of abil) { push(`abilities ${a.id}.description`, a.chapter, a.description); for (const [k, v] of Object.entries(a)) if (Array.isArray(v)) v.forEach((x, i) => x && typeof x === 'object' && 'chapter' in x && push(`abilities ${a.id}.${k}[${i}]`, x.chapter, (x.name ?? '') + ' ' + (x.text ?? ''))) }
for (const e of ev) push(`events ${e.id}.summary`, e.chapter, e.title + ' ' + e.summary)
for (const r of rel) push(`relationships ${r.id}`, r.chapter, r.label + ' ' + r.description)
for (const s of st) s.summary.forEach((p, i) => push(`stages ${s.id}.summary[${i}]`, p.chapter, p.text))
for (const it of items) for (const [t, ch] of terms) if (ch > it.chapter && it.text.includes(t)) console.log(`${it.where} (gate ch${it.chapter}) mentions "${t}" (ch${ch}): ${it.text.slice(0, 160)}`)
