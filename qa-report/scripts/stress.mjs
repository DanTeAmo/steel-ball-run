// Stress, leak and race-condition probes against the production preview (Chromium, CDP metrics).
// Usage: node qa-report/scripts/stress.mjs [only=<name>]
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const BASE = 'http://localhost:4173'
const only = process.argv.find((a) => a.startsWith('only='))?.slice(5)
const report = {}

// Counts WebGL contexts created and lost; records Chrome's "too many contexts" warnings via console.
const INIT = `
  window.__gl = { created: 0, lost: 0 };
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const had = this.__ctx;
    const ctx = orig.call(this, type, ...rest);
    if (ctx && !had && /webgl/.test(type)) {
      this.__ctx = true; window.__gl.created++;
      this.addEventListener('webglcontextlost', () => window.__gl.lost++);
    }
    return ctx;
  };
  // track live rAF loops: count callbacks per second
  window.__raf = 0; const oraf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => oraf((t) => { window.__raf++; cb(t) });
  let ti = 0; const oset = window.setInterval.bind(window), oclr = window.clearInterval.bind(window);
  window.__intervals = new Set();
  window.setInterval = (...a) => { const id = oset(...a); window.__intervals.add(id); return id };
  window.clearInterval = (id) => { window.__intervals.delete(id); return oclr(id) };
`

async function setup(progress = { enabled: false, maxChapter: 95, revealed: [], configured: true }) {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1', ${JSON.stringify(JSON.stringify(progress))})`)
  await ctx.addInitScript(INIT)
  const page = await ctx.newPage()
  page.setDefaultTimeout(5000) // an unmounted locator must not hang the run
  const log = { errors: [], warnings: [] }
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message.slice(0, 200)))
  page.on('console', (m) => {
    const t = m.text()
    if (/GL Driver|GPU stall|GroupMarkerNotSet|ReadPixels/.test(t)) return
    if (m.type() === 'error') log.errors.push(t.slice(0, 200))
    if (m.type() === 'warning') log.warnings.push(t.slice(0, 200))
  })
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    await page.waitForTimeout(300)
    const { metrics } = await cdp.send('Performance.getMetrics')
    const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]))
    const extra = await page.evaluate(() => ({
      gl: { ...window.__gl },
      intervals: window.__intervals.size,
      canvases: document.querySelectorAll('canvas').length,
    }))
    return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, docs: m.Documents, ...extra }
  }
  const rafRate = async (ms = 2000) => {
    const a = await page.evaluate(() => window.__raf)
    await page.waitForTimeout(ms)
    const b = await page.evaluate(() => window.__raf)
    return Math.round(((b - a) * 1000) / ms)
  }
  return { browser, page, log, metrics, rafRate, cdp }
}

const nav = (page, name) =>
  page.getByRole('navigation').first().getByRole('link', { name, exact: false }).first().click()

const tests = {
  // 100 client-side page transitions through the header.
  async navigation100() {
    const { browser, page, log, metrics } = await setup()
    await page.goto(BASE + '/')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    const cycle = [/The Race/, /The Dossiers/, /The Spin/, /About/]
    for (let i = 0; i < 100; i++) {
      await nav(page, cycle[i % 4])
      await page.waitForTimeout(120)
    }
    await page.waitForTimeout(1500)
    const after = await metrics()
    await browser.close()
    return { before, after, log }
  },

  // 50 mount/unmount cycles of the Three.js scene (Spin index <-> rotation experiment).
  async spinRemount50() {
    const { browser, page, log, metrics, rafRate } = await setup()
    await page.goto(BASE + '/spin')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    for (let i = 0; i < 50; i++) {
      await page.goto(BASE + '/spin/rotational-dynamics', { waitUntil: 'commit' }).catch(() => {})
      // client-side: use history to avoid full reload where possible
      await page.waitForTimeout(i % 5 === 0 ? 1500 : 250) // sometimes let the GLB finish, sometimes not
      await page.goBack({ waitUntil: 'commit' }).catch(() => {})
      await page.waitForTimeout(100)
    }
    // the above uses full loads; now repeat with client-side navigation only
    await page.goto(BASE + '/spin/rotational-dynamics')
    await page.waitForTimeout(3000)
    const mid = await metrics()
    for (let i = 0; i < 50; i++) {
      await nav(page, /About/)
      await page.waitForTimeout(80)
      await nav(page, /The Spin/)
      await page.getByRole('link', { name: /Rotational/i }).first().click()
      await page.waitForTimeout(i % 5 === 0 ? 2500 : 200)
    }
    await nav(page, /About/)
    await page.waitForTimeout(2000)
    const after = await metrics()
    const idleRaf = await rafRate()
    await browser.close()
    return { before, mid, after, rafPerSecondOnAboutAfter: idleRaf, log }
  },

  // 50 mount/unmount cycles of MapLibre (?map=modern) and of the 1890 map.
  async mapRemount50() {
    const { browser, page, log, metrics, rafRate } = await setup()
    await page.goto(BASE + '/about')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    for (let i = 0; i < 50; i++) {
      await page.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')) }, i % 2 ? '/race?map=modern' : '/race')
      await page.waitForTimeout(i % 5 === 0 ? 2500 : 250)
      await nav(page, /About/)
      await page.waitForTimeout(100)
    }
    await page.waitForTimeout(2000)
    const after = await metrics()
    const idleRaf = await rafRate()
    await browser.close()
    return { before, after, rafPerSecondOnAboutAfter: idleRaf, log }
  },

  // Rotation controls hammered: 100 speed changes, 100 axis/direction changes, pause spam, reset spam.
  async rotationControls() {
    const { browser, page, log, metrics, rafRate } = await setup()
    await page.goto(BASE + '/spin/rotational-dynamics')
    await page.getByText(/^\d\.\d{3} R$/).waitFor()
    await page.waitForTimeout(3000)
    const before = await metrics()
    const slider = page.getByRole('slider', { name: /Angular velocity/ })
    const [min, max] = await slider.evaluate((el) => [el.min, el.max])
    const values = [min, max, '0', '-1', '1e9', 'abc', max, min]
    for (let i = 0; i < 100; i++) await slider.fill(String(values[i % values.length] ?? (i % 10))).catch(() => {})
    const axes = ['x', 'y', 'z']
    for (let i = 0; i < 100; i++) {
      await page.getByRole('button', { name: axes[i % 3], exact: true }).click()
      const dir = page.getByRole('button', { name: /clockwise|counter|reverse|direction|−|\+/i })
      if ((await dir.count()) > 0 && i % 2) await dir.first().click().catch(() => {})
    }
    for (let i = 0; i < 40; i++) await page.getByRole('button', { name: /^(Pause|Resume)$/ }).click()
    for (let i = 0; i < 30; i++) await page.getByRole('button', { name: 'Reset' }).click()
    await page.waitForTimeout(500)
    const readings = await page.locator('aside[aria-label="Experiment controls"]').innerText()
    const finiteProblems = /NaN|Infinity(?! s)|undefined/.test(readings) ? readings.match(/.*(NaN|undefined).*/g) : null
    const rate = await rafRate()
    const after = await metrics()
    await page.screenshot({ path: 'qa-report/screenshots/stress-rotation-after.png' })
    await browser.close()
    return { sliderRange: [min, max], before, after, rafPerSecond: rate, finiteProblems, log }
  },

  // Race: 100 stage switches through the timeline, quickly.
  async stageSwitch100() {
    const { browser, page, log, metrics } = await setup()
    await page.goto(BASE + '/race')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    const stages = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th']
    const urls = []
    for (let i = 0; i < 100; i++) {
      const s = stages[(i * 4) % 9]
      await page.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')) }, `/race/${s}-stage${i % 3 === 0 ? '?map=modern' : ''}`)
      await page.waitForTimeout(i % 10 === 0 ? 800 : 40)
    }
    await page.waitForTimeout(2500)
    const heading = await page.locator('h2, h3').filter({ hasText: /Stage/ }).first().innerText().catch(() => null)
    urls.push(page.url())
    const after = await metrics()
    await page.screenshot({ path: 'qa-report/screenshots/stress-stage-switch-after.png' })
    await browser.close()
    return { finalUrl: urls[0], stageHeading: heading, before, after, log }
  },

  // Spoiler progress: 100 changes of the chapter slider + toggles, then check consistency with storage.
  async spoilerToggle100() {
    const { browser, page, log, metrics } = await setup({ enabled: true, maxChapter: 10, revealed: [], configured: true })
    await page.goto(BASE + '/dossiers')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    const open = page.getByRole('button', { name: /progress|chapter|spoiler/i }).first()
    await open.click()
    const dialog = page.getByRole('dialog')
    const slider = dialog.getByRole('slider')
    for (let i = 0; i < 100; i++) await slider.fill(String((i * 37) % 96))
    await slider.fill('30')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    const stored = await page.evaluate(() => localStorage.getItem('tca.spoilers.v1'))
    const lucyVisible = await page.getByText('Lucy Steel').count()
    const after = await metrics()
    await browser.close()
    return { stored, lucyTextCountAtCh30: lucyVisible, before, after, log }
  },

  // Seeded monkey test: random valid actions; records the sequence.
  async monkey() {
    let seed = 20261209
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const { browser, page, log, metrics } = await setup()
    await page.goto(BASE + '/')
    await page.waitForLoadState('networkidle')
    const before = await metrics()
    const steps = []
    for (let i = 0; i < 300; i++) {
      const r = rnd()
      try {
        if (r < 0.15) {
          const t = [/The Race/, /The Dossiers/, /The Spin/, /About/][Math.floor(rnd() * 4)]
          steps.push(`nav ${t}`); await nav(page, t)
        } else if (r < 0.2) { steps.push('back'); await page.goBack({ timeout: 3000 }) }
        else if (r < 0.23) { steps.push('forward'); await page.goForward({ timeout: 3000 }) }
        else if (r < 0.26) { const w = 320 + Math.floor(rnd() * 1600); steps.push(`resize ${w}`); await page.setViewportSize({ width: w, height: 700 }) }
        else if (r < 0.75) {
          const els = page.locator('main a:visible, main button:visible:not([disabled])')
          const n = await els.count()
          if (n) {
            const k = Math.floor(rnd() * n)
            const el = els.nth(k)
            const label = ((await el.getAttribute('aria-label')) || (await el.innerText().catch(() => ''))).slice(0, 40)
            const href = await el.getAttribute('href')
            if (href && /^https?:/.test(href)) { steps.push(`skip external ${href}`); continue }
            steps.push(`click "${label}" @${new URL(page.url()).pathname}`)
            await el.click({ timeout: 2000 })
          }
        } else if (r < 0.85) {
          const s = page.locator('main input[type=range]:visible')
          const n = await s.count()
          if (n) { const v = Math.floor(rnd() * 100); steps.push(`slider#${n} ${v}`); await s.nth(Math.floor(rnd() * n)).fill(String(v)).catch(() => {}) }
        } else {
          const box = await page.locator('main').boundingBox()
          if (box) { const x = box.x + rnd() * box.width, y = Math.min(890, box.y + rnd() * 800); steps.push(`drag ${Math.round(x)},${Math.round(y)}`); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y + 40, { steps: 4 }); await page.mouse.up(); await page.mouse.wheel(0, rnd() > 0.5 ? 300 : -300) }
        }
      } catch (e) {
        steps.push(`  (action error: ${String(e).split('\n')[0].slice(0, 100)})`)
      }
      await page.waitForTimeout(60)
      if (log.errors.length && !steps.includes('!! first error')) steps.push('!! first error', ...log.errors.slice(0, 1))
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    const after = await metrics()
    const finalUrl = page.url()
    await browser.close()
    fs.writeFileSync('qa-report/logs/monkey-steps.txt', steps.join('\n'))
    return { seed: 20261209, actions: 300, finalUrl, before, after, log }
  },

  // Race condition: change controls while the Three.js chunk is still in flight.
  async spinLoadRace() {
    const { browser, page, log } = await setup()
    await page.route(/RotationScene-.*\.js$/, async (route) => { await new Promise((r) => setTimeout(r, 4000)); await route.continue() })
    await page.goto(BASE + '/spin/rotational-dynamics')
    await page.getByRole('button', { name: 'x', exact: true }).click()
    await page.getByRole('slider', { name: /Angular velocity/ }).fill('0')
    await page.getByRole('button', { name: 'Pause' }).click().catch(() => {})
    const ui = await page.locator('aside[aria-label="Experiment controls"]').innerText()
    await page.waitForTimeout(7000)
    const reading = page.getByText(/^\d\.\d{3} R$/)
    const r1 = await reading.innerText().catch(() => null)
    const angle1 = await page.locator('aside').getByText(/°|rad$/).first().innerText().catch(() => null)
    await page.waitForTimeout(2000)
    const angle2 = await page.locator('aside').getByText(/°|rad$/).first().innerText().catch(() => null)
    const xPressed = await page.getByRole('button', { name: 'x', exact: true }).getAttribute('aria-pressed')
    await page.screenshot({ path: 'qa-report/screenshots/BUG-spin-load-race.png' })
    // control: same actions after load
    await page.unroute(/RotationScene-.*\.js$/)
    await page.goto(BASE + '/spin/rotational-dynamics')
    await page.waitForTimeout(5000)
    await page.getByRole('button', { name: 'x', exact: true }).click()
    await page.getByRole('slider', { name: /Angular velocity/ }).fill('0')
    await page.waitForTimeout(1500)
    const c1 = await page.locator('aside').getByText(/°|rad$/).first().innerText().catch(() => null)
    await page.waitForTimeout(2000)
    const c2 = await page.locator('aside').getByText(/°|rad$/).first().innerText().catch(() => null)
    const rControl = await reading.innerText().catch(() => null)
    await browser.close()
    return { delayedChunk: { xPressed, uiSnippet: ui.slice(0, 400), angle1, angle2, rPerp: r1 }, control: { angle1: c1, angle2: c2, rPerp: rControl }, log }
  },

  // Soak: rotation running for N minutes; fps + heap sampled every 30 s.
  async soak() {
    const minutes = Number(process.env.SOAK_MIN ?? 10)
    const { browser, page, log, metrics, rafRate } = await setup()
    await page.goto(BASE + '/spin/rotational-dynamics')
    await page.waitForTimeout(5000)
    await page.getByRole('slider', { name: /Angular velocity/ }).fill('100')
    const samples = []
    const t0 = Date.now()
    while (Date.now() - t0 < minutes * 60000) {
      const fps = await rafRate(2000)
      const m = await metrics()
      const r = await page.getByText(/^\d\.\d{3} R$/).innerText().catch(() => null)
      samples.push({ t: Math.round((Date.now() - t0) / 1000), fps, heapMB: m.heapMB, nodes: m.nodes, listeners: m.listeners, rPerp: r })
      await page.waitForTimeout(28000)
    }
    await page.screenshot({ path: 'qa-report/screenshots/soak-end.png' })
    await browser.close()
    return { minutes, samples, log }
  },
}

for (const [name, fn] of Object.entries(tests)) {
  if (only ? !only.split(',').includes(name) : name === 'soak') continue
  const t0 = Date.now()
  try {
    report[name] = await fn()
  } catch (e) {
    report[name] = { crashed: String(e).slice(0, 500) }
  }
  report[name].seconds = Math.round((Date.now() - t0) / 1000)
  console.log(name, JSON.stringify(report[name]).slice(0, 1500))
  fs.writeFileSync(`qa-report/logs/stress${only ? '-' + only.replace(/,/g, '_') : ''}.json`, JSON.stringify(report, null, 2))
}
fs.writeFileSync(`qa-report/logs/stress${only ? '-' + only.replace(/,/g, '_') : ''}.json`, JSON.stringify(report, null, 2))
