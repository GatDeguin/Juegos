import assert from 'node:assert/strict'
import * as T from 'three'
import {run} from './brava-cases.mjs'
import {spray} from '../src/brava/spray.js'
import {rider} from '../src/brava/rider.js'
import {shape,wallAt,dt} from '../src/brava/surf.mjs'
import {lipPoint,reef} from '../src/brava/break.mjs'

const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]
const normal=run('grab')
const rig=new T.Group(),pose=rider(rig)
const cloud=new T.Group(),draw=spray(cloud,null)
const drops=cloud.children[0].geometry
function plume(s,axis="Z"){
 draw(s,false,{height:720})
 const out=[],last=drops.drawRange.count
 // The last fixed cohort is from the lip. The in-water board and hands
 // are at rest for the sampled interval, so the active count is stable.
 const p=drops.getAttribute('position')
 for(let i=last-1500;i<last;i++)out.push(axis==='Y'?p.getY(i):p.getZ(i))
 return out
}
const v0=plume(normal[120]),v1=plume(normal[121])
const advection=median(v1.map((z,i)=>(z-v0[i])/(normal[121].d-normal[120].d)))
// A cohort sharing an emission event has constant vertical acceleration,
 // independent of the speed of the camera and of subsequent motion of the lip.
const [before,at,after]=[120,121,122].map(t=>plume(normal[t],'Y'))
const falling=at.filter((y,i)=>Math.abs((after[i]-2*y+before[i])/(dt*dt)+9.81)<.01).length
assert.ok(falling>1200,'La niebla quedó adherida a la cresta')
plume(normal[923])
assert.deepEqual(plume(normal[121],'Y'),at,'El rocío cambió al buscar en la repetición')
const profile=[]
for(let z=-3;z<=-1;z+=.04){
 const s=normal[540]
 profile.push(lipPoint(reef(s.t,z,s.d-z,shape(s.t,z)),s.d-z,s.t))
}
const roughness=median(profile.slice(2).map(([x,y],i)=>Math.hypot(x-2*profile[i+1][0]+profile[i][0],y-2*profile[i+1][1]+profile[i][1])))
const readings={advection,roughness,falling}
const palm=rig.getObjectByName('touch')
const pads=palm.children.filter(c=>c.isGroup).map(root=>root.getObjectByName('pad'))
assert.equal(pads.length,4)
const world=new T.Vector3()
for(const hand of [palm,rig.getObjectByName('lead')]){
 let nails=0
 hand.traverse(o=>{if(o.name==='nail')nails++})
 assert.equal(nails,5)
 const skin=hand.children.find(c=>c.isSkinnedMesh)
 const {skinIndex,skinWeight}=skin.geometry.attributes
 for(let i=0;i<skinWeight.count;i++){
   let sum=0
   for(let j=0;j<4;j++){
     sum+=skinWeight.getComponent(i,j)
     assert.ok(skinIndex.getComponent(i,j)<skin.skeleton.bones.length)
   }
   assert.ok(Math.abs(sum-1)<.00001)
 }
}
let clearance=Infinity,contacts=0,worst=0,nearest=-Infinity
for(const mode of ['grab','dificil','reserva']){
 let prev,velocity
 const accel=[],stationary=[]
 for(const s of mode==='grab'?normal:run(mode)){
   const face=pose(s,false,0)
   if(s.touch){
     const {x,y,z}=palm.position
     clearance=Math.min(clearance,wallAt(shape(s.t,z),y)-x)
     const pressure=pads.map(p=>{
       p.getWorldPosition(world)
       return wallAt(shape(s.t,world.z),world.y)-world.x-.008
     }).sort((a,b)=>a-b)
     worst=Math.min(worst,pressure[0])
     nearest=Math.max(nearest,pressure[0])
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
console.log({...readings,contacts,clearance,worst,nearest})
assert.ok(worst>-.005&&nearest<.003,'El roce debe ocurrir con las yemas')
assert.ok(contacts>650&&clearance>.045,'La palma debe quedar afuera de la pared')
for(const mode of ['grab','dificil','reserva']){
 const {p95,peak,idle}=readings[mode]
 assert.ok(p95<.005&&peak<.05,'La cabeza sigue los golpes de la tabla')
 assert.ok(idle<.004&&idle>.0004,'La postura debe absorber el oleaje sin quedarse congelada')
}
assert.ok(advection>.7&&advection<1.2,'El rocío debe quedar atrás en el mar')
assert.ok(roughness>.0015&&roughness<.035,'El borde de la cortina debe romperse sin picos')
