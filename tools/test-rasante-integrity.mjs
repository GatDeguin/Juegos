// Compare the archived parent to the new game, including its actual saved
// ghost data. Replaying a time-stamped input stream in batches is a
// simulation of presentation rates, not a hardware display benchmark.
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {start,step,frame,dt,floor,grade,contact,envelope,impactTicks,clock,replaySample} from '../src/rasante/flight.mjs'
import {controls} from './rasante-flight.mjs'
import {Pass} from '../src/rasante/coach.mjs'
import {Lines,statusOf,advice,segment} from '../src/rasante/lines.mjs'
import {ghosts,atTime,split} from '../src/rasante/ghost.mjs'
import {sessionBook} from '../src/rasante/league.mjs'
import {rankRun} from '../src/rasante/precision.mjs'
import {crossing} from '../src/rasante/signals.mjs'
const out=process.env.RASANTE_FRAMES||'qa/rasante/checks'
const base=process.env.RASANTE_BASE
fs.mkdirSync(out,{recursive:true})
const load=k=>import(pathToFileURL(path.join(base,'src/rasante',k+'.mjs')))
const here=await import('../src/rasante/flight.mjs')
const prior=base?await load('flight'):null
const legacy=base?await load('ghost'):null
const hash=s=>createHash('sha256').update(s).digest('hex')
const report={revision:hash(fs.readFileSync('Rasante-Offline.html')),old:prior?hash(fs.readFileSync(path.join(base,'Rasante-Offline.html'))):null,dt,rows:[],sweeps:[]}
const drivers={
 arco:s=>controls(s),exterior:s=>controls(s,true),
 conservadora:s=>({...controls(s),dive:0}),ladera:s=>({turn:-(s>1560&&s<1620)+ +(s>1838&&s<1894),dive:0}),
 neutra:(s,f)=>f.crashes?controls(s):{turn:0,dive:0},
 tarde:(s,f)=>f.crashes?controls(s):{turn:+(s>1638&&s<1682),dive:0},
 roce:(s,f)=>f.crashes?controls(s):{turn:-(s>1550&&s<1613),dive:0},
 exceso:(s,f)=>({...controls(s),dive:+(!f.crashes&&s>1860&&s<1880)})
}
function simulate(sim,id,key,hz=120,tape=null){
 const f=sim.start(id),frames=[sim.frame(f)],inputs=[],pass=new Pass(),lines=new Lines()
 const signals={last:-1},events=[]
 let worst=0,seen=0,hashes=createHash('sha256')
 while(!f.done&&f.t<120){
  for(let i=0;i<120/hz&&!f.done;i++){
   const u=tape?tape[f.ticks]:drivers[key](f.s,f)
   assert.ok(u)
   sim.step(f,u);inputs.push(u)
   const sample=sim.frame(f)
   const a=frames.at(-1)
   if(!f.reset&&f.pass===a.pass){
    const kph=Math.hypot(f.x-a.x,f.y-a.y,f.s-a.s)/dt*3.6
    worst=Math.max(worst,Math.abs(kph-f.speed*3.6))
    seen++
   }
   if(sim===here)lines.add(f,pass)
   pass.add(f)
   const signal=crossing(a,sample,pass.length,signals)
   if(signal)events.push([f.ticks,signal])
   sample.chain=pass.length
   frames.push(sample)
   hashes.update(JSON.stringify([f.s,f.x,f.y,f.speed,f.gap,f.t,f.roll,f.tuck,f.reset,f.pass,f.penalty,pass.length]))
  }
  if(sim===here)advice(f,hz===30?0:hz===60?1:2,lines,{},false,false)
 }
 assert(f.done)
 pass.close()
 return {f,inputs,frames,pass,lines,summary:{id,key,hash:hashes.digest('hex'),ticks:f.ticks,clock:clock(f.t+f.penalty),fastest:f.fastest*3.6,maxErrorKmh:worst,seen,chain:pass.best,near:f.best,...rankRun(f,pass.best),line:f.arc,medal:statusOf(f,lines).earned,events}}
}
for(const id of ['ice','valley'])for(const key of Object.keys(drivers)){
 if(id==='valley'&&!['arco','exterior','neutra'].includes(key))continue
 const now=simulate(here,id,key)
 const {f,inputs,frames,pass,lines,summary}=now
 const row={...summary,rates:[],hits:lines.failures}
 for(const rate of [30,60,120]){
  const other=rate===120?now:simulate(here,id,key,rate,inputs)
  assert.deepEqual(other.summary,summary)
  assert.deepEqual(other.lines.failures,lines.failures)
  row.rates.push(rate)
 }
 assert.ok(summary.maxErrorKmh<.5,'La velocidad difiere de la geometría '+summary.maxErrorKmh)
 if(prior){
  const before=simulate(prior,id,key,120,inputs)
  row.baseline=before.summary.hash
  assert.equal(summary.hash,row.baseline,'Cambió la ruta clásica '+id+' '+key)
  if(!f.penalty){
   const store=sessionBook(),priorGhost=legacy.ghosts(store)
   assert(priorGhost.save(before.f,before.frames))
   const name='rasante-ghost-1-'+id
   const raw=store.getItem(name),read=ghosts(store),track=read.get(id)
   assert(track&&split(track,f)===0)
   for(let i=0;i<f.ticks;i+=17)assert.deepEqual(atTime(track,i*dt),legacy.atTime(track,i*dt))
   assert.equal(read.save(f,frames),false);assert.equal(store.getItem(name),raw)
   row.oldGhost=hash(raw)
   fs.writeFileSync(path.join(out,'anterior-'+id+'-'+key+'.json'),raw)
  }
 }
 if(f.crashes){
  assert.equal(f.crashes,1);assert.equal(f.penalty,2)
  assert.equal(lines.failures.length,1)
  const hit=lines.failures[0],idx=hit.tick
  assert.equal(frames[idx].chain,0);assert.ok(frames[idx-1].chain===hit.lost)
  assert.equal(frames[idx+impactTicks-1].penalty,0)
  assert.equal(frames[idx+impactTicks].penalty,2)
  const at=replaySample(frames,idx)
  assert.deepEqual(at.hit.point,hit.point)
  assert.equal(at.hit.part,hit.part)
  const {from,to}=segment(frames,idx)
  assert.ok(from<idx&&to>idx&&to-from===240)
  assert.equal(summary.score,Math.max(0,Math.floor(pass.best)-30))
 }
 report.rows.push(row)
 console.log(id,key,summary.clock,summary.score,summary.medal||'-',row.hits[0]?.part||'-',summary.maxErrorKmh.toFixed(5))
}
// Reproduce an isolated sole-first downward sweep at the true surface,
// including the slope of the glacier. Label it separately from live crashes.
for(const roll of [-.3,.3]){
 const f={...start('dive'),s:1915,x:0,tuck:.98,roll,pitch:Math.atan(grade(1915))}
 f.y=floor(f.s,0)+1
 const before=envelope(f)
 f.y-=1
 const hit=contact(before,envelope(f))
 assert.equal(hit.part,roll<0?'Bota izq.':'Bota der.')
 assert.equal(hit.material,'lecho')
 const delta=Math.abs(hit.point.y-floor(hit.point.s,hit.point.x))
 assert.ok(delta<.003)
 report.sweeps.push({type:'Barrido sintético',roll,...hit,delta})
}
fs.writeFileSync(path.join(out,'continuidad.json'),JSON.stringify(report,null,2))
