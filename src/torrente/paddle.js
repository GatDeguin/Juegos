import * as T from 'three'
import {object} from './land.js'
import {smooth} from './course.mjs'

// A right-hand power stroke is mirrored for the left side. The axis through
// the fist and the drysuit cuff move together, including on the recovery.
export function paddle(scene,fabric){
 const rig=new T.Group(),pole=new T.Group()
 scene.add(rig);rig.add(pole)
 const rubber=new T.MeshStandardMaterial({color:0x2a3135,roughness:.87,...fabric})
 const carbon=new T.MeshStandardMaterial({color:0x2e373d,roughness:.33,metalness:.35})
 const blade=new T.MeshStandardMaterial({color:0xffad11,roughness:.32,side:T.DoubleSide})
 const grip=new T.MeshStandardMaterial({color:0x566064,roughness:.82,...fabric})
 const orange=new T.MeshStandardMaterial({color:0xf05a16,roughness:.72,...fabric})
 const collar=new T.MeshStandardMaterial({color:0xc4ced3,roughness:.22,metalness:.53})
 const sphere=new T.SphereGeometry(1,20,12)
 function bulge(parent,mat,x,y,z,w,h,d){
  const shape=object(parent,sphere,mat)
  shape.position.set(x,y,z);shape.scale.set(w,h,d)
  return shape
 }
 function tube(x,r,len,mat){
  const m=object(pole,new T.CylinderGeometry(r,r,len,18),mat)
  m.rotation.z=-Math.PI/2;m.position.x=x
 }
 tube(.025,.0175,1.56,carbon)
 for(const x of [-.18,.17]){
  tube(x,.019,.043,collar)
  tube(x+.036,.018,.009,blade)
 }
 for(let j=0;j<16;j++)tube(-.15-j*.016,.0184,.004,rubber)
 // A rounded, scooped paddle face with a narrow spine.
 const path=new T.Shape()
 path.moveTo(.65,-.017);path.bezierCurveTo(.75,-.02,.79,-.09,.93,-.1)
 path.lineTo(1.12,-.1);path.quadraticCurveTo(1.19,-.1,1.19,-.033)
 path.lineTo(1.19,.033);path.quadraticCurveTo(1.19,.1,1.12,.1)
 path.lineTo(.93,.1);path.bezierCurveTo(.79,.09,.75,.02,.65,.017);path.closePath()
 const shell=new T.ExtrudeGeometry(path,{depth:.005,bevelSize:.004,bevelThickness:.003,bevelSegments:3})
 const vertices=shell.attributes.position
 for(let i=0;i<vertices.count;i++)vertices.setZ(i,vertices.getZ(i)+vertices.getY(i)**2*1.42)
 shell.computeVertexNormals()
 object(pole,shell,blade)
 bulge(pole,blade,.844,0,.003,.207,.019,.017)
 bulge(pole,rubber,.001,.011,.044,.073,.042,.041)
 const knuckles=[]
 for(let j=0;j<4;j++){
  const x=(j-1.5)*.034,curve=[.87,1,1.08,.93][j]
  bulge(pole,rubber,x,.02,-.003,.0164,.033*curve,.045*curve)
  for(const y of [.006,.013]){
   const fold=bulge(pole,grip,x,y,.038,.016,.002,.01)
   fold.rotation.y=.24
  }
  const pad=bulge(pole,grip,x,.047*curve,.034,.015,.016,.028)
  knuckles.push(pad)
  pad.rotation.x=-.31+(j-1.5)*.04
  bulge(pole,rubber,x,.034*curve,-.02,.015,.018,.025)
  bulge(pole,rubber,x,-.012,-.028,.0156,.03,.018)
  bulge(pole,grip,x,.047*curve,.013,.013,.009,.012)
 }
 bulge(pole,grip,-.06,-.017,.011,.024,.027,.051).rotation.y=.36
 bulge(pole,rubber,-.04,-.028,-.021,.032,.021,.019).rotation.y=.36
 const wrist=bulge(pole,rubber,.015,-.01,.083,.066,.042,.061)
 wrist.rotation.y=.22
 const sleeve=new T.Group()
 rig.add(sleeve)
 const upper=object(rig,new T.CapsuleGeometry(.083,.215,8,16),orange)
 const shoulder=new T.Vector3(.204,-.237,.046),elbow=new T.Vector3()
 const axis=new T.Vector3(),bend=new T.Vector3(),bone=new T.Vector3()
 const up=new T.Vector3(0,1,0),out=new T.Vector3(0,0,1)
 // Analytic two-link IK. The fist owns the shaft. Project an unreachable
 // stroke back onto the arm's reach, then solve the elbow in the bend plane.
 function solveArm(){
  const a=.356,b=.307,w=sleeve.position
  w.set(.036,-.029,.107).applyQuaternion(pole.quaternion).add(pole.position)
  axis.subVectors(w,shoulder)
  const distance=axis.length(),d=T.MathUtils.clamp(distance,Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  w.addScaledVector(axis,d-distance);pole.position.addScaledVector(axis,d-distance)
  bend.set(1,-.93,.11)
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  upper.position.lerpVectors(elbow,shoulder,.5)
  upper.quaternion.setFromUnitVectors(up,bone.subVectors(shoulder,elbow).normalize())
  sleeve.quaternion.setFromUnitVectors(out,bone.subVectors(elbow,w).normalize())
 }
 for(const [z,w,h,mat] of [[0,.062,.059,grip],[.022,.063,.018,rubber],[.033,.065,.006,orange],[.054,.073,.028,rubber],[.185,.086,.254,orange]]){
  const band=object(sleeve,new T.CylinderGeometry(w,w*.95,h,24),mat)
  band.position.z=z;band.rotation.x=Math.PI/2
 }
 for(let j=0;j<4;j++){
  const fold=object(sleeve,new T.TorusGeometry(.075+.0012*j,.0045,7,28),orange)
  fold.position.z=.079+.018*j
  fold.rotation.y=.07*Math.sin(j*1.76)
 }
 rig.traverse(node=>node.layers.set(1))
 return (f,cam,calm,braced)=>{
  rig.visible=!braced&&f.stroke>0&&!f.air
  if(!rig.visible)return
  const t=1-f.stroke/.63
  const reach=smooth(0,.25,t),pull=smooth(.28,.93,t)
  const lift=Math.sin(Math.PI*t),side=f.side
  rig.position.copy(cam.position);rig.quaternion.copy(cam.quaternion)
  rig.scale.x=side
  const near=.39+.235*reach-.35*pull
  const y=-.68+(calm?.294:.39)*lift+.044*Math.sin(2*Math.PI*t)-.46*smooth(.49,.83,t)
  pole.position.set((.756+.063*pull)*near*Math.min(2,Math.max(.89,cam.aspect))*.69,y,-near)
  pole.rotation.set(-.41+.79*pull,.4+.39*reach-.31*pull,-.148-.37*pull-.048*lift*f.effort,'YXZ')
  // The pads tighten as the blade loads, then relax on recovery.
  const squeeze=lift*reach*(1.-pull)*f.effort
  for(let i=0;i<4;i++){
   const pad=knuckles[i]
   pad.rotation.x=-.23+.045*i-squeeze*.31
   pad.position.z=.035-squeeze*.006
  }
  solveArm()
 }
}
