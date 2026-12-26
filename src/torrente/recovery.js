import * as T from 'three'
import {smooth,clamp} from './course.mjs'
import {object} from './land.js'

const {sin,cos,PI}=Math
const V=(...a)=>new T.Vector3(...a)
const up=V(0,1,0),forward=V(0,0,1)
const windowAt=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))

// Head and arms move independently of the bow. All poses are evaluated
// against simulation time, including at half speed or on a frozen replay.
export function recovery(scene,cloth){
 const head=V(),base=V()
 const material=(color,roughness)=>new T.MeshStandardMaterial({color,roughness,...cloth})
 const suit=material(0xf45516,.73),glove=material(0x202932,.76),armor=material(0x465359,.54)
 const binding=material(0x0d191b,.5),tape=material(0xcbdad6,.47)
 const oval=new T.SphereGeometry(1,18,14)
 function pad(parent,m,x,y,z,w,h,d){
  const mesh=object(parent,oval,m)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
  return mesh
 }
 function gloveRig(side){
  const root=new T.Group(),hand=new T.Group(),sleeve=new T.Group()
  scene.add(root);root.add(hand,sleeve)
  const upper=object(root,new T.CapsuleGeometry(.081,.227,7,18),suit)
  const joint=pad(root,suit,0,0,0,.091,.089,.091)
  const palm=new T.Group();palm.scale.x=side;hand.add(palm)
  pad(palm,glove,0,0,-.033,.055,.028,.082)
  pad(palm,binding,0,-.009,-.06,.056,.019,.051)
  pad(palm,armor,0,.02,-.045,.049,.011,.049)
  for(let i=0;i<3;i++)pad(palm,binding,.002,.031,-.023-i*.008,.027,.002,.002).rotation.y=-.16
  // Local joints at the knuckle, middle joint and fingertip.
  const joints=[]
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.026,scale=[.95,1.02,.96,.78][i]
   let parent=palm
   for(let j=0;j<3;j++){
    const pivot=new T.Group()
    parent.add(pivot)
    if(!j)pivot.position.set(x,.001,-.081+.013*Math.abs(i-1.28))
    else pivot.position.z=-[0,.045,.029][j]*scale
    const len=[.045,.029,.022][j]*scale
    const r=(.0148-j*.0013)*(i===3?.91:1)
    pad(pivot,glove,0,0,-len*.48,r,r*1.08,len*.51+.009)
    pad(pivot,j===0?armor:binding,0,r*.88,-len*.41,r*.84,.004,len*.43)
    joints.push({pivot,i,j})
    parent=pivot
   }
  }
  const thumb=new T.Group()
  palm.add(thumb);thumb.position.set(-.034,-.006,-.016)
  pad(thumb,glove,0,0,-.023,.021,.019,.044)
  pad(thumb,glove,.009,-.005,-.069,.017,.016,.032).rotation.y=-.43
  pad(thumb,armor,.004,.009,-.069,.014,.005,.021).rotation.y=-.43
  // Orange drysuit, rubber wrist seal, reflective tape and molded seams.
  for(const [z,r,len,m] of [[.009,.047,.071,glove],[.048,.055,.053,binding],[.064,.056,.006,tape],[.082,.062,.022,armor],[.195,.074,.224,suit]]){
   const ring=object(sleeve,new T.CylinderGeometry(r*1.05,r*.94,len,24),m)
   ring.rotation.x=PI/2;ring.position.z=z
  }
  for(let i=0;i<4;i++){
   const fold=object(sleeve,new T.TorusGeometry(.069+i*.0017,.005,7,24),suit)
   fold.position.z=.102+i*.024;fold.rotation.x=.06*cos(i*4);fold.rotation.y=.088*sin(i*5)
  }
  root.traverse(n=>n.layers.set(1))
  const shoulder=V(),elbow=V(),axis=V(),bend=V(),w=V(),bone=V(),rest=V(),target=V()
  const rot=new T.Quaternion(),reachRot=new T.Quaternion(),euler=new T.Euler()
  return (cam,boat,t,brace,sideOut)=>{
   const spilled=t>0
   const trailing=side!==sideOut
   const reach=spilled?windowAt(t,.016,.22,1.82,2.22):brace
   root.visible=reach>.001
   if(!root.visible)return
   const outside=windowAt(t,.18,.55,1.44,1.98)
   const grab=spilled?windowAt(t,trailing?.86:1.14,trailing?1.25:1.46,1.62,1.95):brace
   const s=spilled?sideOut:side
   // The outside hand sculls while the inner hand catches the perimeter
   // line. The second hand plants farther forward for the pull over the tube.
   const scull=sin((t-.24)*6.6+side*.42)
   const x=side*(.314+.061*scull*outside)
   const y=-.68+reach*(.61+outside*.092*scull)
   rest.set(x,y,-.33-.145*reach).applyQuaternion(cam.quaternion).add(cam.position)
   const along=spilled?(trailing?-.425:-.628):-.58
   target.set(s*(spilled?.827:.706),spilled?.539:.544,along).applyQuaternion(boat.quaternion).add(boat.position)
   w.copy(rest).lerp(target,grab)
   shoulder.set(side*.208,-.232,-.067*grab).applyQuaternion(cam.quaternion).add(cam.position)
   axis.subVectors(w,shoulder)
   const d=clamp(axis.length(),.098,.718)
   axis.normalize()
   w.copy(shoulder).addScaledVector(axis,d)
   bend.set(side*.85,-1,.27).applyQuaternion(cam.quaternion)
   bend.addScaledVector(axis,-bend.dot(axis)).normalize()
   const alongArm=(d*d+.378**2-.343**2)/(2*d)
   elbow.copy(shoulder).addScaledVector(axis,alongArm).addScaledVector(bend,Math.sqrt(Math.max(0,.378**2-alongArm**2)))
   joint.position.copy(elbow)
   upper.position.lerpVectors(elbow,shoulder,.5)
   upper.quaternion.setFromUnitVectors(up,bone.subVectors(shoulder,elbow).normalize())
   sleeve.position.copy(w)
   sleeve.quaternion.setFromUnitVectors(forward,bone.subVectors(elbow,w).normalize())
   hand.position.copy(w)
   rot.setFromEuler(euler.set(.18+.37*scull*outside,-side*.14,side*(.26+.37*outside),'YXZ')).premultiply(cam.quaternion)
   reachRot.setFromEuler(euler.set(-.24,s*(spilled?1.03:-.86),-s*.08,'YXZ')).premultiply(boat.quaternion)
   hand.quaternion.copy(rot).slerp(reachRot,grab)
   for(const {pivot,i,j} of joints){
    pivot.rotation.x=-.065-grab*[.44,1.05,.71][j]-.07*sin(i*.9+t*6.)
    pivot.rotation.y=j?0:(1.5-i)*(.17-.14*grab)
   }
   thumb.rotation.set(-.31-grab*.62,.85-.31*grab,.32)
  }
 }
 const arms=[gloveRig(-1),gloveRig(1)]
 return (f,cam,boat,calm)=>{
  const t=calm?0:f.spill,s=f.spillSide
  const remaining=f.air?2*f.airGap/(Math.sqrt(f.airSpeed*f.airSpeed+19.62*f.airGap)-f.airSpeed+.001):0
  const brace=f.air?smooth(.24,.48,f.air.t)*(1-smooth(.22,.61,remaining)):smooth(.046,.41,f.landing)
  if(t){
   const out=windowAt(t,0,.52,1.38,2.12)
   const plunge=smooth(.146,.61,t)*(1-smooth(.76,1.24,t))
   const haul=windowAt(t,.84,1.17,1.2,1.77)
   const flip=windowAt(t,.07,.39,.48,1.05)
   const look=windowAt(t,.4,.95,1.37,2.13)
   const pull=windowAt(t,1.22,1.62,1.64,2.18)
   base.copy(cam.position)
   head.set(s*(1.445+.035*sin(10*t)),-.198-.13*sin(9*t),-.209)
   head.applyQuaternion(boat.quaternion).add(boat.position)
   cam.position.lerp(head,out)
   cam.position.y=base.y+(head.y-base.y)*plunge-.83*haul*(1-plunge)+.068*pull
   cam.rotation.x+=-.45*flip+.4*look-.73*pull
   cam.rotation.y+=s*(.74*look-.23*flip)
   cam.rotation.z+=s*(-.57*flip+.159*look-.14*pull)
   cam.fov+=6*flip-3*look
  }else if(brace&&!calm){
   // The rower leans into the landing, with the bow free to pitch beneath.
   head.set(0,-.184,-.254).applyQuaternion(boat.quaternion)
   cam.position.addScaledVector(head,brace)
   cam.rotation.x-=.095*brace
  }
  for(const arm of arms)arm(cam,boat,t,brace,s)
  return t>0||brace>.02
 }
}
