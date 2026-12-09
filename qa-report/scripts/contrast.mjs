// Lists axe color-contrast and target-size nodes per route (desktop, spoilers off).
// Usage: node qa-report/scripts/contrast.mjs <axe.min.js path>
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const axe = readFileSync(process.argv[2], 'utf8')
const routes = ['/', '/race', '/race/4th-stage', '/race/moments/race-start', '/dossiers', '/dossiers/gyro-zeppeli', '/dossiers/funny-valentine', '/dossiers/lucy-steel', '/spin', '/spin/golden-ratio', '/spin/rotational-dynamics', '/spin/spiral-geometry', '/about', '/nope']
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p = await ctx.newPage()
let total = 0
for (const r of routes) {
  await p.goto('http://localhost:4173' + r, { waitUntil: 'networkidle' })
  await p.waitForTimeout(800)
  await p.addScriptTag({ content: axe })
  const res = await p.evaluate(async () => {
    const out = await window.axe.run(document, { runOnly: ['color-contrast', 'target-size'] })
    return out.violations.flatMap((v) => v.nodes.map((n) => `${v.id} | ${n.target.join(' ')} | ${(n.any[0]?.message ?? '').slice(0, 110)}`))
  })
  total += res.length
  console.log(`\n## ${r}: ${res.length}`)
  for (const x of res) console.log('  ' + x)
}
console.log('\nTOTAL', total)
await b.close()
