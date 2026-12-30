import assert from 'node:assert/strict'
import {passenger} from '../src/vector02/actor-passenger.js'
import {Vector3,DynamicDrawUsage} from 'three'

const finite=(a,msg)=>assert.ok(a.every(Number.isFinite),msg)
let states=0
for(const q of [0,1,2]){
 const clothes=new Set(),faces=new Set()
 for(const variant of [0,1,2,3,4,5,14,35,91,169]){
   const rig=passenger('civil',variant,q)
   const body=rig.root,face=body.getObjectByName('Viajero/rostro')
   const hair=body.getObjectByName('Viajero/pelo')
   const hands=body.getObjectByName('VZ02/manos')
   const fabric=[]
   assert.ok(face&&hair&&hands)
   assert.ok(face.geometry.attributes.position.count>1500)
   for(const m of ['blink','frown','jaw','smile','strain']){
     const a=face.geometry.attributes[m]
     assert.ok(a?.array.some(x=>x!==0))
     finite(a.array,m)
   }
   const vertices=face.geometry.attributes.position.array
   faces.add(vertices.slice(0,60).join(','))
   body.traverse(o=>{
     if(o.name.startsWith('VZ02/')&&o!==hands)clothes.add(o.name)
     if(o.geometry?.attributes.position.usage===DynamicDrawUsage)fabric.push(o)
   })
   assert.ok(fabric.length>=4)
   const pose=face.material.userData.pose,previous=new Vector3()
   const s={kind:'civil',variant,panic:{role:'call',side:1},base:-4,z:-4}
   for(let i=0;i<=48;i++){
     const x=i/48,c=Math.sin(x*Math.PI)
     s.duck=c;s.run=x*x;s.panic.call=1-x;s.panic.dazzled=c;s.panic.reach=x
     if(i%12===0)rig.weather(i%24===0)
     rig.update(s,1/60,i/60)
     body.updateMatrixWorld(true)
     assert.ok(hair.material.userData.swing.value.w===face.material.userData.rain.value)
     finite(pose.toArray(),'expresión')
     for(const m of fabric)finite(m.geometry.attributes.position.array,m.name+' en '+i)
     const hand=rig.carry
     if(i)assert.ok(hand.position.distanceTo(previous)<.17,'desplazamiento de muñeca')
     previous.copy(hand.position)
     for(const foot of rig.feet)assert.ok(foot.position.y>=.08)
     states++
   }
   rig.update(s,0,0)
   const idle=fabric.map(m=>m.geometry.attributes.position.array.slice())
   rig.update(s,1/30,0)
   for(const [j,m] of fabric.entries())assert.deepEqual(m.geometry.attributes.position.array,idle[j])
 }
 assert.ok(clothes.size===6&&faces.size>=6,'variedad de pasajeros '+clothes.size+'/'+faces.size)
}
console.log('Civiles · 6 rostros, 6 vestuarios, lluvia, manos, pasos y postura reducida ·',states,'poses')
