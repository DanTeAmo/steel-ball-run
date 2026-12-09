import { chromium } from '@playwright/test'
const b=await chromium.launch()
for (const [r,vp] of [['/',{width:390,height:844}],['/dossiers',{width:390,height:844}],['/about',{width:390,height:844}]]){
 const ctx=await b.newContext({viewport:vp}); await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
 const p=await ctx.newPage(); await p.goto('http://localhost:4173'+r,{waitUntil:'networkidle'}); await p.waitForTimeout(800)
 const res=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>[Math.round(e.transferSize/1024),e.name.replace(location.origin,'')]).sort((a,b)=>b[0]-a[0]).slice(0,7))
 const lcp=await p.evaluate(()=>new Promise(r=>new PerformanceObserver(l=>{const e=l.getEntries().at(-1);r(e.element?e.element.tagName+' '+(e.url||e.element.className?.toString().slice(0,60)):'?')}).observe({type:'largest-contentful-paint',buffered:true})))
 const fonts=await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/woff/.test(e.name)).length)
 console.log(r,'LCP element:',lcp,'| font files:',fonts); res.forEach(x=>console.log('   ',x[0]+'KB',x[1])); await ctx.close()}
await b.close()
