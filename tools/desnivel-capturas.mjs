// Use a separate temporary browser profile for every pass. Arguments: output folder, then metres + p or t.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'
const [folder,...points]=process.argv.slice(2)
if(!folder||!points.length)throw Error('node tools/desnivel-capturas.mjs ronda 735p 750t')
const dest='qa/desnivel/rsi/'+folder
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const width=+(process.env.WIDTH||1280)
 const p=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}})
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 p.on('console',m=>{
   if(m.type()==='error'&&/WebGL|shader/i.test(m.text())){console.error(m.text());process.exitCode=1}
 })
 const file=process.env.DESNIVEL_HTML||(process.env.INITIAL?'qa/desnivel/rsi/00-base/Desnivel-Offline.html':'docs/Desnivel.html')
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.evaluate(()=>document.fonts.ready)
 await p.click('#keyboard');await p.click('#pov');await p.click('#start')
 await p.waitForTimeout(900)
 await p.evaluate(()=>{
   window.requestAnimationFrame=()=>1
   window.trace={initial:{...__dh.r},seed:123,dt:1/120,keys:['s','turn','go','brake','jump'],steps:[],shots:{}}
 })
 await p.waitForTimeout(200)
 for(const mark of points){
   const state=await p.evaluate(([mark,blocks,bridge])=>{
     const m=mark.endsWith('p')?'pov':'chase'
     const same=__dh.r.s>=parseInt(mark)?JSON.stringify(__dh.r):null
     if(__dh.view!==m)document.querySelector('#swap').click()
     __dh.simulate(r=>{
       const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
       const goal=next?(next[1]<0?1:-1)*1.9:bridge&&r.s>=700&&r.s<760?-3:0
       const u={turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:1,brake:0,jump:!bridge&&r.s>=733&&r.s<733.2&&!r.hold}
       trace.steps.push([r.s,u.turn,u.go,u.brake,u.jump])
       return u
     },parseInt(mark))
     if(same&&same!==JSON.stringify(__dh.r))throw Error('La cámara cambió la simulación')
     const r=__dh.r
     trace.shots[mark]={...r}
     return [r.s,r.t,r.x,r.v,r.y,r.vy,r.impact,r.falls]
   },[mark,blocks,!!process.env.BRIDGE])
   if(state.at(-1)||state[0]-parseInt(mark)>.3)throw Error(mark+' '+state)
   console.log(mark,state.map(x=>x.toFixed(2)).join(' '))
   await p.screenshot({path:dest+'/'+mark+'.jpg',quality:94})
 }
 fs.writeFileSync(dest+'/trace.json',JSON.stringify(await p.evaluate(()=>trace)))
}finally{await browser.close()}
