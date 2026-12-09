import { chromium } from '@playwright/test'
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:900}})
await p.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
for (const r of ['/spin','/spin/golden-ratio','/spin/rotational-dynamics','/spin/spiral-geometry','/','/about']){
 await p.goto('http://localhost:4173'+r,{waitUntil:'networkidle'})
 const hits=await p.evaluate(()=>{const out=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!/[α-ωϕ]/.test(n.data))continue;const cs=getComputedStyle(n.parentElement);if(cs.textTransform==='uppercase')out.add(n.data.trim().slice(0,50))}return [...out]})
 console.log(r, JSON.stringify(hits))}
await b.close()
