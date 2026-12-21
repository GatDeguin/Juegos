import assert from 'node:assert/strict'
import {start,step} from '../src/rasante/flight.mjs'
import {run} from './rasante-flight.mjs'
import {Wings} from '../src/rasante/pose.mjs'
import {guide,records,Pass} from '../src/rasante/coach.mjs'
const near=run()
const memory=new Map()
const store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,String(v))}
const runs=records(store)
const metrics=new Pass()
for(const f of near.frames)metrics.add(f)
assert(metrics.best>75)
const previous=runs.finish(near.f,metrics.best)
assert(previous.won&&previous.distanceWon)
const slower={...near.f,penalty:2,best:.12}
const other=runs.finish(slower,20)
assert(!other.won&&other.gapWon&&!other.distanceWon)
assert.deepEqual(runs.load('ice'),{time:near.f.t,gap:.12,distance:metrics.best})
assert.equal(runs.load('valley').time,Infinity)
assert.equal(records(null).finish(near.f,metrics.best).time,near.f.t)
const broken=new Pass()
for(let i=0;i<66;i++)broken.add({gap:1,s:i*.5,pass:0})
broken.add({gap:0,reset:75,s:33,pass:0})
assert(broken.best<4)
broken.add({gap:.1,s:200,pass:1})
assert(broken.best<4)
console.log('Récords independientes, sin sumar saltos de control',metrics.best)
for(const outside of [false,true])for(const id of ['ice','valley'])for(const delay of [0,12,24,36]){
 let dir=0,queue=Array(delay).fill(0),f=start(id)
 while(!f.done&&!f.crashes&&f.t<100){
  const hint=guide(f)
  dir=hint.choose?(outside?-1:1):hint.dir
  queue.push(dir)
  step(f,{turn:queue.shift()})
 }
 assert(f.done&&f.arc===(outside?'Exterior':'Arco'),JSON.stringify({outside,id,delay,s:f.s,x:f.x}))
}
console.log('Guía · 16 recorridos completos, reacción de 0 a 300 ms')
const pose=new Wings()
const sample={angle:0,wrist:0,left:1,right:1}
for(let i=0;i<18;i++)pose.feed(sample,i*33)
pose.feed(null,630)
assert.equal(pose.hold,0)
for(let i=0;i<12;i++)pose.feed(sample,1100+i*33)
assert.equal(pose.stage,0)
pose.stage=3
for(let i=0;i<25;i++)pose.feed({...sample,angle:.3,wrist:.3,left:.01,right:.01},1600+i*33)
assert(pose.take(2400).dive>.9)
pose.feed({...sample,left:null},2420)
assert.equal(pose.take(2420).dive,0)
pose.feed(sample,3400)
assert.equal(pose.take(3400).turn,0)
console.log('Pérdida de señal · pausa de calibración, brazo oculto y vuelta al centro')
