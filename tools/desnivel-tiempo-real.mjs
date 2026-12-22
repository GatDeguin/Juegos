// Browser clock + keyboard events. The controller only reads telemetry.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {blocks} from '../src/desnivel/race.mjs'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.error)
 await p.goto(pathToFileURL('docs/Desnivel.html').href+'#qa')
 await p.click('#keyboard');await p.click('#start')
 await p.waitForFunction(()=>__dh.count===0)
 const report=await p.evaluate(blocks=>new Promise(resolve=>{
  const start=performance.now(),trace=[],keys=new Set(),intervals=[]
  let last=start,switched=false
  function emit(k,on){
   if(keys.has(k)===on)return
   if(on)keys.add(k);else keys.delete(k)
   window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k,bubbles:true}))
   trace.push([Math.round(performance.now()-start),__dh.r.s,k,on])
  }
  function tick(now){
    const r=__dh.r
    intervals.push(now-last);last=now
    const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+19)
    const goal=next?(next[1]<0?1:-1)*1.96:0
    const steer=goal-r.x-.16*r.vx-r.steer*.61
    emit('w',true);emit('a',steer<-.27);emit('d',steer>.27)
    emit(' ',r.s>732&&r.s<740)
    if(!switched&&r.s>=745){emit('c',true);emit('c',false);switched=true}
    if(r.done||now-start>150000){
      intervals.sort((a,b)=>a-b)
      const q=f=>intervals[Math.floor(intervals.length*f)]
      resolve({done:r.done,falls:r.falls,time:r.t,wallMs:now-start,progress:r.s,view:__dh.view,frames:intervals.length,p50:q(.5),p95:q(.95),trace})
    }else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 }),blocks)
 fs.mkdirSync('qa/desnivel/rsi',{recursive:true})
 fs.writeFileSync((process.env.DESNIVEL_QA||'qa/desnivel/rsi/')+'realtime.json',JSON.stringify(report))
 console.log({...report,trace:report.trace.length})
 if(!report.done)process.exitCode=1
}finally{await b.close()}
