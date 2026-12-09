import { chromium } from '@playwright/test'
const B='http://localhost:4173'; const b=await chromium.launch()
const mk=async(state, extra={})=>{const ctx=await b.newContext({viewport:{width:1440,height:900},...extra}); await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify(${JSON.stringify(state)}));${extra.init||''}`); return ctx.newPage()}
// R1: only-selected mode place leak
{const p=await mk({enabled:true,maxChapter:5,revealed:[],configured:true}); await p.addInitScript(`localStorage.setItem('sbr:race:only-selected','true')`)
 await p.goto(B+'/race/1st-stage?place=trinity-church',{waitUntil:'networkidle'}); await p.waitForTimeout(800)
 const n=await p.getByRole('heading',{name:/Trinity Church/}).count(); console.log('R1 only-selected ch5 Trinity heading count:',n); if(n) await p.screenshot({path:'qa-report/screenshots/BUG-place-leak-only-selected.png'})
 await p.evaluate(()=>localStorage.setItem('sbr:race:only-selected','false')); await p.reload({waitUntil:'networkidle'}); await p.waitForTimeout(800)
 console.log('R1 control (mode off) Trinity heading count:', await p.getByRole('heading',{name:/Trinity Church/}).count()); await p.context().close()}
// S1: iterations > 8
{const p=await mk({enabled:false,maxChapter:95,revealed:[],configured:true}); await p.goto(B+'/spin/golden-ratio',{waitUntil:'networkidle'}); await p.waitForTimeout(1500)
 const sl=p.getByRole('slider',{name:/Iteration/i}); const max=await sl.getAttribute('max'); const cnt=()=>p.locator('main svg rect').count()
 await sl.fill('8'); await p.waitForTimeout(600); const a=await cnt(); await sl.fill(max); await p.waitForTimeout(800); const c=await cnt()
 console.log('S1 rects at 8:',a,' at',max,':',c, ' buttons:', (await p.getByRole('button',{name:/Resume|Animate|Pause/}).allInnerTexts()).join('|')); await p.screenshot({path:'qa-report/screenshots/BUG-golden-iterations.png'}); await p.context().close()}
// M1: MomentPage withheld art caption
{const p=await mk({enabled:true,maxChapter:72,revealed:[],configured:true}); for(const s of ['infinite-rotation','ticket-to-ride','love-train','d4c']){await p.goto(B+'/race/moments/'+s,{waitUntil:'networkidle'}); await p.waitForTimeout(500); const t=await p.locator('main').innerText(); const m=t.match(/.{0,60}artwork by Hirohiko Araki.{0,10}/g); console.log('M1',s, m)} await p.context().close()}
await b.close()
