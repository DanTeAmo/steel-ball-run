// Web-vitals style metrics via PerformanceObserver + CDP throttling. Cold cache each run.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const BASE='http://localhost:4173'
const routes=['/','/race','/race?map=modern','/dossiers','/dossiers/johnny-joestar','/spin/rotational-dynamics','/spin/golden-ratio','/about']
const profiles={ desktop:null, 'mobile-4xCPU-slow4G':{cpu:4,net:{latency:150,downloadThroughput:1.6e6/8,uploadThroughput:750e3/8}} }
const OBS=`window.__v={lcp:0,cls:0,long:0,longMs:0};
new PerformanceObserver(l=>{for(const e of l.getEntries())window.__v.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__v.cls+=e.value}).observe({type:'layout-shift',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__v.long++;window.__v.longMs+=Math.max(0,e.duration-50)}}).observe({type:'longtask',buffered:true});`
const out=[]
const b=await chromium.launch()
for(const [pname,prof] of Object.entries(profiles)){
 for(const r of routes){
  const ctx=await b.newContext({viewport: prof?{width:390,height:844}:{width:1440,height:900}})
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
  await ctx.addInitScript(OBS)
  const p=await ctx.newPage(); const cdp=await ctx.newCDPSession(p)
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
  if(prof){await cdp.send('Emulation.setCPUThrottlingRate',{rate:prof.cpu}); await cdp.send('Network.emulateNetworkConditions',{offline:false,...prof.net})}
  let bytes=0,reqs=0; p.on('response',async res=>{reqs++; const l=Number(res.headers()['content-length']||0); bytes+=l})
  const t0=Date.now()
  await p.goto(BASE+r,{waitUntil:'load',timeout:180000}); const load=Date.now()-t0
  await p.waitForLoadState('networkidle',{timeout:180000}).catch(()=>{}); const idle=Date.now()-t0
  await p.waitForTimeout(1500)
  const v=await p.evaluate(()=>({...window.__v, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, transfer: performance.getEntriesByType('resource').reduce((s,e)=>s+(e.transferSize||0),0)+ (performance.getEntriesByType('navigation')[0]?.transferSize||0)}))
  // interaction latency: click first button in main, measure to next frame
  const inp=await p.evaluate(async()=>{const el=document.querySelector('main button'); if(!el) return null; const t=performance.now(); el.click(); await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0))); return Math.round(performance.now()-t)})
  const rec={profile:pname,route:r,loadMs:load,networkIdleMs:idle,fcp:Math.round(v.fcp||0),lcp:Math.round(v.lcp),cls:+v.cls.toFixed(3),longTasks:v.long,tbtApproxMs:Math.round(v.longMs),transferKB:Math.round(v.transfer/1024),requests:reqs,clickToFrameMs:inp}
  out.push(rec); console.log(JSON.stringify(rec)); await ctx.close()
 }
}
await b.close(); fs.writeFileSync('qa-report/logs/perf.json',JSON.stringify(out,null,2))
