import * as T from 'three'
import {smooth,clamp} from './course.mjs'

const at=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))
export function hold(t,trailing){
 return trailing?at(t,.87,1.245,1.57,1.84):at(t,1.095,1.397,1.525,1.77)
}

// The two palms load different spans of the same line, either side of a
// fixed fitting. Measure u from the bow end of each span on both gunwales.
export function handline(side,core,braids,trailing){
 const u=trailing?.196:.711,half=.089
 const lift=new T.Vector3(side*(trailing?.055:.115),trailing?.085:.091,0)
 // Keep a short length straight within the closed fingers. Taper the
 // displacement to zero at the fittings, also on each helical strand.
 const rings=[core,...braids].map(({geometry:g})=>{
  const {path,tubularSegments:n,radialSegments:m}=g.parameters
  const p=g.attributes.position,rest=p.array.slice()
  const pulls=Array.from({length:n+1},(_,i)=>{
   const param=path.getUtoTmapping(i/n)
   const v=side>0?param:1-param
   return Math.min(1,v/(u-half),(1-v)/(1-u-half))
  })
  return {p,rest,pulls,stride:3*(m+1)}
 })
 const offset=new T.Vector3(),previous=offset.clone(),extra=offset.clone()
 const inverse=new T.Quaternion()
 function deform(){
  if(previous.equals(offset))return
  previous.copy(offset)
  for(const {p,rest,pulls,stride} of rings){
   for(let i=0;i<pulls.length;i++){
    const x=offset.x*pulls[i],y=offset.y*pulls[i],z=offset.z*pulls[i]
    for(let k=i*stride;k<(i+1)*stride;k+=3){
     p.array[k]=rest[k]+x;p.array[k+1]=rest[k+1]+y;p.array[k+2]=rest[k+2]+z
    }
   }
   p.needsUpdate=true
  }
 }
 const path=core.geometry.parameters.path,param=side>0?u:1-u
 const center=path.getPoint(param),along=path.getTangent(param).negate()
 const up=new T.Vector3(0,1,0),back=new T.Vector3().crossVectors(along,up).normalize()
 up.crossVectors(back,along)
 const basis=new T.Matrix4().makeBasis(along,up,back)
 const pitch=new T.Quaternion(),axis=new T.Vector3(1,0,0)
 function reset(){
  offset.set(0,0,0)
  deform()
 }
 function grip(boat,t,grab,shoulder,reach,point,rotation){
  const load=at(t,1.25,1.44,1.55,1.76)
  const pull=trailing?at(t,1.15,1.273,1.597,1.776)*(.60+.4*load)
                     :at(t,1.284,1.4,1.54,1.708)*(.63+.37*load)
  offset.copy(lift).multiplyScalar(pull)
  // Roll the wrist about the line while leaving it inside the fingers.
  const curl=.16-.72*smooth(1.265,1.66,t)
  rotation.setFromRotationMatrix(basis).multiply(pitch.setFromAxisAngle(axis,curl))
  point.addVectors(center,offset).multiply(boat.scale)
  point.add(extra.set(0,.039,.08).applyQuaternion(rotation))
  point.y+=.071*(1-clamp((grab-.55)/.45))
  point.applyQuaternion(boat.quaternion).add(boat.position)
  rotation.premultiply(boat.quaternion)
  // When the raft pitches away, take up the remaining distance in the
  // line, keeping the wrist within reach of the shoulder.
  extra.subVectors(shoulder,point)
  const distance=extra.length()
  if(distance>reach&&grab>.78){
   extra.multiplyScalar((1-reach/distance)*smooth(.78,1,grab))
   point.add(extra)
   offset.add(extra.applyQuaternion(inverse.copy(boat.quaternion).invert()).divide(boat.scale))
  }
  deform()
 }
 return {reset,grip}
}
