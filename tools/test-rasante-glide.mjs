import assert from 'node:assert/strict'
import {Vector3,Euler} from 'three'
import {dt,envelope,start,step,frame,retry,deployment,replaySample} from '../src/rasante/flight.mjs'
import {finalTick} from '../src/rasante/parachute.mjs'
import {controls} from './rasante-flight.mjs'

const report=process.argv.includes('--report')
function glide(id,outside,driver=controls){
 const f=start(id)
 let velocityError=0,wingError=0,lowest=0
 while(!f.done&&!f.crashes&&f.t<95){
  const a=frame(f)
  step(f,driver(f.s,outside))
  const ds=f.s-a.s,dx=f.x-a.x,dy=f.y-a.y
  velocityError=Math.max(velocityError,Math.abs(Math.hypot(dx,dy,ds)/dt-f.speed))
  const glove=new Vector3(.677+.21,0,.051).applyEuler(new Euler(0,-.248-.78*f.tuck,0))
  glove.add(new Vector3(.145,0,-.445))
  glove.applyEuler(new Euler(f.pitch+.036-.022*f.tuck,-f.yaw,-f.roll,'YXZ')).add(new Vector3(f.x,f.y,-f.s))
  const [x,y,s]=envelope(f).at(-1)
  wingError=Math.max(wingError,glove.distanceTo(new Vector3(x,y,-s)))
  lowest=Math.min(f.h,lowest)
 }
 console.log(id,f.arc,'errores',velocityError.toFixed(4),'m/s',wingError.toFixed(4),'m',f.t.toFixed(3),'s',f.best.toFixed(3),'m',f.crashes,'impactos')
 if(!report){
  assert(f.done&&!f.crashes)
  assert(velocityError<.012)
  assert(wingError<1e-6)
 }
 return {...f,lowest}
}
for(const id of ['ice','valley'])for(const outside of [false,true])glide(id,outside)
const fast=glide('ice',false,(s,o)=>({...controls(s,o),dive:+(s>1375&&s<1495)}))
if(!report){
 assert(fast.lowest<-3&&fast.h>-.7)
 const a=start('valley'),b=start('valley')
 for(const u of [a,b]){u.checkpoint=2080;retry(u)}
 for(let i=0;i<120;i++){
  step(a,{turn:1});step(b,{turn:-1})
  assert(Math.abs(a.x+b.x)<1e-6&&Math.abs(a.speed-b.speed)<1e-6)
 }
 assert(a.vx>8&&!a.crashes&&!b.crashes)
 step(a,{turn:-1})
 assert(a.vx>0)
}

const f=start('valley')
while(!f.done&&f.t<100)step(f,controls(f.s))
assert(f.done&&!f.crashes)
let prev=frame(f)
assert.deepEqual(deployment(prev,0),prev)
for(let i=1;i<=finalTick;i++){
 const next=deployment(frame(f),i*dt)
 assert(next.y<prev.y&&next.s>prev.s&&next.speed<prev.speed)
 assert(Math.abs(next.pitch-prev.pitch)<.03)
 prev=next
}
assert(Math.abs(prev.pitch-1.51)<.02&&prev.speed<10.5)
const a=frame(f),b={...a,x:a.x+1}
assert.equal(replaySample([a,b],.25).x,a.x+.25)
assert.equal(replaySample([a,b],1),b)
assert.equal(replaySample([a,{...b,pass:a.pass+1}],.5),a)
assert.equal(replaySample([a,{...b,reset:75}],.2),a)
console.log('OK · descenso de 8,1 s y cámara lenta sin interpolar reinicios')
