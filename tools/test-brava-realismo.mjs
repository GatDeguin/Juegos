import assert from 'node:assert/strict'
import * as T from 'three'
import {run} from './brava-cases.mjs'
import {spray} from '../src/brava/spray.js'
import {rider} from '../src/brava/rider.js'
import {shape,wallAt} from '../src/brava/surf.mjs'
import {lipPoint} from '../src/brava/break.mjs'

const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]
const normal=run('grab')
const rig=new T.Group(),pose=rider(rig)
const cloud=new T.Group(),draw=spray(cloud,null)
const drops=cloud.children[0].geometry
function plume(s){
 draw(s,false,{height:720})
 const out=[],last=drops.drawRange.count
 // The last fixed cohort is from the lip. The in-water board and hands
 // are at rest for the sampled interval, so the active count is stable.
 const p=drops.getAttribute('position')
 for(let i=last-1500;i<last;i++)out.push(p.getZ(i))
 return out
}
const v0=plume(normal[120]),v1=plume(normal[121])
const advection=median(v1.map((z,i)=>(z-v0[i])/(normal[121].d-normal[120].d)))
const profile=[]
for(let z=-3;z<=-1;z+=.04){
 const s=normal[540]
 profile.push(lipPoint(shape(s.t,z),s.d-z,s.t))
}
const roughness=median(profile.slice(2).map(([x,y],i)=>Math.hypot(x-2*profile[i+1][0]+profile[i][0],y-2*profile[i+1][1]+profile[i][1])))
const readings={advection,roughness}
const palm=rig.getObjectByName('touch')
let clearance=Infinity,contacts=0
for(const mode of ['grab','dificil','reserva']){
 let prev,velocity
 const accel=[],stationary=[]
 for(const s of mode==='grab'?normal:run(mode)){
   const face=pose(s,false,0)
   if(s.touch){
     const {x,y,z}=palm.position
     clearance=Math.min(clearance,wallAt(shape(s.t,z),y)-x)
     contacts++
   }
   if(prev){
     const delta=face.clone().sub(prev)
     if(velocity)accel.push(delta.distanceTo(velocity))
     if(s.t>1&&s.t<5)stationary.push(delta.length())
     velocity=delta
   }
   prev=face
 }
 accel.sort((a,b)=>a-b)
 readings[mode]={p95:accel[Math.floor(accel.length*.95)],peak:accel.at(-1),idle:median(stationary)}
}
console.log({...readings,contacts,clearance})
assert.ok(contacts>650&&clearance>.045,'La palma debe quedar afuera de la pared')
for(const mode of ['grab','dificil','reserva']){
 const {p95,peak,idle}=readings[mode]
 assert.ok(p95<.005&&peak<.05,'La cabeza sigue los golpes de la tabla')
 assert.ok(idle<.004&&idle>.0004,'La postura debe absorber el oleaje sin quedarse congelada')
}
assert.ok(advection>.7&&advection<1.2,'El rocío debe quedar atrás en el mar')
assert.ok(roughness>.0015&&roughness<.035,'El borde de la cortina debe romperse sin picos')
