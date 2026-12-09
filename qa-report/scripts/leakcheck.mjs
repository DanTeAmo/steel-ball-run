// Spoiler leak scan: at a given progress, load pages and search the full DOM (text + attributes + title) for names first seen later.
import { chromium } from '@playwright/test'
const BASE='http://localhost:4173'
const cases=[
 {ch:1, route:'/dossiers/gyro-zeppeli', forbid:['Ball Breaker',"Saint's Corpse",'Funny Valentine','Lucy']},
 {ch:25, route:'/dossiers/funny-valentine', forbid:['Dirty Deeds','D4C','Love Train']},
 {ch:36, route:'/dossiers/lucy-steel', forbid:['Ticket to Ride']},
 {ch:0, route:'/about', forbid:['Funny Valentine','Lucy Steel','Dirty Deeds','Tusk','Love Train','Ball Breaker']},
 {ch:0, route:'/race', forbid:['Funny Valentine','Lucy','Dirty Deeds','Gettysburg','Love Train','trinity','d4c']},
 {ch:0, route:'/dossiers', forbid:['Funny Valentine','Lucy Steel','Dirty Deeds','Tusk']},
 {ch:0, route:'/', forbid:['Funny Valentine','Lucy Steel','Dirty Deeds','Love Train']},
 {ch:30, route:'/race/moments/love-train', forbid:['Love Train','love train']},
 {ch:30, route:'/spin', forbid:['Ball Breaker','Love Train','Golden Spin']},
 {ch:30, route:'/spin/golden-ratio', forbid:['Ball Breaker','Love Train']},
]
const b=await chromium.launch()
for (const c of cases){
  const ctx=await b.newContext()
  await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:${c.ch},revealed:[],configured:true}))`)
  const p=await ctx.newPage(); await p.goto(BASE+c.route,{waitUntil:'networkidle'}); await p.waitForTimeout(800)
  const html=(await p.content())+' TITLE:'+(await p.title())
  const hits=c.forbid.filter(f=>html.toLowerCase().includes(f.toLowerCase())).map(f=>{const i=html.toLowerCase().indexOf(f.toLowerCase());return f+' => …'+html.slice(Math.max(0,i-90),i+40).replace(/\s+/g,' ')+'…'})
  console.log(`ch${c.ch} ${c.route}: ${hits.length?'LEAK':'clean'}`); hits.forEach(h=>console.log('   ',h))
  if(hits.length) await p.screenshot({path:`qa-report/screenshots/leak-ch${c.ch}${c.route.replace(/\W+/g,'_')}.png`,fullPage:true})
  await ctx.close()
}
await b.close()
