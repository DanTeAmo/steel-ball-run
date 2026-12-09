import { chromium } from '@playwright/test'
const B='http://localhost:4173'; const b=await chromium.launch()
for (const only of [true,false]) {
 const ctx=await b.newContext({viewport:{width:1440,height:900}})
 await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:5,revealed:[],configured:true}));localStorage.setItem('sbr:race:only-selected','${only}')`)
 const p=await ctx.newPage(); await p.goto(B+'/race/1st-stage?place=trinity-church',{waitUntil:'networkidle'}); await p.waitForTimeout(1500)
 const t=await p.locator('main').innerText(); const i=t.indexOf('Trinity Church')
 const hs=await p.getByRole('heading').allInnerTexts()
 console.log(`only=${only}: headings=`,JSON.stringify(hs.filter(h=>/Trinity|Sealed|place/i.test(h))),' sealed text present:',/sealed/i.test(t))
 await p.screenshot({path:`qa-report/screenshots/R1-place-only-${only}.png`}); await ctx.close()
}
// M1: moment revealed by hand while dossier sealed
const ctx=await b.newContext(); const p=await ctx.newPage()
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:10,revealed:[],configured:true}))`)
await p.goto(B+'/race/moments/d4c',{waitUntil:'networkidle'}); await p.waitForTimeout(500)
const btn=p.getByRole('button',{name:/Reveal/i}).first(); console.log('reveal buttons:',await p.getByRole('button',{name:/Reveal/i}).count()); await btn.click().catch(()=>{}); await p.waitForTimeout(800)
const txt=await p.locator('main').innerText(); console.log('M1 after reveal at ch10, figcaption:', await p.locator('figcaption').allInnerTexts(), ' img alts:', await p.locator('main img').evaluateAll(a=>a.map(i=>i.alt)))
await p.screenshot({path:'qa-report/screenshots/M1-moment-caption.png',fullPage:true})
await b.close()
