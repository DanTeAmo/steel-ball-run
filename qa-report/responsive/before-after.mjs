// Same phone shots of the map before and after: overview and a selected stage (390×844, touch).
// Usage: node before-after.mjs <beforeBase> <afterBase> <outDir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const [before, after, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const [tag, base] of [['before', before], ['after', after]]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await ctx.addInitScript(() => localStorage.setItem('tca.spoilers.v1', JSON.stringify({ enabled: true, maxChapter: 95, revealed: [], configured: true })))
  const page = await ctx.newPage()
  await page.goto(base + '/race', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}/${tag}-phone-390-map-overview.png` })
  // Scroll so the map fills the screen, as a reader would.
  await page.evaluate(() => document.querySelector('[aria-label^="1890 map"]').scrollIntoView({ block: 'center' })); await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${tag}-phone-390-map-overview-scrolled.png` })
  await page.locator('[data-stage]').nth(3).tap(); await page.waitForTimeout(2200)
  await page.screenshot({ path: `${out}/${tag}-phone-390-stage4-selected.png` })
  console.log(tag, 'url', page.url(), 'scrollY', await page.evaluate(() => scrollY))
  await ctx.close()
}
await browser.close()
