import { chromium } from '@playwright/test'
const b=await chromium.launch(); 
for (const r of ['/','/dossiers']){const ctx=await b.newContext({viewport:{width:390,height:844}}); const p=await ctx.newPage(); const got=[]
p.on('response',x=>{if(/characters\//.test(x.url()))got.push(x.url().split('/').pop())})
await p.goto('http://localhost:4173'+r,{waitUntil:'networkidle'}); await p.waitForTimeout(800); console.log('first visit (ch0, protection on)',r,'downloaded:',got.join(', ')); await ctx.close()}
await b.close()
