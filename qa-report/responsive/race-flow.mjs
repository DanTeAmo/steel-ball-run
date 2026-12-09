// Walks The Race on a touch phone and on desktop. Usage: node race-flow.mjs <outDir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = process.argv[2] ?? 'qa-report/responsive/after'
mkdirSync(out, { recursive: true })
const base = process.env.BASE ?? 'http://localhost:4179'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const results = []
const check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); console.log(ok ? 'PASS' : 'FAIL', name, extra) }
const ctxFor = async (w, h, touch, max = 95, revealed = []) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch })
  await ctx.addInitScript(([m, r]) => localStorage.setItem('tca.spoilers.v1', JSON.stringify({ enabled: true, maxChapter: m, revealed: r, configured: true })), [max, revealed])
  return ctx
}
const inBox = (b, m) => b && m && b.x >= m.x - 2 && b.y >= m.y - 2 && b.x + b.width <= m.x + m.width + 2 && b.y + b.height <= m.y + m.height + 2
const mapSel = '[aria-label^="1890 map"]'
const settle = (p, ms = 1500) => p.waitForTimeout(ms)

// ---------- Phone, touch, 390 ----------
{
  const ctx = await ctxFor(390, 844, true)
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + '/race', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await settle(page)
  const map = page.locator(mapSel)
  check('phone: map starts in two-finger mode', (await map.getAttribute('data-gestures')) === 'two-finger')
  const mb = await map.boundingBox()
  const badges = await page.$$eval('[data-stage]', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
  check('phone: every stage badge inside the map at overview', badges.every((b) => inBox({ x: b.x, y: b.y, width: b.w, height: b.h }, mb)), JSON.stringify(badges.map((b) => [Math.round(b.x), Math.round(b.y)])))
  const overlap = badges.some((a, i) => badges.some((b, j) => j > i && Math.abs(a.x - b.x) < 28 && Math.abs(a.y - b.y) < 28))
  check('phone: no two stage badges overlap', !overlap)
  await page.evaluate(() => scrollTo(0, 0)); await settle(page, 300)
  await page.screenshot({ path: `${out}/phone-390-race-overview.png` })
  // One-finger swipe on the map scrolls the page
  const cdp = await ctx.newCDPSession(page)
  const mb2 = await map.boundingBox()
  const x = mb2.x + mb2.width / 2, y0 = Math.min(800, mb2.y + mb2.height * 0.6)
  const sBefore = await page.evaluate(() => scrollY)
  const sheetStyle0 = await page.locator('[data-sheet]').getAttribute('style')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0, id: 1 }] })
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - i * 20, id: 1 }] }); await page.waitForTimeout(16) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(page, 600)
  const sAfter = await page.evaluate(() => scrollY)
  check('phone: one-finger swipe on the map scrolls the page', sAfter > sBefore + 50, `${sBefore}->${sAfter}`)
  check('phone: ...and does not move the map', (await page.locator('[data-sheet]').getAttribute('style')) === sheetStyle0)
  // Two-finger pinch zooms the map, page does not zoom/scroll
  await page.evaluate(() => scrollTo(0, 0)); await settle(page, 300)
  const mb3 = await map.boundingBox(); const cx = mb3.x + mb3.width / 2, cy = mb3.y + mb3.height / 2
  const scale = async () => Number((await page.locator('[data-sheet]').getAttribute('style')).match(/scale\(([\d.e-]+)\)/)[1])
  const s0 = await scale(); const sy0 = await page.evaluate(() => scrollY)
  const tp = (g) => [{ x: cx - g, y: cy, id: 1 }, { x: cx + g, y: cy, id: 2 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(30) })
  for (let g = 40; g <= 120; g += 10) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(g) }); await page.waitForTimeout(16) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(page, 400)
  const s1 = await scale()
  check('phone: two-finger pinch zooms the map', s1 > s0 * 2.5, `${s0.toFixed(3)} -> ${s1.toFixed(3)}`)
  check('phone: pinch does not scroll the page', Math.abs((await page.evaluate(() => scrollY)) - sy0) < 5)
  // Whole route returns
  await page.getByRole('button', { name: 'Whole route' }).tap(); await settle(page)
  check('phone: Whole route restores overview scale', Math.abs((await scale()) - s0) < 0.01, `${(await scale()).toFixed(3)} vs ${s0.toFixed(3)}`)
  // Move map mode: one finger pans
  await page.getByRole('button', { name: 'Move map' }).tap(); await settle(page, 200)
  check('phone: Move map switches to one-finger mode', (await map.getAttribute('data-gestures')) === 'map')
  const st0 = await page.locator('[data-sheet]').getAttribute('style')
  const mb4 = await map.boundingBox()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mb4.x + 200, y: mb4.y + 300, id: 1 }] })
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mb4.x + 200 - i * 10, y: mb4.y + 300 - i * 10, id: 1 }] }); await page.waitForTimeout(16) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(page, 300)
  check('phone: one finger pans in Move map mode', (await page.locator('[data-sheet]').getAttribute('style')) !== st0)
  await page.getByRole('button', { name: 'Done' }).tap()
  // Tap stage 4 badge
  await page.getByRole('button', { name: 'Whole route' }).tap(); await settle(page)
  await page.locator('[data-stage]').nth(3).tap(); await settle(page)
  check('phone: tapping badge 4 opens /race/4th-stage', page.url().endsWith('/race/4th-stage'))
  await settle(page, 600)
  const sel = await page.locator('[data-stage][aria-pressed="true"]').boundingBox()
  const mbs = await map.boundingBox()
  check('phone: selected badge visible inside the map', inBox(sel, mbs), JSON.stringify(sel))
  check('phone: selected route segment drawn', (await page.locator('[data-route="stage-4"][data-selected]').count()) === 1)
  const navBox = await page.getByRole('navigation', { name: 'Stage record' }).first().boundingBox()
  check('phone: stage record starts right under the map', navBox && navBox.y - (mbs.y + mbs.height) < 10, `nav y=${navBox?.y} map bottom=${mbs.y + mbs.height}`)
  check('phone: after the tap the record bar is on screen with the badge', navBox && navBox.y + navBox.height <= 844 && sel.y >= 0, `nav bottom=${navBox && navBox.y + navBox.height}`)
  await page.screenshot({ path: `${out}/phone-390-race-stage4.png` })
  // Next
  await page.getByRole('link', { name: /^Next stage: 5/ }).tap(); await settle(page)
  check('phone: Next goes to stage 5', page.url().endsWith('/race/5th-stage'))
  check('phone: heading is 5th Stage', await page.getByRole('heading', { name: '5th Stage' }).isVisible())
  await page.getByRole('link', { name: /^Previous stage: 4/ }).tap(); await settle(page)
  check('phone: Previous goes back to stage 4', page.url().endsWith('/race/4th-stage'))
  // read down then Map button
  await page.evaluate(() => { const a = document.querySelector('article[aria-labelledby^="stage-"]'); scrollTo(0, a.getBoundingClientRect().top + scrollY + 700) }); await settle(page, 300)
  const stickyNav = await page.getByRole('navigation', { name: 'Stage record' }).first().boundingBox()
  check('phone: stage nav stays reachable while reading (sticky)', stickyNav && stickyNav.y >= -1 && stickyNav.y < 100, JSON.stringify(stickyNav))
  await page.getByRole('button', { name: 'Map', exact: true }).tap(); await settle(page)
  const mbm = await map.boundingBox()
  check('phone: Map button brings the map back into view', mbm.y > -50 && mbm.y < 200, `map y=${mbm.y}`)
  await page.screenshot({ path: `${out}/phone-390-race-stage4-mapbtn.png` })
  // Back / forward
  await page.goBack(); await settle(page)
  check('phone: Back -> stage 5', page.url().endsWith('/race/5th-stage'))
  await page.goForward(); await settle(page)
  check('phone: Forward -> stage 4', page.url().endsWith('/race/4th-stage'))
  // First / last
  await page.goto(base + '/race/1st-stage', { waitUntil: 'networkidle' }); await settle(page)
  check('phone: first stage has no Previous link', (await page.getByRole('link', { name: /^Previous stage/ }).count()) === 0)
  await page.screenshot({ path: `${out}/phone-390-race-deeplink-stage1.png` })
  await page.goto(base + '/race/9th-stage', { waitUntil: 'networkidle' }); await settle(page)
  check('phone: last stage has no Next link', (await page.getByRole('link', { name: /^Next stage/ }).count()) === 0)
  const sel9 = await page.locator('[data-stage][aria-pressed="true"]').boundingBox()
  check('phone: deep link /race/9th-stage frames badge 9', inBox(sel9, await map.boundingBox()))
  // Close
  await page.getByRole('button', { name: 'Close stage record' }).tap(); await settle(page)
  check('phone: Close returns to /race', page.url().endsWith('/race'))
  // Rotation keeps selection
  await page.goto(base + '/race/6th-stage', { waitUntil: 'networkidle' }); await settle(page)
  await page.setViewportSize({ width: 844, height: 390 }); await settle(page)
  const selL = await page.locator('[data-stage][aria-pressed="true"]').boundingBox()
  check('phone landscape: selection kept and badge 6 in the map after rotation', page.url().endsWith('/race/6th-stage') && inBox(selL, await map.boundingBox()))
  await page.evaluate(() => document.querySelector('[aria-label^="1890 map"]').scrollIntoView())
  await settle(page, 300)
  await page.screenshot({ path: `${out}/phone-844x390-landscape-stage6.png` })
  await page.setViewportSize({ width: 390, height: 844 }); await settle(page)
  check('phone portrait again: badge 6 in map', inBox(await page.locator('[data-stage][aria-pressed="true"]').boundingBox(), await map.boundingBox()))
  check('phone: no page errors', errors.length === 0, errors.join(' | '))
  check('phone: no horizontal overflow', (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0)
  await ctx.close()
}

// ---------- Spoilers: partly read (ch. 30), sealed direct link ----------
{
  const ctx = await ctxFor(390, 844, true, 30)
  const page = await ctx.newPage()
  await page.goto(base + '/race/6th-stage', { waitUntil: 'networkidle' }); await settle(page)
  const t = await page.title()
  check('spoilers: sealed stage link keeps the title neutral', !/Chicago|Mackinaw|6th Stage/.test(t), t)
  check('spoilers: sealed stage not drawn on the map', (await page.locator('[data-stage]').count()) <= 3 && (await page.locator('[data-stage][aria-pressed="true"]').count()) === 0)
  check('spoilers: sealed record shown', await page.getByText('Sealed until').first().isVisible())
  await page.goto(base + '/race/3rd-stage', { waitUntil: 'networkidle' }); await settle(page)
  check('spoilers: last readable stage has no Next link', (await page.getByRole('link', { name: /^Next stage/ }).count()) === 0)
  await page.screenshot({ path: `${out}/phone-390-race-ch30-stage3.png` })
  await ctx.close()
}

// ---------- Tablet 768 (stacked, mouse): wheel scrolls the page ----------
{
  const ctx = await ctxFor(768, 1024, false)
  const page = await ctx.newPage()
  await page.goto(base + '/race', { waitUntil: 'networkidle' }); await settle(page)
  const map = page.locator(mapSel); const mb = await map.boundingBox()
  const st = await page.locator('[data-sheet]').getAttribute('style')
  await page.mouse.move(mb.x + 200, mb.y + 200); const y0 = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 400); await settle(page, 400)
  check('768: plain wheel over the map scrolls the page', (await page.evaluate(() => scrollY)) > y0 && (await page.locator('[data-sheet]').getAttribute('style')) === st)
  await page.screenshot({ path: `${out}/tablet-768-race.png` })
  await ctx.close()
}

// ---------- Reduced motion ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  await ctx.addInitScript(() => localStorage.setItem('tca.spoilers.v1', JSON.stringify({ enabled: true, maxChapter: 95, revealed: [], configured: true })))
  const page = await ctx.newPage()
  await page.goto(base + '/race', { waitUntil: 'networkidle' }); await settle(page, 800)
  await page.locator('[data-stage]').nth(3).tap()
  await page.waitForTimeout(300)
  const a = await page.locator('[data-sheet]').getAttribute('style'); await page.waitForTimeout(500)
  check('reduced motion: camera cuts at once (no flight)', a === (await page.locator('[data-sheet]').getAttribute('style')))
  await ctx.close()
}
await browser.close()
const fails = results.filter((r) => r[0] === 'FAIL')
console.log(`\n${results.length - fails.length}/${results.length} passed`)
