// BUG-007 / BUG-008 / BUG-024 browser checks. cwd = repo root.
import { chromium } from '@playwright/test'
const BASE = 'http://localhost:4173'
const b = await chromium.launch()
// BUG-008
{
  const ctx = await b.newContext()
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:10,revealed:['event:ev-d4c'],configured:true}))`)
  const p = await ctx.newPage()
  await p.goto(BASE + '/race/moments/d4c'); await p.waitForSelector('main h1')
  const cap = await p.locator('figcaption').first().innerText()
  const img = await p.locator('main figure img').count()
  const summary = await p.locator('main p.editorial').first().innerText()
  console.log('BUG-008 caption:', JSON.stringify(cap), '| imgs:', img, '| summary:', JSON.stringify(summary))
  await ctx.close()
}
// BUG-024
{
  const p = await b.newPage()
  for (const r of ['/spin/rotational-dynamics', '/spin/golden-ratio', '/spin/spiral-geometry']) {
    await p.goto(BASE + r); await p.waitForSelector('main h1'); await p.waitForTimeout(500)
    const t = await p.evaluate(() => document.body.innerText.match(/[^\n]{0,25}[ΩΦΘ][^\n]{0,10}/g))
    console.log('BUG-024', r, JSON.stringify(t))
  }
  await p.close()
}
// BUG-007
{
  const ctx = await b.newContext({ reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  await p.goto(BASE + '/spin/rotational-dynamics')
  await p.getByText(/loading the steel ball/).waitFor({ state: 'detached', timeout: 45000 }).catch(() => {})
  const loc = p.getByText(/^-?\d+\.\d rad$/).first()
  const a = await loc.innerText(); await p.waitForTimeout(2000); const c = await loc.innerText()
  console.log('BUG-007 reduced motion swept angle', a, '->', c)
  await ctx.close()
}
await b.close()
