import { chromium } from '@playwright/test'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p = await ctx.newPage()
for (const r of ['race', 'race/4th-stage']) {
  await p.goto('http://localhost:4173/' + r, { waitUntil: 'networkidle' })
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${process.argv[2]}/${r.replace('/', '_')}.png` })
}
await b.close()
