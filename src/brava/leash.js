import * as T from 'three'
import {deckTop} from './stance.js'
import {radius,station} from './planing.mjs'
import {floor,clamp,smooth} from './surf.mjs'
import {swell} from './break.mjs'

const V=()=>new T.Vector3()
export const leashLength=1.71
// The anchors live on different moving frames. Solve a fresh constrained
// loop at each sample so a jump can be scrubbed backwards or drawn in POV.
export function leash(parent,board){
 const segments=36,sides=7
 const points=Array.from({length:segments+1},V)
 const waves=points.map((_,j)=>Math.sin(Math.PI*j/segments))
 const offsets=points.map(V),index=[]
 const geo=new T.BufferGeometry()
 const attrib=()=>new T.BufferAttribute(new Float32Array(points.length*sides*3),3).setUsage(T.DynamicDrawUsage)
 const pos=attrib(),norm=attrib()
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides
   index.push(a,b,a+sides,b,b+sides,a+sides)
 }
 geo.setIndex(index);geo.setAttribute('position',pos);geo.setAttribute('normal',norm)
 const tube=new T.Mesh(geo,new T.MeshPhongMaterial({color:0x111f22,specular:0x53605f,shininess:42}))
 tube.name='leash';tube.frustumCulled=false;parent.add(tube)
 tube.userData.path=points
 const kneeDir=V(),start=V(),end=V(),axis=V(),side=V(),across=V(),normal=V(),inverse=new T.Matrix4()
 function arc(length,flying,s){
   let total=0
   for(let i=0;i<=segments;i++){
     const a=i/segments
     const p=points[i].lerpVectors(start,end,a).addScaledVector(offsets[i],waves[i]*length)
     // The cuff and plug are rigid attachments. Only the free span can lift.
     if(i>0&&i<segments&&!s.origin){
       const edge=Math.max(Math.abs(p.x)-radius(station(p.z)),p.z-1)
       const lift=deckTop(p.x,Math.min(1,p.z))+.009-p.y
       p.y+=Math.max(0,lift)*(1-smooth(.01,.16,edge))
     }
     p.applyMatrix4(board.matrixWorld)
     const sea=floor(p.x)+swell(p.x,s.d-p.z,s.t)+.014
     p.y+=Math.max(0,sea-p.y)*(1-flying)*smooth(0,.17,Math.min(a,1-a))
     if(i)total+=p.distanceTo(points[i-1])
   }
   return total
 }
 return (s,ankle,knee,flying)=>{
   inverse.copy(board.matrixWorld).invert()
   start.copy(ankle).applyMatrix4(inverse)
   kneeDir.copy(knee).applyMatrix4(inverse).sub(start).normalize()
   // The swivel is on the outside of the ankle cuff, facing the tail.
   side.set(-.85,1.26,.65)
   side.addScaledVector(kneeDir,-side.dot(kneeDir)).normalize()
   start.addScaledVector(kneeDir,.029).addScaledVector(side,.047)
   end.set(.07,.087,.94)
   const pull=clamp(s.speed/11)*(1-.3*flying)
   // Resolve drag in the water frame even when the board yaws across the lip.
   const wash=(s.wash||0)*flying
   const drag=axis.set(.49-.23*Math.sin(3.5*s.t)+.62*wash,-.49+.115*s.up-.18*wash,1.45).transformDirection(inverse)
   for(let i=0;i<=segments;i++){
     const t=i/segments
     const shake=.12*Math.sin(.36*s.d+7*t)+.065*Math.cos(t*12-s.t*3)
     offsets[i].set(.06+.29*s.lean-.43*Math.cos(t*3.9)+shake*pull-.52*flying*Math.sin(3.86*t+.53*s.t),
       -.19-.42*flying+.27*Math.cos(4*t)+.06*shake,.69+.47*pull+.12*Math.cos(5*t)+shake*pull)
     const lift=flying*waves[i]
     offsets[i].lerp(drag,.67*lift)
     offsets[i].x-=.24*lift*Math.sin(6.28*t)
     offsets[i].y+=.24*lift*Math.sin(6.28*t)
   }
   let low=0,high=1.6
   for(let iteration=0;iteration<15;iteration++){
     const value=(low+high)*.5
     if(arc(value,flying,s)<leashLength)low=value
     else high=value
   }
   side.set(0,1,0)
   for(let i=0;i<=segments;i++){
     const centre=points[i]
     axis.subVectors(points[Math.min(segments,i+1)],points[Math.max(0,i-1)]).normalize()
     across.crossVectors(axis,side).normalize()
     side.crossVectors(across,axis).normalize()
     const size=i===0?.013:i===1?.007:i===segments?.009:.0034
     for(let j=0;j<sides;j++){
       const angle=j*Math.PI*2/sides
       normal.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle))
       norm.setXYZ(i*sides+j,normal.x,normal.y,normal.z)
       pos.setXYZ(i*sides+j,centre.x+normal.x*size,centre.y+normal.y*size,centre.z+normal.z*size)
     }
   }
   pos.needsUpdate=norm.needsUpdate=true
 }
}
