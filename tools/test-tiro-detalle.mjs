import assert from 'node:assert/strict'
import * as T from 'three'
import {athleteBind,makeSquad} from '../src/tiro-personas.js'
import {playerDetail} from '../src/tiro-detalle.js'
import {visibleGrass,ballDetail} from '../src/tiro-campo.js'

const camera=new T.PerspectiveCamera(45,16/9,.05,900)
const squad=makeSquad(athleteBind()),actors=[]
for(const geo of Object.values(squad)){
 const rig={g:new T.Group(),J:athleteBind()}
 rig.J.pel.set(0,.96,0)
 for(const [key,mesh] of Object.entries({mesh:'body',upper:'upper',portrait:'head'})){
  const obj=rig[key]=new T.SkinnedMesh(geo[mesh],[])
  obj.frustumCulled=false
  rig.g.add(obj)
 }
 actors.push(rig)
}
const original=actors.map(a=>[a.mesh,a.upper,a.portrait].map(m=>[m,m.geometry,m.material]))
const shadows={needsUpdate:true,render(){
 for(const actor of actors)for(const m of [actor.mesh,actor.upper,actor.portrait]){
  assert.ok(!Array.isArray(m.material))
  assert.ok(m.geometry.index.count<16000)
 }
}}
const level=playerDetail(squad,actors,{shadowMap:shadows})
const normals={renderOverride(){
 for(const actor of actors)assert.ok(!Array.isArray(actor.portrait.material))
 throw Error('interrupción de prueba')
}}
level.normals(normals)
for(const [z,min,max] of [[2,89000,97000],[7,18000,21000],[21,7300,8500],[2,89000,97000]]){
 camera.position.set(0,1,z)
 camera.lookAt(0,1,0)
 level.begin(camera,720)
 shadows.render([{}])
 assert.throws(()=>normals.renderOverride(),/interrupción/)
 for(const triplet of original){
  let triangles=0
  for(const [m,full,mat] of triplet){
   assert.equal(m.material,mat)
   const g=m.geometry,p=g.attributes.position
   if(z===2)assert.equal(g,full)
   assert.equal(g.morphAttributes.position.length,full.morphAttributes.position.length)
   if(full.userData.gnm)assert.deepEqual(g.morphAttributes.position.map(a=>a.name),['parpadeo','respirar','atencion','sonrisa','esfuerzo'])
   assert.deepEqual(g.groups.map(x=>x.materialIndex),full.groups.map(x=>x.materialIndex))
   assert.equal(g.groups.reduce((a,x)=>a+x.count,0),g.index.count)
   for(const a of [...Object.values(g.attributes),...g.morphAttributes.position]){
    assert.equal(a.count,p.count)
    assert.ok(a.array.every(Number.isFinite))
   }
   assert.ok(g.index.array.every(x=>x>=0&&x<p.count))
   triangles+=g.index.count/3
  }
  assert.ok(triangles>=min&&triangles<=max,triangles)
 }
 level.end()
 for(const triplet of original)for(const [m,g,mat] of triplet){
  assert.equal(m.material,mat)
  assert.equal(m.geometry,g)
  assert.equal(m.boundingSphere,null)
  assert.equal(m.frustumCulled,false)
 }
}
console.log('Nueve cuerpos con gestos, tres niveles por tamaño en pantalla y restauración tras cada pase OK')

let seed=149
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const base=new T.InstancedBufferGeometry()
const data=Float32Array.from({length:59000*3},random)
base.setAttribute('bladeSeed',new T.InstancedBufferAttribute(data,3))
base.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3))
const grass=new T.Mesh(base)
const filter=visibleGrass(grass),view=new T.Matrix4(),frustum=new T.Frustum(),v=new T.Vector3()
const grassCounts=[]
const cell=(seed,a,size)=>(seed-Math.floor(seed-a/size+.5))*size
for(let n=0;n<34;n++){
 base.instanceCount=[59000,27800,12100][n%3]
 const {position:p}=camera
 p.set(random()*70-35,n%3?.05+random()*3:8+random()*17,random()*65-15)
 camera.aspect=n%4?16/9:9/16
 camera.fov=25+random()*55
 camera.updateProjectionMatrix()
 camera.lookAt(p.x+random()*30-15,0,p.z+random()*50-25)
 camera.updateMatrixWorld()
 filter.begin(camera)
 const g=grass.geometry
 const kept=new Set(g.attributes.bladeSeed.array.subarray(0,g.instanceCount*3))
 grassCounts.push(g.instanceCount/base.instanceCount)
 frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 for(let i=0;i<base.instanceCount*3;i+=3){
  const size=data[i+2]<.57?3.82:data[i+2]<.873?8.6:20
  const x=cell(data[i],Math.floor(p.x*4)/4,size),z=cell(data[i+1],Math.floor(p.z*4)/4,size)
  if(frustum.containsPoint(v.set(x,.09,z)))assert.ok(kept.has(data[i]),'Césped visible descartado')
 }
 filter.end()
 assert.equal(grass.geometry,base)
}
assert.ok(grassCounts.reduce((a,n)=>a+n,0)/grassCounts.length<.6)
const ball=new T.Mesh(new T.SphereGeometry(.11,224,144)),trail=new T.Group()
trail.add(new T.Mesh(ball.geometry))
const ballGeo=ball.geometry,detail=ballDetail(ball,trail,g=>g,.11)
for(const [d,segments] of [[.5,224],[1.6,104],[15,48]]){
 camera.fov=45
 camera.position.set(0,0,d);camera.lookAt(0,0,0)
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 detail.begin(camera,720)
 assert.equal(ball.geometry.parameters.widthSegments,segments)
 detail.end()
 assert.equal(ball.geometry,ballGeo)
 assert.equal(trail.children[0].geometry,ballGeo)
}
console.log('34 encuadres con césped dentro y fuera de cámara y tres distancias de la pelota OK')
