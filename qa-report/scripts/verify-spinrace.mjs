import { chromium } from '@playwright/test'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']}); const p=await b.newPage({viewport:{width:1440,height:900}})
let delayed=0
await p.route(/RotationScene-.*\.js$/, async r=>{delayed++; await new Promise(x=>setTimeout(x,3000)); await r.continue()})
const t0=Date.now(); await p.goto('http://localhost:4173/spin/rotational-dynamics')
await p.getByRole('button',{name:'Pause'}).click(); console.log('clicked pause at',Date.now()-t0,'ms; chunk intercepted:',delayed)
const ang=p.getByText(/^-?\d+\.\d rad$/).first()
for(let i=0;i<12;i++){await p.waitForTimeout(1000); console.log(Math.round((Date.now()-t0)/1000)+'s','angle',await ang.innerText(),'status',await p.getByRole('status').allInnerTexts(), 'btn',await p.getByRole('button',{name:/^(Pause|Resume)$/}).innerText())}
await p.screenshot({path:'qa-report/screenshots/BUG-005-paused-but-spinning.png'})
await b.close()
