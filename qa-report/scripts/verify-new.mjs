import { chromium } from '@playwright/test'
const b=await chromium.launch()
for (const [ch,r,needle] of [[55,'/dossiers/lucy-steel','Love Train'],[83,'/race/moments/ball-breaker','killed by Valentine'],[10,'/dossiers/johnny-joestar','Tusk'],[10,'/dossiers/diego-brando','Scary Monsters']]){
 const ctx=await b.newContext({viewport:{width:1440,height:900}}); await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:${ch},revealed:[],configured:true}))`)
 const p=await ctx.newPage(); await p.goto('http://localhost:4173'+r,{waitUntil:'networkidle'}); await p.waitForTimeout(600)
 const t=(await p.locator('main').innerText()).replace(/\s+/g,' '); const i=t.indexOf(needle)
 console.log(`ch${ch} ${r} "${needle}":`, i>=0?'VISIBLE …'+t.slice(Math.max(0,i-90),i+40)+'…':'not visible')
 if(i>=0) await p.screenshot({path:`qa-report/screenshots/NEW-ch${ch}${r.replace(/\W+/g,'_')}.png`,fullPage:true}); await ctx.close()}
await b.close()
