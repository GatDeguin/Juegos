import assert from 'node:assert/strict'
import * as T from 'three'
import {run} from './brava-cases.mjs'
import {shape} from '../src/brava/surf.mjs'
import {reef,crest,facePoint} from '../src/brava/break.mjs'
import {rider} from '../src/brava/rider.js'
import {deckTop} from '../src/brava/stance.js'

const scene=new T.Group(),pose=rider(scene)
const suit=scene.getObjectByName('neoprene').geometry
const cloth=suit.attributes.position.array
const edges=new Map()
for(let i=0;i<suit.index.count;i+=3){
 for(let j=0;j<3;j++){
   const a=suit.index.getX(i+j),b=suit.index.getX(i+(j+1)%3)
   const key=Math.min(a,b)*suit.attributes.position.count+Math.max(a,b)
   const e=edges.get(key)||[0,0]
   e[0]++;e[1]+=Math.sign(a-b);edges.set(key,e)
 }
}
let border=0
for(const [uses,dir] of edges.values()){
 if(uses===1)border++
 else assert.ok(uses===2&&dir===0,'Costura doblada o triángulo invertido')
}
assert.equal(border,48+32+32,'Solo deben quedar abiertos cuello y tobillos')

const route=run('grab')
pose(route[0],false,0)
const point=new T.Vector3()
const soles=[]
for(const id of ['front-foot','rear-foot']){
 const foot=scene.getObjectByName(id)
 foot.updateMatrix()
 const p=foot.getObjectByName('sole').geometry.attributes.position
 let gap=Infinity,heel=0,ball=0
 for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i).applyMatrix4(foot.matrix)
   const d=point.y-deckTop(point.x,point.z)
   gap=Math.min(gap,d)
   if(d<.001){
     if(p.getZ(i)>.038)heel++
     if(p.getZ(i)<-.079)ball++
   }
 }
 assert.ok(gap>-.00001&&heel>0&&ball>0,'Pie sin apoyo en '+id)
 soles.push({id,gap,heel,ball})
}
const sleeves=['left','right'].map(side=>{
 const array=scene.getObjectByName(side).getObjectByName('sleeve').geometry.attributes.position.array
 return {array,prev:array.slice()}
})
let maxSpeed=0,maxFrame=0,armStep=0,armTick=0,twist=0
const prev=cloth.slice()
const tubes=[]
for(const s of route){
 pose(s,false,0)
 for(let j=0;j<cloth.length;j+=3){
   const x=cloth[j]-prev[j],y=cloth[j+1]-prev[j+1],z=cloth[j+2]-prev[j+2]
   const travel=x*x+y*y+z*z
   assert.ok(Number.isFinite(travel))
   if(travel>maxSpeed){maxSpeed=travel;maxFrame=s.tick}
 }
 prev.set(cloth)
 for(const {array,prev} of sleeves){
   for(let j=0;j<array.length;j+=3){
     const x=array[j]-prev[j],y=array[j+1]-prev[j+1],z=array[j+2]-prev[j+2]
     const move=x*x+y*y+z*z
     assert.ok(Number.isFinite(move))
     if(move>armStep){armStep=move;armTick=s.tick}
   }
   // Subtract the opposite point of the same ring. Translation of the
   // whole shoulder cannot hide or inflate a seam flipping across the arm.
   const radius=(a,j)=>a[72*3+j]-a[84*3+j]
   const displacement=[0,1,2].map(j=>radius(array,j)-radius(prev,j))
   twist=Math.max(twist,Math.hypot(...displacement)*.5)
   prev.set(array)
 }
 for(const z of [0,-1.5,-2.6,-4.4]){
   const w=reef(s.t,z,s.d-z,shape(s.t,z)),lip=crest(w,s.d-z,s.t)
   const end=facePoint(w,lip,2)
   assert.ok(Math.hypot(end[0]-lip.x,end[1]-lip.y)<1e-6,'Rocío separado del borde')
   if(z===0&&[540,1320,2100].includes(s.tick)){
     const arch=facePoint(w,lip,1.52)
     tubes.push({tick:s.tick,height:arch[1],span:w.radius+1.1-lip.x})
   }
 }
}
console.log({soles,border,maxStep:Math.sqrt(maxSpeed),maxFrame,armStep:Math.sqrt(armStep),armTick,twist,tubes})
assert.ok(twist<.061,'Se invirtió la costura del hombro')
assert.ok(Math.sqrt(armStep)<.155,'Salto de vértices de la manga')
assert.ok(Math.sqrt(maxSpeed)<.19,'Salto de vértices del traje')
for(let i=0;i<3;i++){
 const a=tubes[i],b=tubes[(i+1)%3]
 assert.ok(Math.hypot(a.span-b.span,a.height-b.height)>.12,'Tubos demasiado parecidos')
 assert.ok(a.height>1.69&&a.span>3.45,'Tubo sin espacio')
}
