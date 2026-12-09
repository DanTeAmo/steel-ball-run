// Route × viewport sweep against the production preview (http://localhost:4173).
// Collects console errors, page errors, failed/4xx/5xx requests, horizontal overflow,
// takes a screenshot per route/viewport, and runs axe-core (desktop only).
// Usage: node qa-report/scripts/sweep.mjs <axePath> [browser=chromium]
import { chromium, firefox, webkit } from '@playwright/test'
import fs from 'node:fs'

const AXE = process.argv[2]
const BROWSER = process.argv[3] ?? 'chromium'
const engine = { chromium, firefox, webkit }[BROWSER]
const BASE = 'http://localhost:4173'
const OUT = 'qa-report'

const ROUTES = [
  '/', '/race', '/race?map=modern', '/race/4th-stage', '/race/7th-stage', '/race/moments/race-start',
  '/race/moments/trinity-vault', '/race/moments/does-not-exist', '/race/not-a-stage',
  '/dossiers', '/dossiers/johnny-joestar', '/dossiers/gyro-zeppeli', '/dossiers/diego-brando',
  '/dossiers/funny-valentine', '/dossiers/lucy-steel', '/dossiers/nobody',
  '/spin', '/spin/golden-ratio', '/spin/rotational-dynamics', '/spin/spiral-geometry', '/spin/nope',
  '/about', '/definitely/not/here', '/race/?map=modern&foo=%3Cscript%3E',
]
const VIEWPORTS = BROWSER === 'chromium'
  ? [[320, 568], [360, 800], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [3840, 2160]]
  : [[390, 844], [1440, 900]]

const progress = (chapter, enabled) =>
  `localStorage.setItem('tca.spoilers.v1', JSON.stringify({enabled:${enabled},maxChapter:${chapter},revealed:[],configured:true}))`

const results = []
const browser = await engine.launch()
for (const [w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  await ctx.addInitScript(progress(95, false))
  for (const route of ROUTES) {
    const page = await ctx.newPage()
    const rec = { browser: BROWSER, viewport: `${w}x${h}`, route, console: [], pageErrors: [], badRequests: [], overflowX: 0 }
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|GroupMarkerNotSet|swiftshader|ReadPixels/i.test(m.text()))
        rec.console.push(`${m.type()}: ${m.text().slice(0, 300)}`)
    })
    page.on('pageerror', (e) => rec.pageErrors.push(e.message.slice(0, 300)))
    page.on('requestfailed', (r) => rec.badRequests.push(`FAILED ${r.url()} ${r.failure()?.errorText}`))
    page.on('response', (r) => { if (r.status() >= 400) rec.badRequests.push(`${r.status()} ${r.url()}`) })
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 30000 })
      await page.waitForTimeout(1200)
      rec.title = await page.title()
      rec.h1 = await page.locator('h1').allInnerTexts().catch(() => [])
      rec.overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      // elements wider than the viewport (top offenders)
      if (rec.overflowX > 1) {
        rec.overflowers = await page.evaluate(() => {
          const out = []
          for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect()
            if (r.right > window.innerWidth + 1 && r.width > 0) out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`)
            if (out.length > 6) break
          }
          return out
        })
      }
      const name = `${BROWSER}-${w}x${h}-${route.replace(/[^a-z0-9]+/gi, '_')}.png`
      if ([390, 1440, 320, 3840].includes(w)) await page.screenshot({ path: `${OUT}/screenshots/sweep/${name}`, fullPage: false })
      if (AXE && w === 1440 && BROWSER === 'chromium') {
        await page.addScriptTag({ path: AXE })
        rec.axe = await page.evaluate(async () => {
          const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })
          return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
        })
      }
    } catch (e) {
      rec.navError = String(e).slice(0, 300)
    }
    results.push(rec)
    await page.close()
  }
  await ctx.close()
  process.stdout.write(`${w}x${h} done\n`)
}
await browser.close()
fs.writeFileSync(`${OUT}/logs/sweep-${BROWSER}.json`, JSON.stringify(results, null, 2))
const bad = results.filter((r) => r.console.length || r.pageErrors.length || r.badRequests.length || r.overflowX > 1 || r.navError)
console.log(`routes×viewports: ${results.length}, with issues: ${bad.length}`)
for (const r of bad) console.log(JSON.stringify({ v: r.viewport, route: r.route, c: r.console, pe: r.pageErrors, req: r.badRequests, ox: r.overflowX, of: r.overflowers, nav: r.navError }))
