import assert from 'node:assert/strict'
import * as T from 'three'
import {run} from './brava-cases.mjs'
import {dt} from '../src/brava/surf.mjs'
import {between} from '../src/brava/exposure.js'
import {poseMatrix,railStrip,railSpray,radius,rocker,station} from '../src/brava/planing.mjs'

const frames=run('grab'),spray=railSpray()
const v=new T.Vector3(),inv=new T.Matrix4()
let missed=0,wet=0,dry=0,maxError=0
const turn=[0,0]
for(let n=1;n<frames.length;n++){
 const a=frames[n-1],b=frames[n]
 const m=between(a,b,.5)
 assert.equal(between(a,b,0),a)
 assert.equal(between(a,b,1),b)
 assert.equal(m.tick,a.tick)
 assert.equal(m.rails,a.rails)
 assert.equal(m.distances,a.distances)
 assert.ok(Math.abs(m.d-.5*(a.d+b.d))<1e-9)
 assert.ok(Math.abs(m.t-a.t-dt*.5)<1e-9)
 const row=railStrip(a)
 poseMatrix(a,inv).invert()
 let support=0
 for(let i=0;i<row.length;i+=7){
   v.set(row[i],row[i+1],row[i+2]+a.d).applyMatrix4(inv)
   const u=station(v.z),side=i<row.length*.5?0:1
   maxError=Math.max(maxError,Math.abs(v.y-rocker(u)),Math.abs(v.x-radius(u)*(2*side-1)))
   if(a.air>.17){
     dry++
     assert.equal(row[i+3],0,'Rocío nuevo en vuelo')
   }
   if(a.lean>.78&&a.air===0)turn[side]+=row[i+3]
   support+=row[i+3]
 }
 if(a.air===0){wet++;if(!support)missed++}
}
assert.ok(maxError<1e-9)
assert.ok(turn[1]>3*turn[0],'El giro no carga el canto derecho')
assert.ok(missed===0&&dry>6000)
// Isolate one launch at a time. In world space lateral velocity is
// constant and vertical acceleration is gravity throughout the flight.
const drops=[]
for(let i=0;i<400;i++){
 const a=(i+.5)/400,b=(i*.713)%1,c=(i*.392)%1,d=(.028+i*.191)%1
 const ball=(s)=>{
   const out={}
   spray.prepare(s)
   if(!spray.sample(s,i%2,a,b,c,d,out))return null
   return {...out,z:out.z-s.d}
 }
 const t=120
 const p=ball(frames[t]),q=ball(between(frames[t],frames[t+1],.5)),r=ball(frames[t+1])
 if(!p||!q||!r||Math.min(p.strength,r.strength)<.02)continue
 const ay=(p.y-2*q.y+r.y)/(.5*dt)**2
 assert.ok(Math.abs(ay+9.81)<1e-6)
 assert.ok(Math.abs(p.x+r.x-2*q.x)<1e-8&&Math.abs(p.z+r.z-2*q.z)<1e-8)
 ball(frames[923])
 assert.deepEqual(ball(between(frames[t],frames[t+1],.5)),q)
 drops.push(ay)
}
assert.ok(drops.length>100)
console.log({wet,missed,dry,maxError,turn,drops:drops.length,gravity:drops[0]})
