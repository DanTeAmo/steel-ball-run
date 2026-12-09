import { chromium } from '@playwright/test'
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}})
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p=await ctx.newPage(); const cdp=await ctx.newCDPSession(p); await cdp.send('Performance.enable')
const m=async()=>{await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(300);const {metrics}=await cdp.send('Performance.getMetrics');const o=Object.fromEntries(metrics.map(x=>[x.name,x.value]));return {listeners:o.JSEventListeners,nodes:o.Nodes,heapMB:+(o.JSHeapUsedSize/1048576).toFixed(1)}}
await p.goto('http://localhost:4173/race/4th-stage',{waitUntil:'networkidle'}); await p.waitForTimeout(1500); console.log('fresh /race/4th-stage',JSON.stringify(await m()))
const go=u=>p.evaluate(x=>{history.pushState({},'',x);dispatchEvent(new PopStateEvent('popstate'))},u)
for(let round=1;round<=4;round++){for(const u of ['/race','/race/2nd-stage','/race/4th-stage','/race/6th-stage','/race/moments/race-start','/dossiers','/race/4th-stage']){await go(u);await p.waitForTimeout(400)} await p.waitForTimeout(1500); console.log('after round',round,JSON.stringify(await m()))}
// within-page: zoom/pan the 1890 map many times
const map=p.getByRole('region',{name:/1890 map/}); const bx=await map.boundingBox()
for(let i=0;i<60;i++){await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await p.mouse.wheel(0,i%2?-400:400);await p.mouse.down();await p.mouse.move(bx.x+bx.width/2+50,bx.y+bx.height/2+30,{steps:3});await p.mouse.up()}
await p.waitForTimeout(1500); console.log('after 60 zoom/pan',JSON.stringify(await m()))
await b.close()
