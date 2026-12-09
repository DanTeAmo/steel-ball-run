import { chromium } from '@playwright/test'
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}})
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p=await ctx.newPage(); p.setDefaultTimeout(4000); const cdp=await ctx.newCDPSession(p); await cdp.send('Performance.enable')
const m=async()=>{await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(300);const {metrics}=await cdp.send('Performance.getMetrics');const o=Object.fromEntries(metrics.map(x=>[x.name,x.value]));return o.JSEventListeners}
await p.goto('http://localhost:4173/race/4th-stage',{waitUntil:'networkidle'}); await p.waitForTimeout(1000)
const acts={
 checkboxes: async()=>{const c=p.locator('main input[type=checkbox]:visible');const n=await c.count();for(let i=0;i<n;i++)await c.nth(i).click().catch(()=>{})},
 scrubber: async()=>{await p.locator('input.scrubber').fill(String(10+Math.floor(Math.random()*80))).catch(()=>{})},
 mapSwitch: async()=>{await p.getByRole('button',{name:/modern map/i}).first().click().catch(()=>{});await p.waitForTimeout(500);await p.getByRole('button',{name:/1890 map/i}).first().click().catch(()=>{});await p.waitForTimeout(500)},
 starHover: async()=>{const s=p.getByRole('region',{name:/1890 map/}).getByRole('button');const n=await s.count();for(let i=0;i<Math.min(n,12);i++)await s.nth(i).hover().catch(()=>{})},
 resetView: async()=>{await p.getByRole('button',{name:/reset map view/i}).click().catch(()=>{})},
 stagePick: async()=>{await p.getByRole('link',{name:/Kansas City/}).first().click().catch(()=>{});await p.waitForTimeout(300);await p.getByRole('link',{name:/San Diego Beach/}).first().click().catch(()=>{})},
}
for(const [k,f] of Object.entries(acts)){const a=await m(); for(let i=0;i<15;i++) await f(); const z=await m(); console.log(k.padEnd(11),a,'->',z, z-a>40?'  <-- grows':'')}
await b.close()
