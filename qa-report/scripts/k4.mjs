import { chromium } from '@playwright/test'
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:3840,height:2160}})
await p.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
for (const r of ['/race','/race?map=modern']){
await p.goto('http://localhost:4173'+r,{waitUntil:'networkidle'}); await p.waitForTimeout(1500)
const info=await p.evaluate(()=>{const d=document.documentElement;const res={sw:d.scrollWidth,cw:d.clientWidth,iw:innerWidth,sh:d.scrollHeight,ih:innerHeight};
 // find the outermost element extending past clientWidth whose ancestors don't clip
 const out=[];for(const el of document.querySelectorAll('body *')){const r=el.getBoundingClientRect();if(r.right>d.clientWidth+1){let a=el.parentElement,clipped=false;while(a&&a!==document.body){const cs=getComputedStyle(a);if(/hidden|clip|auto|scroll/.test(cs.overflowX)){clipped=true;break}a=a.parentElement}if(!clipped)out.push(el.tagName+'.'+String(el.className).slice(0,80)+' r='+Math.round(r.right)+' w='+Math.round(r.width))}}return {...res,unclipped:out.slice(0,5)}})
console.log(r,JSON.stringify(info))
await p.screenshot({path:`qa-report/screenshots/BUG-4k-overflow${r.replace(/\W+/g,'_')}.png`})}
await b.close()
