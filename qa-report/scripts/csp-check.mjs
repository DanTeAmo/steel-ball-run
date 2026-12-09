// Opens pages on a deployed URL and lists Content-Security-Policy(-Report-Only) violations.
// Usage: node qa-report/scripts/csp-check.mjs https://example.vercel.app
import { chromium } from '@playwright/test'
const base = process.argv[2]
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => {
  localStorage.setItem('tca.spoilers.v1', JSON.stringify({ enabled: false, maxChapter: 95, revealed: [], configured: true }))
  window.__csp = []
  document.addEventListener('securitypolicyviolation', (e) =>
    window.__csp.push(`${e.effectiveDirective} ← ${e.blockedURI}`),
  )
})
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
for (const r of ['/', '/race', '/race?map=modern', '/race/4th-stage?map=modern', '/dossiers', '/dossiers/lucy-steel', '/spin/golden-ratio', '/spin/rotational-dynamics', '/spin/spiral-geometry', '/about', '/race/moments/d4c']) {
  await p.goto(base + r, { waitUntil: 'networkidle' })
  await p.waitForTimeout(r.includes('rotational') ? 6000 : 2000)
  const v = await p.evaluate(() => [...new Set(window.__csp)])
  console.log(`${r} → ${p.url().replace(base, '')}: ${v.length ? v.join(' | ') : 'no violations'}`)
}
console.log('page errors:', errors.length ? errors : 'none')
await b.close()
