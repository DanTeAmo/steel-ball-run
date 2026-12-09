import { chromium, firefox, webkit } from '@playwright/test'
for (const [n,e] of Object.entries({chromium,firefox,webkit})){const b=await e.launch();const p=await b.newPage({viewport:{width:1440,height:900}})
await p.goto('http://localhost:4173/spin/rotational-dynamics',{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready)
const lab=p.locator("aside label, aside span, aside dt").filter({hasText:/^Angular velocity/}).first(); await lab.screenshot({path:`qa-report/screenshots/glyph-omega-${n}.png`})
const info=await lab.evaluate(el=>({text:el.textContent,font:getComputedStyle(el).fontFamily,transform:getComputedStyle(el).textTransform, hasW: document.fonts.check('16px "Big Shoulders Display"','ω')}))
console.log(n,JSON.stringify(info)); await b.close()}
