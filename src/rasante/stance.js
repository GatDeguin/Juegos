import * as T from 'three'
import {blend,lerp,clamp} from './flight.mjs'
import {ledgeY} from './exit.mjs'
const v=(...a)=>new T.Vector3(...a),up=v(0,1,0)
// A local two-link solution retains the original seams and mesh weights.
// Keep the boot contact centres within their measured flight envelope.
// Knee flexion under the canopy is separate from the weight-bearing launch.
export function support(leg,shoe,side){
 const panels=leg.children.filter(o=>o.isMesh).map(o=>[o.geometry,o.geometry.attributes.position.array.slice()])
 const hip=v(.103,0,.119),ankle=v(),knee=v(),axis=v(),pole=v(),rest=v(.319,0,.971)
 return (f,a,deploy=0,brake=0)=>{
  const load=a?.planted||0,angle=a?.pitch||0
  const bank=clamp(f.roll*side,-1,1)
  const glide=(1-load)*(1-deploy)
  const flex=glide*(.012*bank+.012*f.tuck+.0025*Math.sin(6.3*f.t+side))
  const rise=deploy*(.14+.064*brake+.07*bank)
  const phase=side<0?0:1,release=a?blend(a.t,-.76,-.55)*phase:0
  const dx=.19+.027*phase,dy=ledgeY+.143+.11*release-f.y
  const dz=1.84+.29*phase+.081*release+f.s
  ankle.set(dx,dy*Math.cos(angle)+dz*Math.sin(angle),dz*Math.cos(angle)-dy*Math.sin(angle))
  ankle.lerp(rest,1-load)
  ankle.y+=flex+rise
  ankle.x-=deploy*(.088+.017*bank)
  ankle.z-=deploy*(.095+.031*brake)
  axis.subVectors(ankle,hip)
  const len=axis.length()
  axis.normalize()
  pole.set(.12,-Math.sin(angle),-Math.cos(angle)).addScaledVector(axis,-axis.dot(pole)).normalize()
  knee.lerpVectors(hip,ankle,.493).addScaledVector(pole,load*Math.sqrt(Math.max(0,.447**2-(len*.5)**2)))
  knee.y+=.016*glide*bank-.022*glide*f.tuck-deploy*(.103+.046*brake)
  knee.x+=.008*glide*bank
  shoe.position.copy(ankle)
  shoe.rotation.set((Math.PI/2-angle-.34*release)*load+glide*(.12*f.tuck-.064*bank)-.31*deploy,.145+.085*bank*glide,glide*.081*bank,'XYZ')
  for(const [g,b] of panels){
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const z=b[i*3+2],h=clamp((z-.119)/.852),u=h<.493?h/.493:(h-.493)/.507
    const from=h<.493?hip:knee,to=h<.493?knee:ankle
    const x=b[i*3]+lerp(from.x,to.x,u)-lerp(hip.x,rest.x,h)
    const y=b[i*3+1]+lerp(from.y,to.y,u)
    p.setXYZ(i,x,y,z+lerp(from.z,to.z,u)-lerp(hip.z,rest.z,h))
   }
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  }
 }
}

export function membrane(geometry,feet){
 const p=geometry.attributes.position,model=p.array.slice()
 return (a,f,deploy=0)=>{
  const load=a?.planted||0
  for(let i=0;i<p.count;i++){
   const z=model[3*i+2],x=model[i*3],u=clamp((z-.143)/.884)
   const w=clamp(.5+x/(.22+.416*u))
   const left=feet[0].position,right=feet[1].position
   const y=lerp(left.y,right.y,w)*u-.103*Math.sin(Math.PI*u)*load
   const depth=(lerp(left.z,right.z,w)-.971)*u
   const loadFlutter=(1-load)*(.0021+.0036*f.tuck)*Math.sin(37*f.t+13*x+5*u)*Math.sin(Math.PI*w)*u
   p.setXYZ(i,x*(1-.42*load*u-.25*deploy*u),model[3*i+1]+y+loadFlutter-.081*deploy*Math.sin(Math.PI*u),z+depth)
  }
  p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere()
 }
}
