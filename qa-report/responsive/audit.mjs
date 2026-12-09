// Responsive audit of The Race (and key pages). Usage: node audit.mjs <outDir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = process.argv[2] ?? 'qa-report/responsive/before'
mkdirSync(out, { recursive: true })
const base = 'http://localhost:4173'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const log = (...a) => console.log(...a)

async function ctxFor(w, h, touch) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1,
    hasTouch: touch, isMobile: touch,
  })
  await ctx.addInitScript(() => localStorage.setItem('tca.spoilers.v1',
    JSON.stringify({ enabled: true, maxChapter: 95, revealed: [], configured: true })))
  return ctx
}
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

for (const [w, h, touch] of [[390, 844, true], [1440, 900, false], [844, 390, true]]) {
  const ctx = await ctxFor(w, h, touch)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => log('  pageerror', e.message))
  const tag = `${w}x${h}`
  await page.goto(base + '/race', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}/${tag}-race.png` })
  log(tag, 'overflowX', await overflowX(page))
  // Badge geometry
  const badges = await page.$$eval('[data-stage]', (els) => els.map((e) => {
    const r = e.getBoundingClientRect(); return { l: e.getAttribute('aria-label'), w: r.width, h: r.height, x: r.x, y: r.y }
  }))
  log(tag, 'badges', JSON.stringify(badges.map((b) => [b.l.slice(0, 8), Math.round(b.w), Math.round(b.h), Math.round(b.x), Math.round(b.y)])))
  // Select stage 4 via badge
  const b = page.locator('[data-stage]').nth(3)
  await b.click({ force: true }).catch((e) => log('click fail', e.message))
  await page.waitForTimeout(1600)
  log(tag, 'url', page.url())
  const box = await page.locator('[data-stage][aria-pressed="true"]').boundingBox().catch(() => null)
  const mapBox = await page.locator('[aria-label^="1890 map"]').boundingBox()
  log(tag, 'selected badge', JSON.stringify(box), 'map', JSON.stringify(mapBox))
  const article = await page.locator('article[aria-labelledby^="stage-"]').boundingBox().catch(() => null)
  log(tag, 'article', JSON.stringify(article))
  await page.screenshot({ path: `${out}/${tag}-race-stage.png` })
  await page.screenshot({ path: `${out}/${tag}-race-stage-full.png`, fullPage: true })
  // Is there prev/next?
  log(tag, 'next button', await page.getByRole('button', { name: /next stage/i }).count() + await page.getByRole('link', { name: /next stage/i }).count())
  // Touch swipe on map: does the page scroll?
  if (touch) {
    await page.goto(base + '/race', { waitUntil: 'networkidle' }); await page.waitForTimeout(800)
    const mb = await page.locator('[aria-label^="1890 map"]').boundingBox()
    const cdp = await ctx.newCDPSession(page)
    const y0 = await page.evaluate(() => scrollY)
    const x = mb.x + mb.width / 2, y = mb.y + mb.height * 0.7
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 25 }] }); await page.waitForTimeout(16) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(500)
    log(tag, 'page scroll after 1-finger swipe on map', y0, '->', await page.evaluate(() => scrollY))
  }
  await ctx.close()
}
// Other pages overflow
for (const w of [320, 360, 390, 430, 768, 1440]) {
  const ctx = await ctxFor(w, 800, w < 1000); const page = await ctx.newPage()
  for (const r of ['/', '/race', '/race/4th-stage', '/dossiers', '/dossiers/gyro-zeppeli', '/spin', '/spin/rotational-dynamics', '/about']) {
    await page.goto(base + r, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(600)
    const o = await overflowX(page)
    const small = await page.$$eval('a,button,input,summary,[role=button]', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && (r.width < 32 || r.height < 32) && !e.closest('p,li > p,.prose-archive') }).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24)))
    log(`w${w} ${r} overflowX=${o} small(<32px)=${small.length} ${JSON.stringify(small.slice(0, 8))}`)
    if (w <= 390) await page.screenshot({ path: `${out}/w${w}${r.replace(/\//g, '_')}.png` })
  }
  await ctx.close()
}
await browser.close()
