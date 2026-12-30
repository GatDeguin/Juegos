import assert from 'node:assert/strict'
import * as T from 'three'
import {spall} from '../src/vector02/spall.js'
import {ballistics} from '../src/vector02/ballistics.js'
import {fracture} from '../src/vector02/fracture.js'
import {barrierField,fieldRadius} from '../src/vector02/field-fx.js'

const g={boxes:[],reduced:false,phase:'fight',units:[]}
const floor=new T.Vector3(),m=new T.Matrix4()
const surfaces=['steel','alloy','timber','concrete','polymer','glass']
let vertices=0,bounces=0,events=0
function sample(mesh){
 const positions=mesh.geometry.attributes.position
 let low=Infinity
 for(let i=0;i<positions.count;i++){
   floor.fromBufferAttribute(positions,i).applyMatrix4(m)
   low=Math.min(low,floor.y)
   assert.ok(Number.isFinite(floor.x+floor.y+floor.z))
   vertices++
 }
 assert.ok(low>=-.00001,'Esquirla bajo el piso: '+low)
 return low
}
function run(surface,hz){
 const scene=new T.Scene(),fx=spall(scene,2),mesh=scene.children[0]
 const at={x:-.31,y:.68,z:-1.55},snapshots=[],prev=[]
 fx.eject(at,surface,19,1.17,true,true)
 for(let frame=1;frame<=2*hz;frame++){
   fx.update(g,1/hz)
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m)
     const low=sample(mesh)
     assert.ok(m.elements[14]<-.13,'La esquirla alcanza el ojo')
     if(i<mesh.count&&prev[i]<.002&&low>.004&&frame<hz)bounces++
     prev[i]=low
   }
   if(frame%Math.round(hz/10)===0&&frame<=hz){
     snapshots.push(...mesh.instanceMatrix.array.slice(0,mesh.count*16))
     const prev=mesh.instanceMatrix.array.slice()
     fx.update(g,0)
     assert.deepEqual(prev,mesh.instanceMatrix.array,'Avanzó durante una pausa')
   }
 }
 assert.equal(mesh.count,0)
 assert.equal(mesh.visible,false)
 fx.dispose()
 assert.equal(scene.children.length,0)
 return snapshots
}
const samples=new Set()
for(const surface of surfaces){
 const baseline=run(surface,30)
 for(const hz of [60,120])assert.deepEqual(run(surface,hz),baseline,'Subpaso incorrecto en '+surface)
 samples.add(baseline[14])
}
assert.ok(samples.size>4&&bounces>0)

// Contra el mismo plano, quitar el panel abre la trayectoria.
function collide(hp){
 const scene=new T.Scene(),fx=spall(scene,2),mesh=scene.children[0]
 const b={x:0,z:-1,width:5,hp,panels:[{x:0,z:0,w:5,h:4}]}
 fx.eject({x:0,y:.87,z:-1.63},'steel',44,1.3)
 let furthest=-Infinity
 for(let i=0;i<32;i++){
   fx.update({boxes:[b]},1/60)
   for(let k=0;k<mesh.count;k++){
     mesh.getMatrixAt(k,m)
     furthest=Math.max(furthest,m.elements[14])
   }
 }
 fx.dispose()
 return furthest
}
assert.ok(collide(1)<-1.14&&collide(0)>-.73)

// Las tres ondas siguen al emisor en coordenadas locales aun si gira.
{
 const field=barrierField(),waves=field.material.uniforms.contacts.value
 field.rotation.y=.78
 for(let i=0;i<3;i++){
   const normal=new T.Vector3(i-1,.2,1).normalize()
   field.pressure(field.localToWorld(normal.clone().multiplyScalar(fieldRadius)))
   assert.ok(normal.distanceTo(waves[i])<1e-7)
   field.tick(.038,false)
 }
 assert.ok(waves.every((p,i)=>Math.abs(p.w-(3-i)*.038)<1e-7))
 field.tick(0,true)
 assert.ok(waves.every(p=>p.w>1))
 field.geometry.dispose();field.material.dispose()
}

// Tanto la chapa de los robots como las escamas pequeñas deben
// asentarse sin invertir la normal ni conservar piezas en el aire.
for(const surface of surfaces){
 const scene=new T.Scene(),b={owner:2,surface,width:1.9,height:1.35,hp:4,max:4,breakAge:0}
 const panel=fracture(scene,b)
 Object.assign(b,{hitX:-.54,hitY:.61,hitZ:.14,hp:0})
 m.identity()
 for(let i=0;i<=60;i++){
   b.breakAge=i/30
   panel.update(b)
   sample(scene.children[0])
 }
 const ys=scene.children[0].geometry.attributes.position
 let max=0
 for(let i=0;i<ys.count;i++)max=Math.max(max,ys.getY(i))
 assert.ok(max<.14,'Pieza suspendida, '+surface+' '+max)
 panel.dispose()
 assert.equal(scene.children.length,0)
}
// Ráfagas prolongadas, reducción de movimiento y cambio de escena.
for(const q of [0,1,2]){
 const scene=new T.Scene(),fx=ballistics(scene,q,{emit(){}})
 const mesh=scene.children.find(m=>m.isInstancedMesh)
 const jet=scene.children.find(m=>m.geometry.isInstancedBufferGeometry)
 const at={x:.28,y:.93,z:-1.49}
 for(let j=0;j<95;j++){
   fx.impact(at,'cover',{surface:surfaces[j%6],pressure:j%3,sourceX:-1.36,shatter:j%10===9})
   if(j%5===2)fx.blast(at,j%2?'boss':'charge')
   fx.update(g,1/30)
   assert.ok(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count)
   assert.ok(jet.geometry.instanceCount>0&&jet.geometry.instanceCount<=jet.geometry.attributes.originTime.count)
   events++
 }
 fx.update({...g,reduced:true},1/60)
 assert.ok(!mesh.visible&&!jet.visible)
 fx.update(g,1/60)
 assert.ok(!mesh.visible&&!jet.visible)
 fx.dispose()
 assert.equal(scene.children.length,0)
}
console.log('Física de impactos',{vertices,bounces,events,materials:samples.size})
