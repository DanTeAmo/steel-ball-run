// Captures review screenshots of the running preview (npm run preview) at several viewports.
// Usage: node scripts/screenshots.mjs [outDir] [route,route,...] [viewport,viewport]
// Also prints any console errors and page errors it sees.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] ?? 'docs/screenshots'
const routes = (
  process.argv[3] ??
  '/,/race,/race/2nd-stage,/dossiers,/dossiers/gyro-zeppeli,/spin,/spin/golden-ratio,/spin/rotational-dynamics,/spin/spiral-geometry,/about'
).split(',')
const VIEWPORTS = {
  1440: { width: 1440, height: 900 },
  1920: { width: 1920, height: 1080 },
  768: { width: 768, height: 1024 },
  390: { width: 390, height: 844 },
}
const vps = (process.argv[4] ?? '1440').split(',')
const base = process.env.BASE ?? 'http://localhost:4173'
const progress = process.env.PROGRESS ?? '95'
const full = process.env.FULL === '1'

mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
for (const vp of vps) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS[vp], deviceScaleFactor: 1 })
  await ctx.addInitScript((p) => {
    localStorage.setItem(
      'tca.spoilers.v1',
      JSON.stringify({
        enabled: true,
        maxChapter: Number(p),
        revealed: [],
        configured: p !== 'none',
      }),
    )
  }, progress)
  const page = await ctx.newPage()
  page.on(
    'console',
    (m) => m.type() === 'error' && console.log(`  [console.error ${vp}] ${m.text()}`),
  )
  page.on('pageerror', (e) => console.log(`  [pageerror ${vp}] ${e.message}`))
  for (const r of routes) {
    await page.goto(base + r, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    if (full) {
      // Scroll through so scroll-triggered reveals fire, then return to the top.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 120))
        }
        window.scrollTo(0, 0)
      })
    }
    await page.waitForTimeout(Number(process.env.WAIT ?? 1400))
    const name = `${vp}${r.replace(/[/?=&]+/g, '_') || '_home'}.png`
    await page.screenshot({ path: `${out}/${name}`, fullPage: full })
    console.log(`${name}`)
  }
  await ctx.close()
}
await browser.close()
