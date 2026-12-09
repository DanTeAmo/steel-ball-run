import { chromium } from '@playwright/test'
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}})
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:45,revealed:[],configured:true}))`)
const p=await ctx.newPage(); await p.goto('http://localhost:4173/race/6th-stage',{waitUntil:'networkidle'}); await p.waitForTimeout(1000)
const t=await p.locator('main').innerText(); const i=t.search(/Mackinac/i); console.log('6th stage at ch45 mentions Mackinac:', i>=0, i>=0?t.slice(Math.max(0,i-120),i+160).replace(/\s+/g,' '):'')
await p.screenshot({path:'qa-report/screenshots/BUG-mackinac-ch45.png',fullPage:false}); await b.close()
