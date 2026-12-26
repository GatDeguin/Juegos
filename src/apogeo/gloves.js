import * as T from 'three'
import {finishSurface} from './finishes.js'
import {add,box,disk,group,batch,metal,surface,silver,steel,black,rod,orange,gold,lit} from './hardware.js'
import {clamp} from './game.js'

const fabric=surface(256,256,(c,w,h)=>{
 c.fillStyle='#ebe7dc';c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
  c.fillStyle=(x+y)%4?'#60452628':'#fff9';c.fillRect(x,y,1.6,1.8)
 }
 for(let i=0;i<5200;i++){c.fillStyle='#493c2a17';c.fillRect(Math.random()*256,Math.random()*256,2,2)}
})
fabric.wrapS=fabric.wrapT=T.RepeatWrapping
const cloth=finishSurface(metal(0xe2e1df,.035,.79,{map:fabric}),'fabric')
const joint=metal(0xb3aca0,.06,.91,{map:fabric})
const rubber=metal(0x30343b,.01,.86,{map:fabric})
const stripe=metal(0xb32116,.08,.6,{map:fabric})
// A lofted, softly wrinkled elliptical shell. Each section describes the
// axial station, transverse and sagittal radii and optional dorsal offset.
function shell(g,mat,rows,fold=0){
 const points=[],uv=[],index=[]
 const n=32
 for(let i=0;i<rows.length;i++){
  const [y,w,h,z=0]=rows[i]
  for(let k=0;k<=n;k++){
   const a=k/n*2*Math.PI, f=1+fold*(.61*Math.sin(5*a+y*8)+.4*Math.cos(9*a-y*3))
   points.push(w*Math.cos(a)*f,y,z+h*Math.sin(a)*f)
   uv.push(k*1.25,y/9)
   if(i&&k){const p=i*(n+1)+k;index.push(p-n-2,p-1,p,p-n-2,p,p-n-1)}
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeVertexNormals()
 return add(g,geo,mat)
}
function band(g,m,y,r,h,r2=r){rod(g,m,[0,y,0],[0,y+h,0],r,36,r2)}
function finger(parent,i,x,y,l,width){
 const root=group(parent,x,y,-.2),mid=group(root,0,l*.46,-.2),tip=group(mid,0,l*.32,-.11)
 root.rotation.z=[.103,.02,-.064,-.16,.86][i]
 root.scale.setScalar(width)
 const joints=[root,mid,tip]
 joints.forEach((part,k)=>{
  const chunk=group(part),len=[.46,.32,.27][k]*l
  const r=1.35-k*.082
  shell(chunk,joint,[[-.9,.37,.4],[-.66,r*.89,r*.85],[0,r,r],[.68,r*.91,r*.92],[len,r*.83,r*.85]],.035)
  if(k<2){
   shell(chunk,cloth,[[.26,r*.96,r],[.48,r*1.05,r*1.06],[len*.53,r,r*1.07],[len-.58,r*.97,r],[len-.28,r*.9,r*.89]],.041)
   shell(chunk,cloth,[[-.41,r*.87,r*.93],[-.25,r*.98,r*1.03],[0,r*1.01,r*1.075],[.14,r*.96,r*.94],[.31,r*.99,r*1.05]],.063)
   box(chunk,cloth,0,len*.51,r-.07,r*.91,len*.67,.29,.13)
  }else{
   shell(chunk,rubber,[[-.07,r*.97,r],[.2,r*1.06,r*1.08],[len*.56,r,r],[len-.01,r*.8,r*.79],[len+.38,r*.45,r*.55],[len+.53,.015,.015]],.015)
   shell(chunk,cloth,[[.04,r*1.02,r*1.02],[.21,r*1.12,r*1.13],[.46,r*1.05,r*1.04]])
  }
  batch(chunk)
 })
 const pose=(t,grip)=>{
  const straight=i===0&&!grip
  root.rotation.x=-(i===4?.65:.16+i*.082)-t*(straight?.08:.47)
  mid.rotation.x=-(i===4?.25:.32)-t*(straight?.08:.86)
  tip.rotation.x=-.27-t*(straight?.08:.51)
  if(i===4)root.rotation.z=.86-.55*t
 }
 pose.contact=group(tip,0,.27*l+.46,0)
 return pose
}
function torch(wrist){
 const body=group(wrist,-2.56,4.8,-4.65),fixed=group(body)
 body.rotation.set(-.18,0,.18)
 band(fixed,rubber,-4,2.26,14)
 for(let i=0;i<8;i++)band(fixed,steel,2+i*.88,2.34,.25)
 band(fixed,black,9,2.56,1.35)
 band(fixed,silver,10.35,2.44,5.28,2.19)
 band(fixed,orange,11.5,2.45,1.95,2.37)
 for(let i=0;i<10;i++){
  const a=i*.62832
  box(fixed,steel,2.33*Math.sin(a),14.32,2.33*Math.cos(a),.48,1.13,.18,.08).rotation.y=a
 }
 band(fixed,black,15.63,2.24,1.2,2.14)
 band(fixed,silver,16.83,2.09,2.46,1.21)
 for(let i=0;i<4;i++)band(fixed,steel,19.29+i*.51,1.38,.33,1.21)
 band(fixed,gold,19.29,1.06,3.5,.71)
 band(fixed,rubber,22.79,.78,.81)
 band(fixed,silver,23.6,.56,2.79,.24)
 const tether=new T.CatmullRomCurve3([[-.1,-3,0],[-3,-9,1],[-6,-10,4],[-6,-7,6],[-4,-5,6]].map(a=>new T.Vector3(...a)))
 add(fixed,new T.TubeGeometry(tether,28,.28,8),orange)
 batch(fixed)
 const plasma=group(body)
 band(plasma,lit(0x88eeff),26.27,.36,.96,.067)
 band(plasma,lit(0x64bcff),16,2.29,.33)
 return {body,plasma,tip:group(body,0,27.21,0)}
}
function makeHand(camera,sign){
 const arm=group(camera),wrist=group(arm),staticPart=group(wrist)
 arm.scale.set(.0084*sign,.0084,.0084)
 const s=staticPart
 const puff=[]
 for(let i=-26;i<60;i++){
  const y=-45+i*.6,r=8.6-i*.039+.44*Math.sin(i*.98)+.23*Math.sin(i*2.4)
  puff.push([y,r,r*.96,-y*.07])
 }
 const sleeve=shell(wrist,cloth,puff,.057)
 const vertices=sleeve.geometry.attributes.position,bind=vertices.array.slice()
 vertices.setUsage(T.DynamicDrawUsage)
 sleeve.frustumCulled=false
 const shoulder=new T.Vector3(.21*sign,-.24,.035)
 const axis=new T.Vector3(),elbow=new T.Vector3(),pole=new T.Vector3()
 function solveElbow(){
   // Two-bone solve in the helmet frame, with an outward elbow pole.
   axis.subVectors(arm.position,shoulder)
   const d=clamp(axis.length(),.04,.729),upper=.36,fore=.37
   axis.normalize()
   const along=(d*d+upper*upper-fore*fore)/(2*d)
   pole.set(sign*.76,-1,0)
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
   wrist.worldToLocal(camera.localToWorld(elbow))
   // Blend the sleeve towards the elbow, leaving the rigid cuff intact.
   for(let i=0;i<bind.length;i+=3){
    const y=bind[i+1],w=clamp((-y-16)/28)
    const f=w*w*(3-2*w)
    vertices.setXYZ(i/3,bind[i]+elbow.x*f,y+(elbow.y+44)*f,bind[i+2]+(elbow.z-3)*f)
   }
   vertices.needsUpdate=true
   sleeve.geometry.computeVertexNormals()
 }
 band(s,stripe,-16,8.05,2.8,7.55)
 band(s,joint,-13.22,7.39,3.29,7.08)
 for(const i of [-12.7,-11.8,-10.9])band(s,cloth,i,7.16,.65,7.32)
 band(s,silver,-10,7.18,1.18,6.86)
 band(s,black,-8.82,6.85,2.3,6.3)
 for(let k=0;k<3;k++)band(s,steel,-8.62+.57*k,6.89,.24)
 band(s,silver,-7.3,6.71,.86,6.54)
 band(s,stripe,-6.46,6.49,.56)
 band(s,cloth,-5.9,6.4,1.6,5.83)
 shell(s,cloth,[[-4.4,5.95,5.6],[-4,5.82,5.28],[-3.3,5.98,5],[-2.7,5.71,4.74],[-1,5.27,4.2],[0,5.36,3.9],[1.3,5.85,3.75],[3.5,6,3.49],[5.6,6.12,3.24],[7.8,5.87,2.7],[9,5.31,2.4],[9.9,4.75,1.75],[10.3,.2,.21]],.04)
 for(const sign of [-1,1]){
  for(let k=0;k<15;k++){
   const y=-1.85+k*.65,w=sign*(4.8+.32*Math.sin(k*.16))
   box(s,cloth,w,y,2.17-y*.087,.22,.54,.26,.075).rotation.y=sign*.3
  }
 }
 box(s,joint,0,3.12,3.19,8.18,6.88,.59,.3).rotation.x=-.127
 box(s,cloth,0,3.16,3.42,7.91,6.5,.64,.3).rotation.x=-.127
 for(let k=-1;k<=1;k++)box(s,cloth,k*1.89,3.3,3.82,.37,5.6,.16,.076).rotation.x=-.127
 box(s,steel,0,-3.7,5.26,6.4,2.28,1.01,.32)
 box(s,black,0,-3.7,5.83,5.63,1.66,.46,.16)
 const gauge=box(wrist,lit(0x5ec4cb),0,-3.7,6.1,3.43,.69,.21,.09)
 for(let i=-3;i<=3;i++)box(s,black,i*.43,-3.7,6.25,.064,.74,.12)
 for(let j of [-1,1])disk(s,silver,j*2.24,-3.7,6.15,.31,.18,8)
 const print=surface(256,100,c=>{
  c.fillStyle='#dedacf';c.fillRect(0,0,256,100)
  c.fillStyle='#303039';c.font='bold 52px Consolas';c.fillText(sign>0?'EVA R':'EVA L',12,56)
  for(let i=0;i<36;i++)c.fillRect(14+i*6,66,(i*7)%5+1,21)
 })
 if(sign<0){print.repeat.x=-1;print.offset.x=1}
 add(s,new T.PlaneGeometry(4,1.58),metal(0xffffff,.04,.79,{map:print}),0,3.76,4.04).rotation.x=-.12
 batch(s)
 const bend=[finger(wrist,0,-4.16,8.42,8.9,1.12),finger(wrist,1,-1.37,9,9.5,1.08),finger(wrist,2,1.38,8.81,9.18,1.03),finger(wrist,3,4,8,8.11,.98),finger(wrist,4,-4.5,2.34,8.1,1.33)]
 const tip=new T.Vector3(),tool=torch(wrist)
 arm.traverse(o=>{o.castShadow=false;o.receiveShadow=false})
 return (time,t,gaze,aspect,half,{side,band,calm,aim,weld,grip,on,air})=>{
   const active=side===sign
   arm.visible=aspect>.82||active&&t>.04
   if(!arm.visible)return
   const a=Math.min(aspect,1.95),drift=calm?0:Math.sin(time*(active?1.37:.83)+sign)
   const x=sign*Math.min(.325,a*(active?.176:.19))
   const reach=active?(on?1:t):0
   stripe.color.set(band)
   gauge.scale.x=Math.max(.01,air);gauge.position.x=1.715*(air-1)*sign
   gauge.material.color.set(air<.25?0xff3812:0x63ced4).multiplyScalar(1.55)
   tool.body.visible=active&&weld
   tool.plasma.visible=on
   const armed=tool.body.visible,wrap=grip&&active
   arm.position.set(x+(active?gaze.x*.012:0),-.252+drift*.005+(active?gaze.y*.012:-.016)-Number(armed)*.059,-.47-.051*reach)
   const tilt=armed?.23:active?.42:.68
   arm.rotation.set(-.37+.035*drift-.09*reach,sign*(active?.07:-.21),sign*(tilt+.05*drift+.12*reach)-aim.x*.27*reach,'ZXY')
   wrist.rotation.y=sign*(active?.1:.48)
   wrist.rotation.z=active?(gaze.roll||0)*.36:0
   bend.forEach((fn,i)=>fn(armed?.98:active?.12+reach*.85:.42+.12*drift+i*.06,wrap))
   // Anchor the working tip after articulating the wrist in the helmet frame.
   if(reach>.001){
    const contact=armed?tool.tip:bend[0].contact
    contact.getWorldPosition(tip)
    camera.worldToLocal(tip)
    const d=-tip.z*half
    arm.position.x+=reach*(d*(aim.x*aspect+(armed?0:sign*.013))-tip.x)
    arm.position.y+=reach*(d*(clamp(aim.y,-.84,.81)-(armed?0:.018))-tip.y)
   }
   solveElbow()
 }
}
export function suit(camera){
 const hands=[makeHand(camera,-1),makeHand(camera,1)]
 return (...args)=>hands.forEach(fn=>fn(...args))
}
