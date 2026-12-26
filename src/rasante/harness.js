import * as T from 'three'
import {blend,clamp} from './flight.mjs'
import {membraneGrid} from './fabric.mjs'

const V=(...a)=>new T.Vector3(...a)
const bind=V(.677,0,.051),axis=bind.clone().normalize()
const upper=.359,lower=bind.length()-upper

// Solve shoulder-elbow-wrist with the outer elbow as the pole. The shoulder
// joint is mirrored by its parent. Work on the same side in both local frames.
export function brakeArm(joint,hand){
 const skins=joint.children.filter(o=>o.isMesh).map(o=>{
  const {position:p,normal:n}=o.geometry.attributes
  return {p,n,v:p.clone(),norm:n.clone(),geometry:o.geometry}
 })
 const wrist=V(),bend=V(),elbow=V(),direction=V(),bone=V(),vertex=V(),other=V()
 const upperQ=new T.Quaternion(),lowerQ=upperQ.clone(),inverse=upperQ.clone()
 const hinge=axis.clone().multiplyScalar(upper)
 let active=false
 return (amount,brake,grip)=>{
  const f=blend(amount,.25,.98)
  if(!f&&!active)return
  active=f>0
  inverse.copy(joint.quaternion).invert()
  wrist.set(.212+.076*brake,-.186-.082*brake,-.554+.414*brake).applyQuaternion(inverse)
  wrist.lerpVectors(bind,wrist,f)
  const length=clamp(wrist.length(),upper-lower+.0001,upper+lower)
  direction.copy(wrist).normalize()
  bend.set(1,.15,.25).applyQuaternion(inverse)
  bend.addScaledVector(direction,-direction.dot(bend)).normalize()
  const along=(length*length+upper*upper-lower*lower)/(2*length)
  elbow.copy(direction).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)))
  upperQ.setFromUnitVectors(axis,bone.copy(elbow).normalize())
  lowerQ.setFromUnitVectors(axis,bone.subVectors(wrist,elbow).normalize())
  hand.position.copy(wrist)
  hand.quaternion.copy(lowerQ)
  for(const {p,n,v,norm,geometry} of skins){
   if(!f){p.copyArray(v.array);n.copyArray(norm.array)}
   else for(let i=0;i<p.count;i++){
    vertex.fromBufferAttribute(v,i)
    const w=blend(vertex.dot(axis),upper-.067,upper+.067)
    other.copy(vertex).sub(hinge).applyQuaternion(lowerQ).add(elbow)
    vertex.applyQuaternion(upperQ).lerp(other,w)
    p.setXYZ(i,vertex.x,vertex.y,vertex.z)
    vertex.fromBufferAttribute(norm,i)
    other.copy(vertex).applyQuaternion(lowerQ)
    vertex.applyQuaternion(upperQ).lerp(other,w).normalize()
    n.setXYZ(i,vertex.x,vertex.y,vertex.z)
   }
   p.needsUpdate=n.needsUpdate=true
   geometry.computeBoundingSphere()
  }
  // The suspension line is driven by the point inside the closed glove.
  if(grip)grip.set(.092,-.02,0).applyQuaternion(hand.quaternion).add(wrist).applyQuaternion(joint.quaternion)
 }
}

// Both skins, inter-cell ribs and bridle endpoints sample one displacement
// field. Transport the original smooth normals by its local gradient.
export function canopyFabric(group,span){
 const grid=membraneGrid(16,7,true)
 function coords(x,z){return .5+z/(2.57-.035*x*x)}
 const panels=group.children.map(obj=>{
  const {position:p,normal:n}=obj.geometry.attributes
  const uv=new Float32Array(2*p.count)
  for(let i=0;i<p.count;i++){
   uv[i*2]=.5+p.getX(i)/span
   uv[i*2+1]=coords(p.getX(i),p.getZ(i))
  }
  return {uv,p,n,rest:p.clone(),normal:n.clone()}
 })
 const normal=V()
 // During extraction the centre fills first. Keep the tips tucked in
 // and hanging below it until the span takes the load. The same bend
 // and its derivative drive skin positions, line attachments and normals.
 let tuck=0,sag=0
 function inflate(point,u,v){
  const w2=(2*u-1)**2
  point.x*=1-tuck*w2
  point.y+=grid.sample(u,v)-sag*w2*(.5+.5*w2)
  return point
 }
 const point=V()
 function update(t,q,brake,bank){
  grid.solve(t,q,brake,bank)
  tuck=.235*(1-blend(q,.18,.99))
  sag=1.86*(1-blend(q,.33,.99))-.11*Math.sin(Math.PI*blend(q,.76,1))
  for(const {uv,p,n,rest,normal:original} of panels){
   for(let i=0;i<p.count;i++){
    const u=uv[i*2],v=uv[i*2+1],z=rest.getZ(i),x=rest.getX(i)
    inflate(point.fromBufferAttribute(rest,i),u,v)
    p.setXYZ(i,point.x,point.y,z)
    const dx=(grid.sample(u+.015,v)-grid.sample(u-.015,v))/(.03*span)
    const dz=(grid.sample(u,v+.02)-grid.sample(u,v-.02))/(.04*(2.57-.035*x*x))
    normal.fromBufferAttribute(original,i)
    const w=2*u-1,bend=-sag*w*(1+2*w*w)*2/span
    normal.x-=(dx+bend+dz*.07*x*z/(2.57-.035*x*x))*normal.y
    normal.x/=1-3*tuck*w*w
    normal.z-=dz*normal.y
    normal.normalize()
    n.setXYZ(i,normal.x,normal.y,normal.z)
   }
   p.needsUpdate=n.needsUpdate=true
  }
 }
 function pin(end){
  return inflate(end,.5+end.x/span,coords(end.x,end.z))
 }
 return {update,pin}
}
