// Rendered width of each dossier portrait and the file the browser picked (PERF-1 check).
import { chromium, devices } from '@playwright/test'
const b = await chromium.launch()
for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', devices['Pixel 7']]]) {
  const ctx = await b.newContext(opts)
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
  const p = await ctx.newPage()
  const bytes = {}
  p.on('response', async (r) => { if (r.url().includes('/characters/')) bytes[r.url().split('/').pop()] = Number(r.headers()['content-length'] ?? 0) })
  for (const route of ['/', '/dossiers', '/dossiers/johnny-joestar']) {
    await p.goto('http://localhost:4173' + route, { waitUntil: 'networkidle' })
    await p.waitForTimeout(500)
    const imgs = await p.$$eval('img[srcset]', (l) => l.map((i) => `${Math.round(i.getBoundingClientRect().width)}px→${i.currentSrc.split('/').pop()}`))
    console.log(name, route, imgs.join('  '))
  }
  console.log(name, 'transferred kB', Math.round(Object.values(bytes).reduce((a, x) => a + x, 0) / 1024), Object.keys(bytes).join(' '))
  await ctx.close()
}
await b.close()
