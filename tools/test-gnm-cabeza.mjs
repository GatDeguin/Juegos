import assert from 'node:assert/strict'
import * as T from 'three'
import {gnmHead} from '../src/gnm/cabeza.js'

const signatures=new Set()
const origin=[0,1.657,-.082]
const scale=[.965,.92,.924]
for(let id=0;id<9;id++){
 const g=gnmHead(T,{id,origin,scale,forward:-1,neckLength:42})
 const {position:p,skinWeight:w,ink,normal,color,uv}=g.attributes
 const {gnm}=g.userData
 assert.equal(gnm.version,4)
 assert.equal(gnm.skinVertices,16620)
 assert.ok(p.count<65536)
 assert.equal(g.morphAttributes.position.length,5)
 assert.equal(g.groups.length,4)
 assert.ok(g.index.array.every(i=>i<p.count))
 assert.ok(g.index.array.length%3===0)
 for(const attr of [w,p,normal,color,uv,ink,...g.morphAttributes.position]){
  assert.ok(attr.array.every(Number.isFinite))
  assert.equal(attr.count,p.count)
 }
 const mesh=new T.SkinnedMesh(g)
 assert.deepEqual(Object.keys(mesh.morphTargetDictionary),['parpadeo','respirar','atencion','sonrisa','esfuerzo'])
 for(let i=0;i<p.count;i++){
  assert.ok(w.getX(i)>=0&&w.getY(i)>=0&&Math.abs(1-w.getX(i)-w.getY(i))<1e-5)
  if(i>=gnm.skinVertices)assert.equal(w.getX(i),1)
 }
 const signature=[]
 for(const [n,gr] of g.groups.entries()){
  const indices=g.index.array.subarray(gr.start,gr.start+gr.count)
  const box=new T.Box3()
  for(const k of new Set(indices))box.expandByPoint(new T.Vector3().fromBufferAttribute(p,k))
  const size=box.getSize(new T.Vector3())
  if(n===0){
   assert.ok(size.x>.148&&size.x<.2)
   assert.ok(size.y>.285&&size.y<.36)
   assert.ok(box.min.y<1.46)
   signature.push(...size.toArray().map(x=>Math.round(x*1e5)))
  }
  if(n===1)assert.ok(box.max.y>1.745&&box.min.y>1.55)
  if(n===2){
   assert.ok(size.x>.07&&size.x<.1)
   // Los párpados se cierran sobre los globos oculares y no los arrastran.
   const blink=g.morphAttributes.position[0]
   for(const k of indices)assert.ok(Math.abs(blink.getY(k))<.0003)
  }
 }
 signatures.add(signature.join('-'))
 const ranges=g.morphAttributes.position.map(a=>{
  let x=0
  for(const d of a.array)x=Math.max(x,Math.abs(d))
  return x
 })
 assert.ok(ranges.every(x=>x>.002&&x<.03))
 assert.ok(ranges[0]>.007&&ranges[1]>.012)
}
assert.equal(signatures.size,9)
console.log('GNM nativo · nueve identidades, cuello, pelo, ojos, dentadura y cinco gestos OK')
