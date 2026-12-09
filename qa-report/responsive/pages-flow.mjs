// Home, Dossiers, Spin and navigation checks across widths. Usage: node pages-flow.mjs <outDir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = process.argv[2] ?? 'qa-report/responsive/after'
mkdirSync(out, { recursive: true })
const base = process.env.BASE ?? 'http://localhost:4179'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const results = []
const check = (name, ok, extra = '') => { results.push(ok); console.log(ok ? 'PASS' : 'FAIL', name, extra) }
const ctxFor = async (w, h, touch) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch })
  await ctx.addInitScript(() => localStorage.setItem('tca.spoilers.v1', JSON.stringify({ enabled: true, maxChapter: 95, revealed: [], configured: true })))
  return ctx
}
const swipe = async (ctx, page, x, y, dy) => {
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (dy * i) / 12, id: 1 }] }); await page.waitForTimeout(16) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(500)
}
const ROUTES = ['/', '/race', '/race/4th-stage', '/dossiers', '/dossiers/gyro-zeppeli', '/spin', '/spin/rotational-dynamics', '/spin/golden-ratio', '/about']
for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [768, 1024], [844, 390], [667, 375]]) {
  const touch = w < 1000
  const ctx = await ctxFor(w, h, touch); const page = await ctx.newPage()
  const errs = []; page.on('pageerror', (e) => errs.push(e.message))
  for (const r of ROUTES) {
    await page.goto(base + r, { waitUntil: 'networkidle' }); await page.waitForTimeout(700)
    // body has overflow-x: hidden, which hides overflow from documentElement: measure every box.
    const o = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, ...[...document.querySelectorAll('main *')].map((el) => { const r = el.getBoundingClientRect(); return r.width && getComputedStyle(el).position !== 'fixed' && !el.closest('[data-sheet],.overflow-hidden,[class*="overflow-x"],.marquee,[aria-hidden=true]') ? Math.round(r.right) : 0 })) - innerWidth)
    // Visible interactive elements under 44 px in both directions (inline text links excluded).
    const small = touch ? await page.$$eval('a,button,summary,input[type=checkbox],input[type=range],[role=button]', (els) => els.filter((e) => {
      const r = e.getBoundingClientRect(); const s = getComputedStyle(e)
      if (r.width === 0 || s.visibility === 'hidden' || e.closest('[aria-hidden=true],.sr-only')) return false
      if (e.tagName === 'A' && s.display === 'inline') return false // links inside running text
      if (e.matches('.sr-only') || (e.tabIndex < 0 && e.tagName === 'BUTTON')) return false
      let w = r.width, h = r.height
      const b = getComputedStyle(e, '::before'); if (b.content !== 'none' && b.position === 'absolute') { w += 14; h += 14 }
      if (e.type === 'checkbox') { const l = e.closest('label')?.getBoundingClientRect(); if (l) { w = l.width; h = l.height } }
      return Math.min(w, h) < 40
    }).map((e) => (e.getAttribute('aria-label') || e.textContent || e.type || e.tagName).trim().slice(0, 22))) : []
    check(`${w}x${h} ${r}: no horizontal scroll`, o <= 0, String(o))
    if (touch && small.length) console.log(`   small targets ${w} ${r}: ${small.length} ${JSON.stringify([...new Set(small)].slice(0, 10))}`)
    if (w === 320 || w === 390 || w === 844) await page.screenshot({ path: `${out}/w${w}x${h}${r.replace(/\//g, '_') || '_home'}.png` }).catch((e) => console.log("   (screenshot failed)", e.message.slice(0, 60)))
  }
  check(`${w}x${h}: no page errors`, errs.length === 0, errs.join('|'))
  await ctx.close()
}
// Home: main link on the first screen at 390 / 320
for (const [w, h] of [[390, 844], [320, 640]]) {
  const ctx = await ctxFor(w, h, true); const page = await ctx.newPage()
  await page.goto(base + '/', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500)
  const b = await page.getByRole('link', { name: 'Explore the Archive' }).boundingBox()
  check(`home ${w}: "Explore the Archive" within ~1.3 screens`, b && b.y + b.height < h * 1.3, JSON.stringify(b && Math.round(b.y)))
  const jp = await page.locator('p[lang=ja]').first().boundingBox()
  const textRight = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('main .catalog')); return Math.max(...[...r.getClientRects()].map((x) => x.right)) })
  check(`home ${w}: cover line clear of the vertical Japanese title`, textRight <= jp.x + 1, `${textRight} vs ${jp.x}`)
  // menu
  await page.getByRole('button', { name: 'Open menu' }).tap(); await page.waitForTimeout(300)
  const focused = await page.evaluate(() => document.activeElement?.closest('#mobile-menu') !== null)
  check(`menu ${w}: focus moves into the open menu`, focused)
  await page.keyboard.press('Escape'); await page.waitForTimeout(200)
  check(`menu ${w}: Escape closes and returns focus to the button`, (await page.locator('#mobile-menu').count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute('aria-controls'))) === 'mobile-menu')
  await page.getByRole('button', { name: 'Open menu' }).tap(); await page.waitForTimeout(300)
  await page.locator('#mobile-menu').getByRole('link', { name: /The Race/ }).tap(); await page.waitForTimeout(800)
  check(`menu ${w}: link navigates and closes the menu`, page.url().endsWith('/race') && (await page.locator('#mobile-menu').count()) === 0)
  await page.getByRole('button', { name: 'Open menu' }).tap(); await page.waitForTimeout(300)
  await page.locator('#mobile-menu').getByRole('link', { name: /The Race/ }).tap(); await page.waitForTimeout(400)
  check(`menu ${w}: link to the current section also closes the menu`, (await page.locator('#mobile-menu').count()) === 0)
  await ctx.close()
}
// Dossiers: graph does not trap the page; dossier links list
{
  const ctx = await ctxFor(390, 844, true); const page = await ctx.newPage()
  await page.goto(base + '/dossiers', { waitUntil: 'networkidle' }); await page.waitForTimeout(800)
  const graph = page.locator('canvas').first()
  await graph.scrollIntoViewIfNeeded(); await page.waitForTimeout(500)
  const gb = await graph.boundingBox(); const y0 = await page.evaluate(() => scrollY)
  await swipe(ctx, page, gb.x + gb.width / 2, gb.y + gb.height * 0.6, 220)
  check('dossiers 390: swipe on the network graph scrolls the page', (await page.evaluate(() => scrollY)) > y0 + 50, `${y0} -> ${await page.evaluate(() => scrollY)}`)
  const links = page.getByRole('heading', { name: 'Dossiers in the network' })
  check('dossiers 390: plain list of network dossiers present', (await links.count()) === 1)
  const gl = links.locator('xpath=following-sibling::ul[1]').getByRole('link', { name: /Gyro Zeppeli/ })
  await page.waitForTimeout(2000) // let the fling from the swipe settle
  await gl.scrollIntoViewIfNeeded(); await gl.tap(); await page.waitForTimeout(800)
  check('dossiers 390: list link opens the dossier', page.url().endsWith('/dossiers/gyro-zeppeli'), page.url())
  await ctx.close()
}
// Spin: controls right under the ball on phones; wheel scrolls the page on desktop
{
  const ctx = await ctxFor(390, 844, true); const page = await ctx.newPage()
  await page.goto(base + '/spin/rotational-dynamics', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500)
  const stage = page.locator('canvas').first(); const sb = await stage.boundingBox()
  const pause = await page.getByRole('button', { name: /^(Pause|Resume)$/ }).boundingBox()
  check('spin 390: Pause is directly under the ball', pause.y - (sb.y + sb.height) < 80, `gap=${Math.round(pause.y - sb.y - sb.height)}`)
  const ax = await page.getByRole('button', { name: 'z', exact: true }).boundingBox()
  check('spin 390: axis buttons are 44 px tall', ax.height >= 44, String(ax.height))
  await page.getByRole('button', { name: 'Pause' }).tap(); await page.waitForTimeout(200)
  check('spin 390: Pause toggles to Resume', await page.getByRole('button', { name: 'Resume' }).isVisible())
  await page.getByRole('button', { name: 'Reset' }).tap()
  await page.evaluate(() => scrollTo(0, 0))
  await stage.scrollIntoViewIfNeeded(); await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/phone-390-spin-ball-controls.png` })
  await ctx.close()
}
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`)
