import { chromium } from '@playwright/test'
const b=await chromium.launch(); const stages=JSON.parse((await import('node:fs')).readFileSync('src/data/race-stages.json','utf8'))
for (const [ch,stage] of [[95,4],[5,9],[5,1]]){
 const ctx=await b.newContext({viewport:{width:1440,height:900}})
 await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:true,maxChapter:${ch},revealed:[],configured:true}));localStorage.setItem('sbr:race:only-selected','true')`)
 const p=await ctx.newPage(); const ord=['1st','2nd','3rd','4th','5th','6th','7th','8th','9th'][stage-1]
 await p.goto(`http://localhost:4173/race/${ord}-stage?map=modern`,{waitUntil:'networkidle'}); await p.waitForTimeout(2500)
 const markers=await p.locator('.map-marker').allInnerTexts(); const route=stages.find(s=>s.number===stage).routeLocationIds.length
 console.log(`ch${ch} stage ${stage} (only-mode): markers=${markers.length} (route has ${route})`, JSON.stringify(markers.map(m=>m.replace(/\s+/g,' ')).slice(0,6)))
 await ctx.close()}
await b.close()
