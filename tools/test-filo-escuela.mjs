import assert from 'node:assert/strict'
import * as T from 'three'
import {course,initial,simulate,dt,zoneNames} from '../src/filo/mountain.js'
import {powder} from '../src/filo/powder.js'
import {makeLandscape} from '../src/filo/trail.js'

const c=course(5)
assert.equal(c.name,'Escuela')
assert.equal(c.length,380)
assert.equal(zoneNames[c.zone(12)],'La cornisa')
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
const tex=Object.fromEntries(['lenga','meta','rama'].map(k=>[k,new T.Texture()]))
const m=Object.fromEntries(['snow','rock','ice','bark'].map(k=>[k,new T.MeshStandardMaterial()]))
const scene=new T.Scene()
const world=makeLandscape(scene,m,tex)
world.update(c,initial(),true,true)
let signal,marker
scene.traverse(o=>{
 if(o.material?.color?.getHex()===0xff4635)signal=o.material
 if(o.material?.color?.getHex()===0x75dcf7)marker=o
})
assert.ok(signal&&marker)
assert.equal(marker.castShadow,false)
assert.equal(marker.geometry.type,'PlaneGeometry')
const soft=marker.material.opacity
world.update(c,initial(),true,false,'Clara')
assert.equal(signal.color.getHex(),0x57ff81)
assert.ok(marker.material.opacity>soft)
world.update(c,initial(),true,true,'Oculta')
assert.equal(signal.color.getHex(),0xff4635)
assert.equal(marker.material.visible,false)

const fx=powder(scene)
function samples(brake,low,stance){
 const s={...initial(),v:10,d:32},record=[{...s}]
 const input={brake,turn:0,tuck:0,spin:0,skid:0,assist:true}
 for(let i=1;i<=180;i++){
  simulate(c,s,input,dt,()=>{})
  if(i%4===0)record.push({...s})
 }
 if(brake)assert.ok(Math.abs(s.v*3.6-8.1)<.1)
 const at=12,f=record[at]
 fx.update(c,f,record,at,c.climate(f.d),540,low,stance)
 const points=fx.snow.geometry,track=fx.trail.geometry.attributes
 const count=points.drawRange.count
 for(const a of Object.values(points.attributes)){
  assert.ok(count<=a.count)
  assert.ok(a.array.subarray(0,count*a.itemSize).every(Number.isFinite))
 }
 const width=track.position.getX(3)-track.position.getX(0)
 return {count,width,alpha:track.color.getW(2)}
}
for(const low of [true,false])for(const stance of [-1,1]){
 const base=samples(0,low,stance),braking=samples(1,low,stance)
 assert.ok(braking.count>base.count)
 assert.ok(braking.width>base.width*2)
 assert.ok(braking.alpha>base.alpha)
}
console.log('FILO OK: Escuela, señal, guía y frenada de 36 a 8,1 km/h')
