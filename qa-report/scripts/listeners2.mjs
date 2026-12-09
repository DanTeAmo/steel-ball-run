import { chromium } from '@playwright/test'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']}); const ctx=await b.newContext({viewport:{width:1440,height:900}})
await ctx.addInitScript(`localStorage.setItem('tca.spoilers.v1',JSON.stringify({enabled:false,maxChapter:95,revealed:[],configured:true}))`)
const p=await ctx.newPage(); p.setDefaultTimeout(5000); const cdp=await ctx.newCDPSession(p); await cdp.send('Performance.enable')
const m=async()=>{await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(300);const {metrics}=await cdp.send('Performance.getMetrics');const o=Object.fromEntries(metrics.map(x=>[x.name,x.value]));return o.JSEventListeners+'L/'+o.Nodes+'N/'+(o.JSHeapUsedSize/1048576).toFixed(1)+'MB'}
const go=async u=>{await p.evaluate(x=>{history.pushState({},'',x);dispatchEvent(new PopStateEvent('popstate'))},u);await p.waitForTimeout(700)}
await p.goto('http://localhost:4173/about',{waitUntil:'networkidle'})
const base=await m(); console.log('about baseline',base)
const loops={
 __dossiers: async()=>{await go('/dossiers');await p.waitForTimeout(800);await go('/about')},
 character: async()=>{await go('/dossiers/gyro-zeppeli');await go('/about')},
 golden: async()=>{await go('/spin/golden-ratio');await p.getByRole('button',{name:'Animate construction'}).click().catch(()=>{});await p.waitForTimeout(300);await go('/about')},
 spiral: async()=>{await go('/spin/spiral-geometry');await go('/about')},
 rotation: async()=>{await go('/spin/rotational-dynamics');await p.waitForTimeout(1200);await go('/about')},
 home: async()=>{await go('/');await p.waitForTimeout(1200);await go('/about')},
 resize: async()=>{for(const w of [400,1200,800,1440])await p.setViewportSize({width:w,height:900})},
 spoilerPanel: async()=>{await p.getByRole('button',{name:/Spoilers/}).first().click();await p.keyboard.press('Escape')},
}
for(const [k,f] of Object.entries(loops).filter(([k])=>(process.env.ONLY||k).split(",").includes(k))){const a=await m(); for(let i=0;i<Number(process.env.N||10);i++) await f(); await go('/about'); console.log(k.padEnd(13),'before',a,'after 10x',await m())}
await b.close()
