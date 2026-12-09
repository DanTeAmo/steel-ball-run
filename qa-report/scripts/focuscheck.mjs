import { chromium } from '@playwright/test'
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}})
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p=await ctx.newPage(); await p.goto('http://localhost:4173/race',{waitUntil:'networkidle'})
const link=p.getByRole('link',{name:/Cañon City to Kansas City/}).first()
await link.focus(); console.log('before Enter, focused:', await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,120)))
await p.keyboard.press('Enter'); await p.waitForTimeout(800)
console.log('url', p.url()); console.log('after Enter, focused:', await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,120)))
await p.keyboard.press('Tab'); console.log('next Tab lands on:', await p.evaluate(()=>(document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent||'').trim().slice(0,80)))
// tab-through count on race page: any trap? press Tab 200 times and record unique elements
const seen=new Set(); for(let i=0;i<200;i++){await p.keyboard.press('Tab'); seen.add(await p.evaluate(()=>document.activeElement?.tagName+':'+(document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent||'').trim().slice(0,30)))}
console.log('unique tab stops in 200 presses:', seen.size)
await b.close()
