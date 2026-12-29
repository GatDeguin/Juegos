import * as T from 'three'
import {finishSurface} from './finishes.js'
import {add,box,disk,group,batch,metal,surface,silver,steel,black,rod,orange,gold,lit} from './hardware.js'
import {clamp,mix} from './game.js'

const fabric=surface(256,256,(c,w,h)=>{
 c.fillStyle='#ebe7dc';c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
  c.fillStyle=(x+y)%4?'#60452628':'#fff9';c.fillRect(x,y,1.6,1.8)
 }
 for(let i=0;i<5200;i++){c.fillStyle='#493c2a17';c.fillRect(Math.random()*256,Math.random()*256,2,2)}
})
fabric.wrapS=fabric.wrapT=T.RepeatWrapping
const cloth=finishSurface(metal(0xe2e1df,.035,.79,{map:fabric}),'fabric')
const joint=metal(0x99948b,.06,.91,{map:fabric})
const reinforcement=finishSurface(metal(0x777b79,.085,.77,{map:fabric}),'fabric')
const rubber=metal(0x424650,.01,.86,{map:fabric})
const leather=finishSurface(metal(0x979995,.013,.92,{map:fabric}),'fabric')
const stripe=metal(0xb32116,.08,.6,{map:fabric})
function welt(g,m,points,r=.085){
 const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
 return add(g,new T.TubeGeometry(path,16,r,6),m)
}
function pad(parent,m,x,y,z,w,h,d,angle=0){
 const o=add(parent,new T.SphereGeometry(1,12,9),m,x,y,z)
 o.scale.set(w,h,d);o.rotation.z=angle
 return o
}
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
// El parche acolchado se curva alrededor del metacarpo. Los vivos, las
// pinzas y el impreso comparten superficie y no cruzan la lona al rotar.
function dorsal(parent,sign){
 const width=384,height=288
 const print=surface(width,height,c=>{
  c.fillStyle='#d7d2c1';c.fillRect(0,0,width,height)
  for(let i=0;i<width;i+=3){
   c.fillStyle=i%2?'#7567512e':'#fffae942'
   c.fillRect(i,0,1,height);c.fillRect(0,i,width,1)
  }
  c.strokeStyle='#776f5e';c.lineWidth=3
  for(const x of [29,66,318,355]){
   c.beginPath();c.moveTo(x,14);c.lineTo(x,height-14);c.stroke()
  }
  c.fillStyle='#323e47';c.fillRect(88,55,208,166)
  c.fillStyle='#e8e5d4';c.fillRect(93,60,198,156)
  c.fillStyle='#9b2e25';c.fillRect(93,60,198,30)
  c.fillStyle='#fff3d7';c.font='bold 20px Consolas';c.fillText('APOGEO   /   EMU',104,83)
  c.fillStyle='#20242a';c.font='bold 54px Consolas';c.fillText(sign>0?'EVA R':'EVA L',107,145)
  for(let k=0;k<36;k++)c.fillRect(104+k*4.8,159,1+(k*7)%4,30)
  c.font='14px Consolas';c.fillText('THERMAL  ·  04-076',113,207)
  c.setLineDash([5,5]);c.lineWidth=2;c.strokeStyle='#655d50';c.strokeRect(10,9,364,270)
  c.strokeStyle='#fffde7';c.strokeRect(14,13,356,262)
 })
 if(sign<0){print.repeat.x=-1;print.offset.x=1}
 const panel=new T.PlaneGeometry(1,1,32,24),pos=panel.attributes.position
 const edge=(u,v)=>[u*(4.13-.27*v),3.16+3.39*v,4.25-.54*v-1.02*u*u-.14*v*v]
 for(let i=0;i<pos.count;i++){
  const u=pos.getX(i)*2,v=pos.getY(i)*2
  const q=edge(u,v)
  q[2]+=.068*Math.sin(19*u+v*.42)*Math.min(1,Math.abs(u)*2)
  pos.setXYZ(i,...q)
 }
 panel.computeVertexNormals()
 add(parent,panel,finishSurface(metal(0xffffff,.01,.88,{map:print}),'fabric'))
 // El acolchado se cierra por los cuatro lados hasta entrar en el
 // volumen del guante. Evita una rendija en la vista lateral con la
 // muñeca rotada durante el uso de la herramienta.
 const border=[]
 for(let i=0;i<32;i++)border.push(i)
 for(let j=0;j<24;j++)border.push(j*33+32)
 for(let i=32;i>0;i--)border.push(24*33+i)
 for(let j=24;j>0;j--)border.push(j*33)
 const wall=[],uv=[],index=[]
 for(let k=0;k<=border.length;k++){
  const i=border[k%border.length],x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  wall.push(x,y,z,x*.963,y*.966,1.43)
  uv.push(k*.057,0,k*.057,.27)
  if(k){const p=k*2;index.push(p-2,p,p-1,p,p+1,p-1)}
 }
 const borderGeo=new T.BufferGeometry()
 borderGeo.setAttribute('position',new T.Float32BufferAttribute(wall,3))
 borderGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 borderGeo.setIndex(index);borderGeo.computeVertexNormals()
 add(parent,borderGeo,joint)
 for(const side of [-1,1]){
  welt(parent,joint,Array.from({length:9},(_,i)=>edge(side,i/4-1)),.146)
  welt(parent,joint,Array.from({length:9},(_,i)=>edge(i/4-1,side)),.146)
 }
}
function finger(parent,i,x,y,l,width){
 const root=group(parent,x,y,-.2),mid=group(root,0,l*.46,-.16),tip=group(mid,0,l*.32,-.07)
 root.rotation.z=[.114,.038,-.055,-.098,.89][i]
 root.scale.setScalar(width)
 const joints=[root,mid,tip]
 joints.forEach((part,k)=>{
  const chunk=group(part),len=[.46,.32,.27][k]*l
  const r=1.35-k*.082
  // Soft gussets overlap the hinge through its full range of motion.
  // The gripping face compresses, the outer woven bellows spread.
  if(k){
   pad(chunk,cloth,0,-.046,.084,r*.99,r*.96,r*1.05)
   pad(chunk,leather,0,.04,-.85*r,r*.81,.94,.33)
   for(const side of [-1,1]){
    welt(chunk,joint,[[side*r*.79,-.59,.36],[side*r*.89,-.11,.51],[side*r*.76,.46,.63]],.091)
   }
  }else{
   pad(chunk,cloth,0,-.72,.031,1.49,2.06,1.56,i===4?.21:0)
   pad(chunk,leather,0,-.68,-1.16,1.29,1.61,.53)
  }
  shell(chunk,joint,[[-.9,.37,.4],[-.66,r*.89,r*.85],[0,r,r],[.68,r*.91,r*.92],[len,r*.83,r*.85]],.035)
  if(k<2){
   shell(chunk,cloth,[[.26,r*.96,r],[.48,r*1.05,r*1.06],[len*.53,r,r*1.07],[len-.58,r*.97,r],[len-.28,r*.9,r*.89]],.041)
   shell(chunk,cloth,[[-.41,r*.87,r*.93],[-.25,r*.98,r*1.03],[0,r*1.01,r*1.075],[.14,r*.96,r*.94],[.31,r*.99,r*1.05]],.063)
   pad(chunk,cloth,0,len*.54,r-.085,r*.83,len*.39,.24)
   // Pliegue de flexión por falange, unido al mismo hueso sin mallas
   // adicionales después de agrupar el material de las costuras.
   for(const y of [.18,len-.24]){
    welt(chunk,joint,[[-.92*r,y,.54*r],[-.63*r,y+.06,.92*r],[.07*r,y+.14,1.09*r],[.67*r,y+.02,.86*r],[.92*r,y,.55*r]],.078)
   }
   pad(chunk,leather,0,len*.41,-r+.12,r*.896,len*.54,.29)
   for(let j=0;j<3;j++){
    const y=len*(.26+j*.204)
    rod(chunk,joint,[-r*.62,y,-r],[r*.62,y+.09,-r],.064,6)
   }
   for(const s of [-1,1])welt(chunk,joint,[[s*r*.75,.11,r*.66],[s*r*.8,len*.4,r*.62],[s*r*.74,len*.86,r*.64]],.058)
  }else{
   shell(chunk,reinforcement,[[-.07,r*.97,r],[.2,r*1.06,r*1.08],[len*.56,r,r],[len-.01,r*.8,r*.79],[len+.38,r*.45,r*.55],[len+.53,.015,.015]],.03)
   pad(chunk,leather,0,len*.57,-r*.63,r*.88,len*.623,r*.457)
   pad(chunk,rubber,0,len*.667,-r*.707,r*.745,len*.461,r*.439)
   for(let j=0;j<3;j++){
    const y=len*.469+j*.358
    welt(chunk,reinforcement,[[-.56,y-.056,-r*1.014],[-.15,y,-r*1.11],[.48,y+.034,-r*1.034]],.042)
   }
   shell(chunk,cloth,[[.04,r*1.02,r*1.02],[.21,r*1.12,r*1.13],[.46,r*1.05,r*1.04]])
  }
  batch(chunk)
 })
 const pose=(t,grip)=>{
  const straight=i===0&&!grip
  root.rotation.x=-(i===4?.72:.168+i*.096)-t*(straight?.08:.51)
  mid.rotation.x=-(i===4?.25:.32)-t*(straight?.08:.86)
  tip.rotation.x=-.27-t*(straight?.08:.51)
  if(i===4){root.rotation.z=.832-.48*t;root.rotation.y=-.58-.42*t}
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
export function makeHand(camera,sign,exterior=false){
 const arm=group(camera),wrist=group(arm),staticPart=group(wrist)
 arm.scale.set(.0084*sign,.0084,.0084)
 const s=staticPart
 const puff=[]
 for(let i=-26;i<51;i++){
  const y=-45+i*.6,r=8.6-i*.039+.44*Math.sin(i*.98)+.23*Math.sin(i*2.4)
  puff.push([y,r,r*.96,-y*.07])
 }
 const sleeve=shell(wrist,cloth,puff,.057)
 const vertices=sleeve.geometry.attributes.position,bind=vertices.array.slice()
 vertices.setUsage(T.DynamicDrawUsage)
 sleeve.frustumCulled=false
 const shoulder=new T.Vector3(.21*sign,exterior?-.305:-.24,.035)
 const sleeveBend=new T.Vector3()
 const axis=new T.Vector3(),elbow=new T.Vector3(),pole=new T.Vector3()
 const cuffDir=new T.Vector3(0,-1,0),cross=new T.Quaternion(),section=new T.Vector3()
 const origin=new T.Vector3(0,-14.5,.12),direction=new T.Vector3(),center=new T.Vector3()
 function solveElbow(){
   // Two-bone solve in the helmet frame, with an outward elbow pole.
   axis.subVectors(arm.position,shoulder)
   const d=clamp(axis.length(),.04,.729),upper=.36,fore=.37
   axis.normalize()
   const along=(d*d+upper*upper-fore*fore)/(2*d)
   pole.set(sign*.76,-1,0)
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
   sleeveBend.copy(elbow)
   wrist.worldToLocal(camera.localToWorld(elbow))
   // Transport each ring along the bent forearm. Rotating the section
   // with its tangent keeps the sleeve round in foreshortened poses.
   for(let i=0;i<bind.length;i+=3*33){
    const y=bind[i+1],t=(-y-14.5)/29.5
    const k=Math.min(1,t),w=1-k
    direction.subVectors(elbow,origin)
    center.copy(origin).addScaledVector(direction,k*k).addScaledVector(cuffDir,23*w*k)
    direction.multiplyScalar(k).addScaledVector(cuffDir,11.5*(1.-2.*k)).normalize()
    if(t>1)center.addScaledVector(direction,(t-1)*29.5)
    cross.setFromUnitVectors(cuffDir,direction)
    for(let j=i;j<i+3*33;j+=3){
     section.set(bind[j],0,bind[j+2]+y*.07).multiplyScalar(.87+.13*clamp(t*5)).applyQuaternion(cross).add(center)
     vertices.setXYZ(j/3,section.x,section.y,section.z)
    }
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
 // Overlapping thumb gusset, palm protector and raised seams.
 pad(s,cloth,-3.58,2.15,-1.94,2.54,3.57,2.19,.58)
 pad(s,joint,.32,4.28,-2.24,5.46,5.07,1.46,-.04)
 pad(s,leather,-3.37,2.46,-3.47,2.34,3.29,.93,.69)
 pad(s,leather,3.36,3.58,-2.67,1.75,3.7,.84,-.24)
 welt(s,joint,[[-4.95,4.7,-2.89],[-2.16,5.9,-3.77],[1.82,6.42,-3.42],[4.36,6.41,-3.26]],.113)
 for(let i=0;i<4;i++){
  const y=3.3+i*1.12
  welt(s,joint,[[-3.46,y+.31,-3.44],[-1.71+i*.215,y,-3.68],[1.24,y-.17+Math.sin(i)*.17,-3.62],[4.29,y+.33,-3.08]],.076)
 }
 for(const u of [-1,1]){
  welt(s,joint,[[u*5.45,-3.5,1.65],[u*5.71,.66,1.39],[u*5.74,5.2,1.04],[u*5.27,8.57,.76]],.13)
  welt(s,cloth,[[u*4.95,-3.5,2.88],[u*4.82,-.25,2.32],[u*4.95,5.2,1.94],[u*4.61,8.57,1.27]],.1)
 }
 for(const sign of [-1,1]){
  for(let k=0;k<15;k++){
   const y=-1.85+k*.65,w=sign*(4.8+.32*Math.sin(k*.16))
   box(s,cloth,w,y,2.17-y*.087,.22,.54,.26,.075).rotation.y=sign*.3
  }
 }
 dorsal(s,sign)
 box(s,steel,0,-3.7,5.26,6.4,2.28,1.01,.32)
 box(s,black,0,-3.7,5.83,5.63,1.66,.46,.16)
 const gauge=box(wrist,lit(0x5ec4cb),0,-3.7,6.1,3.43,.69,.21,.09)
 for(let i=-3;i<=3;i++)box(s,black,i*.43,-3.7,6.25,.064,.74,.12)
 for(let j of [-1,1])disk(s,silver,j*2.24,-3.7,6.15,.31,.18,8)
 batch(s)
 const bend=[finger(wrist,0,-4.16,8.42,8.9,1.12),finger(wrist,1,-1.37,9,9.5,1.08),finger(wrist,2,1.38,8.81,9.18,1.03),finger(wrist,3,4,8,8.11,.98),finger(wrist,4,-4.5,2.34,8.1,1.33)]
 const tip=new T.Vector3(),tool=torch(wrist)
 arm.userData.joints={shoulder,elbow:sleeveBend,wrist,index:bend[0].contact,middle:bend[1].contact,pinky:bend[3].contact,thumb:bend[4].contact,tool}
 arm.traverse(o=>{o.castShadow=exterior;o.receiveShadow=exterior})
 if(exterior){
  tool.body.visible=false;sleeve.visible=false
  arm.position.set(sign>0?.543:-.409,sign>0?-.251:-.691,sign>0?-.39:-.358)
  arm.rotation.set(sign>0?-.96:-1.77,.18*sign,sign>0?-.76:.4,'ZXY')
  wrist.rotation.y=sign>0?.695:-.31
  bend.forEach((fn,i)=>fn(sign>0?[.084,.278,.41,.58,.37][i]:.51+i*.095,false))
  solveElbow()
  const cuff=wrist.localToWorld(new T.Vector3(0,-15,0))
  return {arm,shoulder,elbow:sleeveBend,cuff}
 }
 return (time,t,gaze,aspect,half,{side,band,calm,aim,weld,grip,on,air,gripPoint,brace})=>{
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
   const support=active?0:brace
   const armed=tool.body.visible,wrap=grip&&active
   const scale=.0084*(1-support*.145)
   arm.scale.set(sign*scale,scale,scale)
   arm.position.set(x+(active?gaze.x*.012:0),-.252+drift*.005+(active?gaze.y*.012:-.016)-Number(armed)*.059,-.47-.051*reach)
   const tilt=armed?.23:active?.42:.68
   arm.rotation.set(-.37+.035*drift-.09*reach,sign*(active?.07:-.21),sign*(tilt+.05*drift+.12*reach)-aim.x*.27*reach,'ZXY')
   wrist.rotation.y=sign*(active?.1:.48)
   wrist.rotation.z=active?(gaze.roll||0)*.36:0
   const rest=active?[.065,.163,.241,.388,.273]:[.312,.46,.607,.731,.493]
   if(support>0){
    arm.position.z=mix(arm.position.z,-.658,support)
    arm.rotation.x=mix(arm.rotation.x,-.52,support)
    arm.rotation.y=mix(arm.rotation.y,-.13*sign,support)
    arm.rotation.z=mix(arm.rotation.z,-sign*.67,support)
    wrist.rotation.y=mix(wrist.rotation.y,sign*.17,support)
   }
   bend.forEach((fn,i)=>{
    const pose=armed?.98:active?mix(rest[i],.97,reach):mix(rest[i]+.101*drift,[.87,.99,.92,.81,.75][i],support)
    fn(pose,wrap||support>.01)
   })
   if(support>0){
    // Lock the centre of the curled palm to the projected handrail.
    tip.set(0,8.62,-3.66)
    wrist.localToWorld(tip);camera.worldToLocal(tip)
    const d=-tip.z*half
    arm.position.x+=support*(d*gripPoint.x*aspect-tip.x)
    arm.position.y+=support*(d*gripPoint.y-tip.y)
   }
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
