// Verifies in the browser that gated texts reveal later deaths/abilities. cwd = repo root.
import { chromium } from '@playwright/test'
const BASE = 'http://localhost:4173'
const cases = process.env.ONLY_LATE ? [[57, "/race/moments/gettysburg-junkyard", /Tusk ACT3 first appears/],[57, "/race/7th-stage", /Tusk ACT3 first appears/],[62, "/race/moments/independence-hall", /In chapter 64 Diego/]] : [
  [70, '/dossiers/diego-brando', /Diego's death in chapter 76/],
  [70, '/dossiers/funny-valentine', /Diego's death in chapter 76|power Love Train/],
  [55, '/dossiers/lucy-steel', /as the Corpse's host, to power Love Train/],
  [55, '/dossiers', /power Love Train|Corpse's host/],
  [83, '/race/moments/ball-breaker', /In chapter 84 Gyro is killed/],
  [83, '/race/8th-stage', /In chapter 84 Gyro is killed/],
  [85, '/race/moments/tusk-act4', /In chapter 89 he kills Valentine/],
  [57, '/race/moments/gettysburg-junkyard', /Tusk ACT3 first appears/],
  [57, '/race/7th-stage', /Tusk ACT3 first appears/],
]
const b = await chromium.launch()
for (const [ch, route, re] of cases) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:${ch},revealed:[],configured:true}))`)
  const p = await ctx.newPage()
  await p.goto(BASE + route, { waitUntil: 'load' })
  await p.waitForSelector('main h1', { timeout: 10000 }).catch(() => {})
  await p.waitForTimeout(1500)
  const t = await p.evaluate(() => document.body.innerText)
  const m = re.exec(t)
  console.log(`p${ch} ${route}: ${m ? 'LEAK "' + t.slice(Math.max(0, m.index - 100), m.index + m[0].length + 10).replace(/\s+/g, ' ') + '"' : 'not shown'}`)
  if (m) await p.screenshot({ path: `qa-report/review-scripts/out/leak-p${ch}${route.replace(/\W+/g, '_')}.png` })
  await ctx.close()
}
await b.close()
