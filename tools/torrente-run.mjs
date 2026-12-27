import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {gates,length} from '../src/torrente/course.mjs'

// Drive through ordinary browser input for a full timed descent. Use #qa to
// read telemetry only. No scene changes, camera permissions or clock overrides.
const output='qa/torrente/'
mkdirSync(output,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL('Torrente-Offline.html').href+'#qa')
 await p.click('#keys')
 await p.waitForFunction(()=>torrente.mode==='ride')
 await p.keyboard.down('Space')
 await p.evaluate(({gates,length})=>{
  const telemetry=window.log={frames:[],jumps:[],zones:[],slowest:0}
  let last=performance.now(),dir=0
  function control(now){
   const f=torrente.state
   if(torrente.mode!=='ride')return
   if(f.air&&!telemetry.jumps.includes(f.air.lip))telemetry.jumps.push(f.air.lip)
   if(!telemetry.zones.includes(f.zone))telemetry.zones.push(f.zone)
   telemetry.frames.push(now-last)
   telemetry.slowest=Math.max(now-last,telemetry.slowest)
   last=now
   const next=gates[f.next]||{s:length,u:0},prev=gates[f.next-1]||{s:0,u:0}
   const progress=Math.max(0,Math.min(1,(f.s-prev.s+f.speed*.17)/(next.s-prev.s)))
   const diff=prev.u+(next.u-prev.u)*progress-f.u-f.vel*.2
   const target=Math.abs(diff)>.24?Math.sign(diff):0
   if(dir!==target){
    if(dir)window.dispatchEvent(new KeyboardEvent('keyup',{code:dir>0?'ArrowRight':'ArrowLeft'}))
    if(target)window.dispatchEvent(new KeyboardEvent('keydown',{code:target>0?'ArrowRight':'ArrowLeft'}))
    dir=target
   }
   requestAnimationFrame(control)
  }
  requestAnimationFrame(control)
 },{gates,length})
 for(const s of [26,325,555,910,999,1341,1728,2144,2180,2340]){
  await p.waitForFunction(s=>torrente.state.s>=s,s,{timeout:150000})
  await p.screenshot({path:output+'run-'+s+'.jpg',quality:94})
  console.log(s,await p.evaluate(()=>[torrente.state.hit,torrente.state.passed,torrente.stats]))
 }
 await p.waitForFunction(()=>torrente.mode==='result')
 await p.screenshot({path:output+'run-result.jpg',quality:92})
 const result=await p.evaluate(()=>{
  const frames=log.frames.sort((a,b)=>a-b)
  return {state:torrente.state,frames:frames.length,median:frames[frames.length>>1],p95:frames[Math.floor(frames.length*.95)],slowest:log.slowest,jumps:log.jumps,zones:log.zones}
 })
 console.log(result)
 writeFileSync(output+'run.json',JSON.stringify(result,null,2))
 assert.equal(result.state.passed,gates.length)
 assert.equal(result.state.hit,0)
 assert.equal(result.jumps.length,4)
 assert.equal(result.zones.length,12)
 assert.deepEqual(errors,[])
}finally{await b.close()}
