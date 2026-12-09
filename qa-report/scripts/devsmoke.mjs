import { chromium } from '@playwright/test'
const b=await chromium.launch(); const p=await b.newPage(); const errs=[]
p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GL Driver|GPU stall|GroupMarker|ReadPixels/.test(m.text()))errs.push(m.type()+': '+m.text().slice(0,250))}); p.on('pageerror',e=>errs.push('pageerror: '+e.message))
for(const r of ['/','/race','/race?map=modern','/dossiers','/dossiers/johnny-joestar','/spin/rotational-dynamics','/spin/golden-ratio','/spin/spiral-geometry','/about','/x']){await p.goto('http://localhost:5179'+r,{waitUntil:'networkidle'}).catch(e=>errs.push('nav '+r+' '+e)); await p.waitForTimeout(1500); console.log(r,'errors so far',errs.length)}
console.log(errs.join('\n')); await b.close()
