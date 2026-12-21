import * as T from 'three'
import {blend,lerp,clamp} from './flight.mjs'
import {ledgeY} from './exit.mjs'
const v=(...a)=>new T.Vector3(...a),up=v(0,1,0)
// A local two-link solution retains the original seams and mesh weights.
// Only the short run-in uses changing vertices. The cruise pose is restored once.
export function support(leg,shoe,side){
 const panels=leg.children.filter(o=>o.isMesh).map(o=>[o.geometry,o.geometry.attributes.position.array.slice()])
 const hip=v(.103,0,.119),ankle=v(),knee=v(),axis=v(),pole=v(),rest=v(.319,0,.971)
 let active=false
 return (f,a)=>{
  if(!active&&!a?.planted)return
  const load=a?.planted||0,angle=a?.pitch||0
  active=load>0
  const phase=side<0?0:1,release=a?blend(a.t,-.76,-.55)*phase:0
  const dx=.19+.027*phase,dy=ledgeY+.143+.11*release-f.y
  const dz=1.84+.29*phase+.081*release+f.s
  ankle.set(dx,dy*Math.cos(angle)+dz*Math.sin(angle),dz*Math.cos(angle)-dy*Math.sin(angle))
  ankle.lerp(rest,1-load)
  axis.subVectors(ankle,hip)
  const len=axis.length()
  axis.normalize()
  pole.set(.12,-Math.sin(angle),-Math.cos(angle)).addScaledVector(axis,-axis.dot(pole)).normalize()
  knee.lerpVectors(hip,ankle,.493).addScaledVector(pole,load*Math.sqrt(Math.max(0,.447**2-(len*.5)**2)))
  shoe.position.copy(ankle)
  shoe.rotation.set((Math.PI/2-angle-.34*release)*load,.145,0,'XYZ')
  for(const [g,b] of panels){
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const z=b[i*3+2],h=clamp((z-.119)/.852),u=h<.493?h/.493:(h-.493)/.507
    const from=h<.493?hip:knee,to=h<.493?knee:ankle
    const x=b[i*3]+load*(lerp(from.x,to.x,u)-lerp(hip.x,rest.x,h))
    const y=b[i*3+1]+lerp(from.y,to.y,u)
    p.setXYZ(i,x,y,z+lerp(from.z,to.z,u)-lerp(hip.z,rest.z,h))
   }
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }
 }
}

export function membrane(geometry,feet){
 const p=geometry.attributes.position,model=p.array.slice()
 let active=false
 return a=>{
  if(!active&&!a?.planted)return
  const load=a?.planted||0
  active=load>0
  for(let i=0;i<p.count;i++){
   const z=model[3*i+2],x=model[i*3],u=clamp((z-.143)/.884)
   const w=clamp(.5+x/(.22+.416*u))
   const left=feet[0].position,right=feet[1].position
   const y=lerp(left.y,right.y,w)*u-.103*Math.sin(Math.PI*u)*load
   const depth=(lerp(left.z,right.z,w)-.971)*u
   p.setXYZ(i,x*(1-.42*load*u),model[3*i+1]+y,z+depth)
  }
  p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere()
 }
}
