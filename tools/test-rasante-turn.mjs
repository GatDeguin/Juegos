import assert from 'node:assert/strict'
import {Wings} from '../src/rasante/pose.mjs'
import {start,step} from '../src/rasante/flight.mjs'
import {guide} from '../src/rasante/coach.mjs'
const rad=Math.PI/180
function trial(rate,shoulders=false){
 const wings=new Wings()
 let t=0
 function feed(deg,reach=1,wrist=deg){
  t+=1000/rate
  const hand=shoulders?null:reach
  wings.feed({angle:deg*rad,wrist:wrist*rad,left:hand,right:hand},t,shoulders)
  return wings.take(t)
 }
 function hold(value,seconds=1){
  for(let i=0;i<Math.ceil(rate*seconds);i++)feed(value)
 }
 return {wings,feed,hold}
}
function run(rate){
 const small=trial(rate,true)
 for(const d of [0,-5,5,0])small.hold(d)
 const peak=small.feed(5).turn
 small.hold(5)
 const {feed,hold,wings}=trial(rate)
 for(const d of [0,-17,17,0])hold(d)
 const f=start('ice')
 let noise=0
 for(let i=0;i<rate*2;i++){
  const a=feed(2.6*Math.sin(i*.7),1,9*Math.sin(i*.7))
  noise+=a.turn**2
 }
 hold(17)
 let first=0,aligned=0
 for(let i=0;i<rate;i++){
  const control=feed(-17)
  if(!first&&control.turn<0)first=i+1
  if(!aligned&&control.turn<-.8)aligned=i+1
 }
 hold(0)
 const pulse=feed(28).turn
 hold(0)
 const diveSpike=feed(0,.16).dive
 hold(0)
 // Include the inertia of the actual suit. Start on the same clock edge at each rate.
 for(let i=0;i<120;i++){
  if(i%(120/rate)===0)feed(17)
  step(f,{turn:wings.turn})
 }
 let reverse=0
 for(let i=0;i<120;i++){
  if(i%(120/rate)===0)feed(-17)
  step(f,{turn:wings.turn})
  if(!reverse&&f.roll<0)reverse=(i+1)*1000/120
 }
 return {rate,calibrated:small.wings.stage===3,peak,small:small.wings.turn,rms:Math.sqrt(noise/(rate*2)),pulse,diveSpike,first,aligned,reverse}
}
const results=[20,24,30,60].map(run)
console.table(results)
if(!process.argv.includes('--report')){
 for(const v of results){
  assert(v.calibrated&&v.small>.82)
  assert(v.rms<.008&&v.pulse<.24)
  assert(v.diveSpike===0)
  assert(v.first<=2&&v.aligned<=Math.ceil(v.rate*.09))
  assert(v.reverse<=150)
 }
 // A stray last reading must not set the calibrated range.
 const t=trial(30)
 t.hold(0);t.hold(-16);t.hold(16,.42);t.feed(31);t.hold(0);t.hold(16)
 assert(t.wings.turn>.85)
 // A real route can expose lag that a stationary test misses. Model a short
 // reaction time plus processing delay, including a seated, hands-free run.
 for(const outside of [false,true])for(const [deg,handsFree] of [[5,true],[17,false]]){
  const {feed,hold}=trial(30,handsFree)
  for(const d of [0,-deg,deg,0])hold(d)
  const f=start('valley'),queue=Array(6).fill(0)
  let turn=0
  while(f.t<95&&!f.crashes&&!f.done){
   if(f.ticks%4===0){
    const cue=guide(f)
    queue.push(cue.choose?(outside?-1:1):cue.dir)
    turn=feed(deg*queue.shift()+.35*Math.sin(f.t*11)).turn
   }
   step(f,{turn})
  }
  assert(f.done&&f.arc===(outside?'Exterior':'Arco'),JSON.stringify({deg,outside,s:f.s,x:f.x}))
  console.log('4 km con pose simulada',deg,f.arc,f.crashes)
 }
}
