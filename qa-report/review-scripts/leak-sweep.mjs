// Independent spoiler-leak sweep. Usage (cwd D:\steel-ball-run):
//   node qa-report/review-scripts/leak-sweep.mjs [progress,...] > qa-report/logs/review-leak-sweep.log
// For each progress (protection on), loads every route and searches document.title, visible text,
// full textContent and attribute values (href, alt, title, aria-label, src) for terms first revealed
// after that chapter. Terms are derived from src/data (see TERMS).
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const BASE = 'http://localhost:4173'
const progresses = (process.argv[2] ?? '0,10,24,35,60').split(',').map(Number)
const events = JSON.parse(fs.readFileSync('src/data/events.json', 'utf8'))
const characters = JSON.parse(fs.readFileSync('src/data/characters.json', 'utf8'))
const stages = JSON.parse(fs.readFileSync('src/data/race-stages.json', 'utf8'))
const abilities = JSON.parse(fs.readFileSync('src/data/abilities.json', 'utf8'))
const geo = JSON.parse(fs.readFileSync('src/data/geo/locations.geojson', 'utf8'))

// [regex source, flags, chapter, kind]
const TERMS = []
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
for (const c of characters) {
  TERMS.push([(c.id === 'diego-brando' ? '(?<!San )' : '') + esc(c.name.split(' ')[0]), 'i', c.firstChapter, 'character'])
  if (c.nameJa) TERMS.push([esc(c.nameJa), '', c.firstChapter, 'character-ja'])
}
for (const a of abilities) {
  if (a.id === 'spin') continue
  if (a.id === 'scan') TERMS.push(['\\bScan\\b', '', a.chapter, 'ability'])
  else TERMS.push([esc(a.name), 'i', a.chapter, 'ability'])
}
TERMS.push(['\\bD4C\\b', 'i', 61, 'ability'])
for (const p of geo.features.map((f) => f.properties)) {
  if (p.id === 'trinity-church') continue // accepted: announced finish
  TERMS.push([esc(p.name), 'i', p.chapter, 'place'])
}
for (const s of stages)
  if (s.winnerName) TERMS.push([esc(s.winnerName), 'i', s.winnerChapter, `winner of ${s.id}`])
// Distinctive story terms from events.json (chapter = event chapter)
const extra = [
  ['Love Train', 77], ['ACT ?2', 43], ['ACT ?3', 59], ['ACT ?4', 85], ['Golden Spin', 43],
  ['Slow Dancer', 85], ['Ferdinand', 28], ['Scarlet', 48], ['Corpse', 20], ['\\bPresident\\b', 25],
  ['Green Tomb', 37], ['Pocoloco', 12], ['infinite rotation', 72], ['parallel world', 61],
  ['Manhattan.{0,20}mayor|mayorship', 40], ['disqualified', 12], ['retire', 91],
]
for (const [t, ch] of extra) TERMS.push([t, 'i', ch, 'story'])
// Event titles that are distinctive
for (const e of events)
  if (e.title.length > 12) TERMS.push([esc(e.title), 'i', e.chapter, `event title ${e.id}`])

const routes = [
  '/', '/race', ...stages.map((s) => `/race/${s.slug}`), '/dossiers',
  ...characters.map((c) => `/dossiers/${c.slug}`), ...events.map((e) => `/race/moments/${e.slug}`),
  '/spin', '/spin/golden-ratio', '/spin/rotational-dynamics', '/spin/spiral-geometry', '/about',
]
const only = process.env.ROUTES ? process.env.ROUTES.split(',') : null

const b = await chromium.launch()
for (const ch of progresses) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(
    `localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:${ch},revealed:[],configured:true}))`,
  )
  const p = await ctx.newPage()
  for (const r of only ?? routes) {
    try {
      await p.goto(BASE + r, { waitUntil: 'load' })
      await p.waitForSelector('main h1, main h2', { timeout: 8000 }).catch(() => {})
      await p.waitForTimeout(r.startsWith('/race') ? 1500 : 700)
      const blob = await p.evaluate(() => {
        const attrs = []
        for (const el of document.querySelectorAll('body *')) {
          for (const n of ['href', 'alt', 'title', 'aria-label', 'src', 'data-label', 'aria-description'])
            if (el.hasAttribute(n)) attrs.push(`[${el.tagName.toLowerCase()} ${n}=${el.getAttribute(n)}]`)
        }
        // SVG <title> elements
        for (const t of document.querySelectorAll('svg title')) attrs.push(`[svg-title ${t.textContent}]`)
        return {
          title: document.title,
          visible: document.body.innerText,
          all: document.body.textContent,
          attrs: attrs.join('\n'),
        }
      })
      const hits = []
      for (const [src, flags, chap, kind] of TERMS) {
        if (chap <= ch) continue
        const re = new RegExp(src, flags)
        for (const [where, text] of [['TITLE', blob.title], ['VISIBLE', blob.visible], ['HIDDEN-TEXT', blob.all], ['ATTR', blob.attrs]]) {
          const m = re.exec(text)
          if (!m) continue
          if (where === 'HIDDEN-TEXT' && re.test(blob.visible)) continue
          const i = m.index
          hits.push(`${where} ${kind} ch${chap} "${m[0]}": …${text.slice(Math.max(0, i - 80), i + 60).replace(/\s+/g, ' ')}…`)
        }
      }
      console.log(`p${ch} ${r}: ${hits.length ? hits.length + ' hit(s)' : 'clean'}`)
      for (const h of hits) console.log('   ', h)
    } catch (err) {
      console.log(`p${ch} ${r}: ERROR ${err.message.split('\n')[0]}`)
    }
  }
  await ctx.close()
}
await b.close()
