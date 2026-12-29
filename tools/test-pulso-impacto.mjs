// node tools/test-pulso-impacto.mjs
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as physics from '../src/vision/ring.mjs'
import * as T from 'three'
import {sculptBody,shoulderMotion} from '../src/boxing-muscles.js'
import {facialResponse,duration} from '../src/face-impact.js'

const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
function contact({speed=5.8,side=1,high=true,blocked=false,mode='arcade',direction=[-.76*side,.08,.64],normal=[.76*side,-.08,-.64]}={}){
  const f=new Fight({mode,rival:0,seed:66,duel:1})
  f.resume();f.step(0)
  f.player.side=side;f.player.high=high
  const point=f.duel.pose.head.map((v,i)=>v+[side*.074,-.044,-.085][i])
  const hit={point,direction,normal,power:1,blocked,speed}
  f.strike(hit)
  return {f,hit,last:f.duel.last}
}
for(const opts of [{speed:2},{high:false},{blocked:true},{mode:'tutorial'},{normal:[0,1,0]}])
  assert.equal(contact(opts).last.cinema,0)
const {f,hit,last}=contact()
assert.ok(last.cinema>.75)
f.duel.receive(f,hit,false,true)
assert.equal(f.duel.last.cinema,0)
f.frame+=132
f.duel.receive(f,hit,false,true)
assert.ok(f.duel.last.cinema>0)
const sample=[16,3],second=[17,3]
assert.equal(f.duel.capture(sample,340),sample)
const held=f.duel.capture(second,388)
assert.equal(held[0],48)
assert.equal(second[0],17)
assert.equal(f.duel.capture(second,395),held)
assert.equal(f.duel.capture([16,3],672)[0],0)
assert.equal(f.duel.capture([0,3],689)[0],0)
console.log('Umbral, roce, bloqueo, cuerpo, enfriamiento y tiempos de captura OK')

function timing(hz,enabled){
  const {f}=contact()
  const start=f.frame
  let phase=0,frames=0,ramp=0
  const tick=()=>{f.step(0);frames++;return true}
  for(let i=0;i<hz;i++){
    phase=f.duel.present(f,phase,60/hz,tick,enabled)
    if(!ramp&&f.frame>=start+10)ramp=1000*(i+1)/hz
    assert.ok(phase>=0&&phase<1)
  }
  assert.equal(frames,f.frame-start)
  return {frames,phase,ramp,hp:f.enemy.hp,head:f.duel.pose.head}
}
const base=timing(60,true)
for(const hz of [30,60,120]){
  const s=timing(hz,true)
  assert.equal(s.frames,base.frames)
  assert.ok(Math.abs(s.phase-base.phase)<1e-6)
  assert.deepEqual(s.head,base.head)
  assert.equal(s.hp,base.hp)
  assert.equal(timing(hz,false).frames,60)
  console.log(hz+' Hz',s.frames,'pasos, rampa',s.ramp.toFixed(1),'ms')
}
assert.ok(base.frames>38&&base.frames<57)
assert.ok(base.ramp>235&&base.ramp<500)

// Exercise the actual rest mesh including its UV splits. Check the sign of
// the loaded cheek, exact return to rest and absence of persistent normals.
const buffer=readFileSync(new URL('../src/props/ring.bin',import.meta.url))
const header=buffer.readUInt32LE(0)
const [start,count,n]=JSON.parse(buffer.subarray(4,4+header)).parts.body
const pos=[],norm=[],tri=[]
let at=4+header+start
for(let i=0;i<count;i++,at+=22)for(let j=0;j<3;j++){
  pos.push(buffer.readInt16LE(at+2*j)*.159/3000)
  norm.push(buffer.readInt8(at+6+j)/127)
}
for(let i=0;i<n;i++)tri.push(buffer.readUInt16LE(at+i*2))
const g=new T.BufferGeometry()
g.setIndex(tri)
g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
const p=g.attributes.position.array,r=g.attributes.normal.array
// Use the actual rig and all the UV seam duplicates. A shoulder moving
// forward should affect neither the opposite arm nor the face solver.
{
  const rig=g.clone(),p=rig.attributes.position.array,n=rig.attributes.normal.array
  const before=p.slice(),active=sculptBody(rig),move=shoulderMotion(rig,active)
  const resting=p.slice(),normals=n.slice(),keys=new Map()
  for(let i=0;i<p.length;i+=3){
    const key=before.subarray(i,i+3).join(',')
    if(!keys.has(key))keys.set(key,[])
    keys.get(key).push(i)
  }
  let seams=0
  for(const indices of keys.values())if(indices.length>1)seams++
  assert.ok(seams>100)
  for(let side=0;side<2;side++){
    move(side,1,true)
    let shoulder=0
    for(let k=0;k<p.length;k+=3){
      const d=Math.hypot(p[k]-resting[k],p[k+1]-resting[k+1],p[k+2]-resting[k+2])
      if((before[k]>0)!==Boolean(side)||before[k+1]>1.08)assert.equal(d,0)
      else shoulder=Math.max(shoulder,d)
    }
    assert.ok(shoulder>.005&&shoulder<.025)
    for(const set of keys.values())for(let i=1;i<set.length;i++)
      assert.deepEqual(p.subarray(set[0],set[0]+3),p.subarray(set[i],set[i]+3))
    move(side,0,false)
    assert.deepEqual(p,resting)
    assert.deepEqual(n,normals)
  }
  console.log('Escápulas independientes, costuras cerradas y reposo exacto OK')
}
const resting=p.slice(),normals=r.slice()
const tissue=facialResponse(g,resting)
for(const side of [-1,1]){
  const {last}=contact({side})
  tissue.apply(last,1)
  assert.ok(tissue.state.peak>.026&&tissue.state.peak<=.057001)
  let movement=0,near=0,far=0
  for(let i=0;i<p.length;i+=3){
    const dx=p[i]-resting[i]
    movement+=dx
    if(resting[i]*side>0)near+=Math.abs(dx)
    else far+=Math.abs(dx)
    if(resting[i+1]<6.78*.159)assert.equal(dx,0)
  }
  assert.ok(side*movement<0&&near>far)
  assert.ok(r.every(Number.isFinite))
  assert.notDeepEqual(r,normals)
  tissue.restore()
  assert.deepEqual(r,normals)
  assert.deepEqual(p,resting)
  assert.equal(tissue.state.pressure.lengthSq()+tissue.state.shear.lengthSq(),0)
  tissue.apply(last,duration)
  assert.equal(tissue.state.peak,0)
}
for(const opts of [{high:false},{blocked:true}])tissue.apply(contact(opts).last,1)
assert.deepEqual(p,resting)
console.log('Malla real, dirección, límites y restauración exacta de vértices y normales OK')

// The pads can redirect the lip line, but must not push the cheek through
// the orbit. Compare oriented triangle areas against the actual export.
const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),initialNormal=new T.Vector3()
function areaNormal(array,t){
  u.fromArray(array,tri[t]*3)
  return v.fromArray(array,tri[t+1]*3).sub(u).cross(w.fromArray(array,tri[t+2]*3).sub(u))
}
const lowerLip=[]
for(let i=0;i<p.length;i+=3){
  if(Math.abs(resting[i])<.03&&resting[i+2]>.22&&Math.abs(resting[i+1]/.159-7.49)<.075)lowerLip.push(i)
}
assert.ok(lowerLip.length)
function sampleMesh(offset,direction,age,force=1.68){
  tissue.apply({high:true,blocked:false,direction,offset,square:1,force},age)
  assert.ok(tissue.state.peak<=.057001)
  for(let t=0;t<tri.length;t+=3){
    initialNormal.copy(areaNormal(resting,t))
    assert.ok(initialNormal.dot(areaNormal(p,t))>=0,'Triángulo invertido '+t/3+' a '+age+' en '+offset)
  }
  const lip=k=>lowerLip.reduce((sum,i)=>sum+p[i+k]-resting[i+k],0)/lowerLip.length
  const movement=[lip(0),lip(1),tissue.state.peak]
  tissue.restore()
  return movement
}
for(const [offset,direction] of [
  [[.095,-.058,-.09],[-.77,.08,.63]], [[-.051,-.096,-.09],[.16,.81,.63]],
  [[.051,-.058,-.09],[-.16,.08,.98]], [[-.033,.025,-.106],[.17,.01,.96]],
  [[0,-.03,-.11],[0,0,1]]
]){
  for(const age of [.5,1,1.5,2,2.5,3,4,5,6,7])sampleMesh(offset,direction,age)
}
const hook=(age,force)=>sampleMesh([.095,-.058,-.09],[-.77,.08,.63],age,force)
const hard=hook(2,1.22)
assert.ok(hard[0]<-.027&&hook(7,1.22)[0]>.004)
assert.ok(hard[2]>hook(2,.5)[2]*1.45)
assert.ok(sampleMesh([-.051,-.096,-.09],[.16,.81,.63],2,1.22)[1]>.011)
assert.deepEqual(hook(2,1.22),hard)
console.log('Cinco contactos máximos, presión, ascendente y retorno de los labios OK')
