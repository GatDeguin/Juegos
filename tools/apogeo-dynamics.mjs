import assert from 'node:assert/strict'
import {Backpack,trajectory,Descent} from '../src/apogeo/dynamics.js'
import {Waterline,surfaceY} from '../src/apogeo/ocean.js'
import {Segment} from '../src/apogeo/voyage.js'

const windowStop=new Segment('cupola')
assert.equal(new Segment('station').next,windowStop.segment)
windowStop.tick(5)
windowStop.stay=true
assert.equal(windowStop.tick(60),false)
assert.equal(windowStop.age,5)
windowStop.stay=false
assert.equal(windowStop.tick(11),true)
assert.equal(windowStop.next,'board')

const ring=new Segment('retrieve')
ring.tick(.3,true,false)
assert.equal(ring.progress,0)
ring.tick(.4,true,true)
ring.tick(.3,true,false)
assert.ok(ring.grab&&ring.progress>.5)
ring.tick(.51,false,false)
assert.ok(!ring.grab&&ring.progress===0)
ring.tick(.2,true,true)
assert.ok(ring.tick(1.12,true,false))
const hatch=new Segment('hatch')
hatch.tick(.4,true,true)
hatch.tick(.3,true,false)
assert.equal(hatch.progress,0)

const h=1/120
for(let i=0;i<4;i++){
 const p=new Backpack(i)
 const run=(n,thrust)=>{for(let j=0;j<n;j++)p.step(h,thrust,false)}
 run(75,true)
 const coast=p.speed,x=p.distance
 run(60,false)
 assert.ok(Math.abs(p.speed-coast)<1e-8)
 assert.ok(Math.abs(p.distance-x-.5*coast)<1e-7)
 run(140,false)
 assert.ok(Math.abs(p.speed-coast)<1e-8)
 assert.equal(p.thrust,0)
 let braking=false
 for(let j=0;j<1200&&p.distance<1;j++){
  const v=p.speed
  run(1,i%2===1)
  if(p.thrust<0){braking=true;assert.ok(p.docking&&p.speed<v)}
  assert.ok(p.distance<=1&&p.speed>=0)
 }
 assert.ok(braking&&p.distance===1&&p.speed===0)
 for(let j=0;j<240;j++)p.step(h,false,true)
 assert.ok(Math.abs(p.lean)+Math.abs(p.pitch)<.0001)
}
let heat=0,load=0,heatIndex=0,loadIndex=0,prev=Infinity
for(let i=0;i<=1000;i++){
 const point=trajectory(i/1000)
 assert.ok(Object.values(point).every(Number.isFinite))
 assert.ok(point.altitude<=prev&&point.speed>0)
 if(point.heat>heat){heat=point.heat;heatIndex=i}
 if(point.load>load){load=point.load;loadIndex=i}
 prev=point.altitude
}
assert.ok(heatIndex<loadIndex&&load>1&&heat>.99)
assert.equal(prev,3200)
console.log('Entrada · máxima carga',load.toFixed(2),'g · pico térmico',heatIndex/10,'% · máxima carga',loadIndex/10,'%')
const land=(hz,trim)=>{
 const q=new Segment('canopy')
 const d=q.descent
 let split=0
 for(let j=0;j<hz*15;j++){
  if(q.tick(1/hz,false,false,trim))break
  split=Math.max(split,Math.abs(d.fills[0]-d.fills[2]))
  assert.ok(d.height>=0&&d.speed>0&&Math.abs(d.swing)<.65)
 }
 q.inside=true
 const s=new Segment('splash',q)
 assert.ok(s.inside&&s.descent===d)
 assert.equal(d.height,0)
 assert.ok(split>.09&&d.speed>6&&d.speed<9&&d.age<12)
 return d
}
const sample=new Descent()
sample.update(.68)
assert.ok(sample.speed>14)
for(const trim of [-1,0,1]){
 const a=land(30,trim)
 for(const hz of [24,60,90,144]){
  const b=land(hz,trim)
  for(const key of ['height','speed','swing','drift','age','load'])assert.ok(Math.abs(a[key]-b[key])<1e-8)
 }
 console.log('Trim',trim,'·',a.age.toFixed(3),'s ·',a.speed.toFixed(2),'m/s · deriva',a.drift.toFixed(2),'m')
}
assert.ok(land(60,-1).drift<land(60,1).drift)
function splash(hz){
 const water=new Waterline(2.12,2.12,44,6.6)
 let low=Infinity,peak=0
 for(let i=0;i<=hz*8;i++){
  const t=i/hz
  water.step(t,i?1/hz:0,0,0,-.31,i?null:{height:.55,speed:7.23,spin:.18})
  assert.ok(Number.isFinite(water.y+water.pitch+water.roll))
  low=Math.min(low,water.y);peak=Math.max(peak,Math.abs(water.roll))
 }
 assert.ok(low<-.07&&low>-.98&&peak>.008&&peak<.33)
 console.log('Agua',hz,'Hz · mínimo',low.toFixed(3),'m · balanceo',peak.toFixed(3),'rad')
 return water.y
}
const y=splash(120)
for(const hz of [30,60,90])assert.ok(Math.abs(splash(hz)-y)<.012)
assert.ok(surfaceY(0,0,.5)!==surfaceY(0,0,1))
console.log('OK · inercia, frenado, carga térmica, velas, deriva, entrada al agua y estabilidad')
