// Negative / failure-injection scenarios (Chromium, production preview).
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const B = 'http://localhost:4173'
const results = []
const SET = (o) => `localStorage.setItem('tca.spoilers.v1', ${JSON.stringify(JSON.stringify(o))})`
const ALL = SET({ enabled: false, maxChapter: 95, revealed: [], configured: true })

async function run(name, { launch = {}, ctxOpts = {}, init = [], fn }) {
  const b = await chromium.launch(launch)
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ...ctxOpts })
  for (const s of init) await ctx.addInitScript(s)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|GroupMarker|ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  let out
  try { out = await fn(page, ctx) } catch (e) { out = { threw: String(e).split('\n')[0].slice(0, 300) } }
  await page.screenshot({ path: `qa-report/screenshots/neg-${name}.png` }).catch(() => {})
  await b.close()
  const rec = { name, ...out, errors: errors.slice(0, 6) }
  results.push(rec); console.log(JSON.stringify(rec))
}

const mainText = async (p) => (await p.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220)

// 1. Modern map with the external tile host unreachable.
await run('tiles-offline', { init: [ALL], fn: async (p) => {
  await p.route(/openfreemap|tiles\./, (r) => r.abort('internetdisconnected'))
  await p.goto(B + '/race?map=modern'); await p.waitForTimeout(5000)
  return { canvas: await p.locator('.maplibregl-canvas').count(), markers: await p.locator('.map-marker').count(), text: await mainText(p) }
} })

// 2. WebGL disabled entirely.
await run('no-webgl', { launch: { args: ['--disable-webgl', '--disable-3d-apis'] }, init: [ALL], fn: async (p) => {
  const r = {}
  await p.goto(B + '/race?map=modern', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
  r.modernCanvas = await p.locator('.maplibregl-canvas').count(); r.modernSvg = await p.locator('main svg').count()
  await p.goto(B + '/race', { waitUntil: 'networkidle' }); r.antique = await p.getByRole('region', { name: /1890 map/ }).count()
  await p.goto(B + '/spin/rotational-dynamics', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
  r.spinFallback = await p.getByText(/needs WebGL/).count()
  await p.goto(B + '/dossiers', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
  r.dossiersOk = (await p.getByRole('heading', { name: 'Gyro Zeppeli' }).count()) > 0
  return r
} })

// 3. localStorage throws on every access (Safari private mode style / blocked storage).
await run('storage-throws', { init: [`
  for (const k of ['getItem','setItem','removeItem']) Storage.prototype[k] = function(){ throw new DOMException('denied','SecurityError') }`],
  fn: async (p) => {
    const r = {}
    for (const u of ['/', '/race', '/dossiers', '/spin/rotational-dynamics']) { await p.goto(B + u, { waitUntil: 'networkidle' }); r[u] = (await p.locator('h1').count()) > 0 }
    await p.goto(B + '/dossiers'); await p.getByRole('button', { name: 'Set my chapter' }).first().click()
    await p.getByRole('dialog').getByRole('slider').fill('40'); await p.keyboard.press('Escape'); await p.waitForTimeout(300)
    r.lucyAfterSetting40 = await p.getByRole('heading', { name: 'Lucy Steel' }).count()
    return r
  } })

// 4. Corrupt values in every key the app stores.
await run('storage-corrupt', { init: [`
  localStorage.setItem('tca.spoilers.v1', '{"enabled":"yes","maxChapter":"NaN","revealed":{"a":1},"configured":1');
  localStorage.setItem('sbr:race:only-selected', '"maybe"');
  localStorage.setItem('sbr:race:legend-hidden', '{oops');
  localStorage.setItem('sbr:race:legend-open', '42');
  localStorage.setItem('sbr:race:cartouche-hidden', 'null');`],
  fn: async (p) => {
    const r = {}
    for (const u of ['/race', '/race/4th-stage', '/dossiers', '/about']) { await p.goto(B + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); r[u] = (await p.locator('h1').count()) > 0 }
    r.stored = await p.evaluate(() => localStorage.getItem('tca.spoilers.v1'))
    return r
  } })

// 4b. Spoiler values at numeric extremes.
for (const [label, v] of [['huge', 1e308], ['negative', -5], ['fraction', 24.6], ['string', '"95"']]) {
  await run(`spoiler-${label}`, { init: [`localStorage.setItem('tca.spoilers.v1','{"enabled":true,"maxChapter":${v},"revealed":[],"configured":true}')`], fn: async (p) => {
    await p.goto(B + '/dossiers', { waitUntil: 'networkidle' })
    return { valentine: await p.getByRole('heading', { name: 'Funny Valentine' }).count(), lucy: await p.getByRole('heading', { name: 'Lucy Steel' }).count(), sealedCards: await p.getByText(/Dossier sealed until/).count() }
  } })
}

// 5. GLB 404 / corrupt bytes / never answers.
for (const [label, handler] of [
  ['glb-404', (r) => r.fulfill({ status: 404, body: 'nope' })],
  ['glb-corrupt', (r) => r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from('glTF\x02\x00\x00\x00garbage-garbage-garbage') })],
  ['glb-html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html></html>' })],
]) {
  await run(label, { launch: { args: ['--enable-unsafe-swiftshader'] }, init: [ALL], fn: async (p) => {
    await p.route(/steel-ball\.glb$/, handler)
    await p.goto(B + '/spin/rotational-dynamics'); await p.waitForTimeout(6000)
    const a1 = await p.getByText(/^-?\d+\.\d rad$/).first().innerText(); await p.waitForTimeout(1500)
    const a2 = await p.getByText(/^-?\d+\.\d rad$/).first().innerText()
    return { status: await p.getByRole('status').allInnerTexts(), stillAnimates: a1 !== a2, canvas: await p.locator('canvas').count() }
  } })
}

// 6. Lazy chunk fails to load (offline after first paint), then network returns.
await run('chunk-offline', { init: [ALL], fn: async (p, ctx) => {
  await p.goto(B + '/', { waitUntil: 'networkidle' })
  await ctx.setOffline(true)
  await p.getByRole('navigation').first().getByRole('link', { name: /The Spin/ }).click(); await p.waitForTimeout(2500)
  const offlineText = await p.locator('body').innerText()
  await ctx.setOffline(false)
  const retry = p.getByRole('button', { name: /retry|reload|try again/i }).or(p.getByRole('link', { name: /retry|reload|try again/i }))
  const hasRetry = await retry.count()
  if (hasRetry) await retry.first().click(); else await p.reload()
  await p.waitForTimeout(2500)
  return { offline: offlineText.replace(/\s+/g, ' ').slice(0, 200), hasRetry, afterRecovery: (await p.locator('h1').allInnerTexts()).join('/') }
} })

// 7. Network drops while the GLB is downloading; navigate away mid-load.
await run('leave-during-glb', { launch: { args: ['--enable-unsafe-swiftshader'] }, init: [ALL], fn: async (p) => {
  await p.route(/steel-ball\.glb$/, async (r) => { await new Promise((x) => setTimeout(x, 3000)); await r.continue().catch(() => {}) })
  await p.goto(B + '/spin/rotational-dynamics'); await p.waitForTimeout(800)
  await p.getByRole('navigation').first().getByRole('link', { name: /About/ }).click(); await p.waitForTimeout(4000)
  return { url: p.url(), canvases: await p.locator('canvas').count() }
} })

// 8. Reduced motion: does anything still animate by itself?
await run('reduced-motion', { ctxOpts: { reducedMotion: 'reduce' }, launch: { args: ['--enable-unsafe-swiftshader'] }, init: [ALL], fn: async (p) => {
  await p.goto(B + '/spin/rotational-dynamics'); await p.waitForTimeout(6000)
  const a1 = await p.getByText(/^-?\d+\.\d rad$/).first().innerText(); await p.waitForTimeout(1500)
  const a2 = await p.getByText(/^-?\d+\.\d rad$/).first().innerText()
  await p.goto(B + '/', { waitUntil: 'networkidle' })
  const marqueeAnim = await p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running' && parseFloat(getComputedStyle(e).animationDuration) > 0.02).map((e) => e.className.toString().slice(0, 50)).slice(0, 5))
  return { spinAngle: [a1, a2], spinAutoRotates: a1 !== a2, homeRunningCssAnimations: marqueeAnim }
} })

// 9. Back/forward across sections, and reload mid-transition.
await run('history', { init: [ALL], fn: async (p) => {
  const seq = ['/race', '/race/4th-stage', '/dossiers/gyro-zeppeli', '/spin/golden-ratio', '/about']
  await p.goto(B + '/')
  for (const u of seq) { await p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')) }, u); await p.waitForTimeout(400) }
  const back = []
  for (let i = 0; i < 5; i++) { await p.goBack(); await p.waitForTimeout(500); back.push(new URL(p.url()).pathname + ':' + (await p.locator('h1').first().innerText().catch(() => '?')).replace(/\s+/g, ' ')) }
  for (let i = 0; i < 5; i++) await p.goForward()
  await p.waitForTimeout(800)
  await p.reload(); await p.waitForTimeout(200); await p.reload({ waitUntil: 'networkidle' })
  return { back, final: new URL(p.url()).pathname, h1: await p.locator('h1').first().innerText() }
} })

// 10. Two tabs: stale tab overwrites progress set in the other tab.
await run('two-tabs', { init: [], fn: async (p, ctx) => {
  await p.goto(B + '/dossiers', { waitUntil: 'networkidle' })
  const p2 = await ctx.newPage(); await p2.goto(B + '/dossiers', { waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'Set my chapter' }).first().click(); await p.getByRole('dialog').getByRole('slider').fill('50'); await p.keyboard.press('Escape')
  const afterTab1 = await p.evaluate(() => JSON.parse(localStorage.getItem('tca.spoilers.v1')).maxChapter)
  await p2.bringToFront(); await p2.waitForTimeout(300)
  const tab2SeesLucy = await p2.getByRole('heading', { name: 'Lucy Steel' }).count()
  await p2.getByRole('button', { name: 'Set my chapter' }).first().click(); await p2.getByRole('dialog').getByRole('slider').fill('3'); await p2.keyboard.press('Escape')
  await p.reload({ waitUntil: 'networkidle' })
  return { storedAfterTab1: afterTab1, tab2SeesLucyWithoutReload: tab2SeesLucy, storedAfterTab2: await p.evaluate(() => JSON.parse(localStorage.getItem('tca.spoilers.v1')).maxChapter) }
} })

fs.writeFileSync('qa-report/logs/negative.json', JSON.stringify(results, null, 2))
