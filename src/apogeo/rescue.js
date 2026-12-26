import * as T from 'three'
import {group,v,add,surface,box,ring,rod,disk,metal,lit,orange,dark,steel,black,ivory,silver,batch} from './hardware.js'
import {smooth,clamp,mix} from './game.js'
import {Waterline} from './ocean.js'
import {cockpit} from './homeward.js'
const pi=Math.PI
const range=(x,a,b)=>smooth(clamp((x-a)/(b-a)))
const fabric=metal(0xf34c0a,.015,.81,{side:T.DoubleSide})
const silk=metal(0xfff5db,.02,.71,{side:T.DoubleSide})
const foam=new T.MeshBasicMaterial({color:0xfff8e1,transparent:true,opacity:.72,depthWrite:false})
function parachutes(scene){
 const root=group(scene),rigs=[]
 const cables=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,1,5),ivory,72)
 cables.frustumCulled=false;root.add(cables)
 for(let j=0;j<3;j++){
  const az=j*2*pi/3+.3,turn=group(root)
  turn.rotation.y=az
  const anchor=group(turn,0,2.81,.536)
  const swing=group(anchor)
  const pivot=group(swing,0,11.09+(j===2?2.51:0),4.752)
  const crown=group(pivot)
  const tips=[]
  for(let i=0;i<24;i++){
   const a=pi*i/12
   const geo=new T.SphereGeometry(4.43,7,12,a,pi/12,.115,1.4)
   const p=geo.attributes.position
   for(let k=0;k<p.count;k++){
    const f=.91+.09*Math.sin(pi*(k%8)/7)
    p.setXYZ(k,p.getX(k)*f,p.getY(k)*.75,p.getZ(k)*f)
   }
   geo.computeVertexNormals()
   add(crown,geo,i%6<3?fabric:silk)
   tips.push(v().fromBufferAttribute(p,96))
  }
  ring(crown,ivory,0,3.28,0,.48,.044).rotation.x=pi/2
  batch(crown)
  rigs.push({anchor,swing,pivot,crown,tips,az})
 }
 const line=new T.Object3D(),up=v(0,1,0),start=v(),end=v(),axis=v()
 return (body,q)=>{
  const d=q?.descent,age=q?.segment==='splash'?q.age:0
  root.visible=!!d&&!q.inside&&age<2.62
  if(!root.visible)return
  root.position.copy(body.position)
  root.rotation.y=body.rotation.y
  root.updateMatrixWorld(true)
  const local=new T.Matrix4().copy(root.matrixWorld).invert()
  const collapsed=range(age,.11,2.58)
  let index=0
  for(const [j,{anchor,swing,pivot,crown,tips,az}] of rigs.entries()){
   const fill=d.fills[j],opening=range(fill,.16,.9)
   swing.rotation.z=d.swing*Math.cos(az)
   swing.rotation.x=.12*(opening-1)+d.swing*Math.sin(az)+.033*d.wind+age*.36
   pivot.position.y=11.09+(j===2?2.51:0)-Math.min(age*age*4.905,13.41)
   pivot.position.z=4.752*(.55+.45*opening)+age*2.41
   crown.rotation.set(.34+.026*Math.sin(4*(d.age+age)+az)+collapsed*.61,.03*d.wind,.035*Math.cos(az+(d.age+age)*2))
   crown.scale.set(fill*(1-.44*collapsed),(.46+.54*opening)*(1-.86*collapsed),fill*(1-.46*collapsed))
   anchor.updateWorldMatrix(true,true)
   start.setFromMatrixPosition(anchor.matrixWorld).applyMatrix4(local)
   for(const p of tips){
    end.copy(p).applyMatrix4(crown.matrixWorld).applyMatrix4(local)
    axis.subVectors(end,start)
    line.position.lerpVectors(start,end,.5)
    line.scale.y=axis.length()
    line.quaternion.setFromUnitVectors(up,axis.normalize())
    line.updateMatrix()
    cables.setMatrixAt(index++,line.matrix)
   }
  }
  cables.instanceMatrix.needsUpdate=true
 }
}
function skiff(scene){
 const root=group(scene),boat=group(root)
 const suit=metal(0xf4a317,.07,.58)
 const tint=metal(0x142b3d,.49,.14)
 const beacon=lit(0x36c6ff)
 const prow=group(boat,0,.51,1.88)
 const arc=(g,m,r,d,y)=>add(g,new T.TorusGeometry(r,d,14,44,pi),m,0,y,0).rotation.x=pi/2
 box(boat,dark,0,.225,-.38,2.18,.75,5.06,.32)
 box(boat,ivory,0,.592,-.25,2.04,.21,4.74,.065)
 arc(prow,fabric,1.03,.323,0)
 arc(prow,black,1.33,.043,-.035)
 arc(prow,silver,1.06,.028,.551)
 for(const s of [-1,1]){
  const x=s*1.03
  rod(boat,fabric,[x,.51,-2.95],[x,.51,1.88],.323,28)
  rod(boat,black,[x*1.302,.49,-2.95],[x*1.302,.49,1.88],.041)
  for(let i=0;i<6;i++)ring(boat,dark,x,.51,1.86-i*.933,.321,.029)
  for(let i=0;i<4;i++)rod(boat,silver,[x,.74,-1.63+i*1.17],[x,1.06,-1.63+i*1.17],.028)
  rod(boat,silver,[x,1.06,-1.64],[x,1.06,1.88],.03)
  box(boat,black,s*.548,.55,-2.789,.614,1.09,.745,.106)
  box(boat,orange,s*.548,1.003,-2.789,.625,.214,.766,.051)
 }
 box(boat,ivory,0,1.016,-.488,1.65,.805,2.15,.109)
 box(boat,tint,0,1.732,-.621,1.52,.797,1.799,.112)
 for(const x of [-.69,0,.69])rod(boat,ivory,[x,1.295,.299],[x,2.12,.28],.039)
 box(boat,fabric,0,2.13,-.62,1.886,.183,2.05,.076)
 rod(boat,steel,[0,2.12,-.68],[0,3.03,-.68],.037)
 rod(boat,ivory,[-.661,2.66,-.68],[.661,2.66,-.68],.044)
 rod(boat,beacon,[0,2.97,-.68],[0,3.146,-.68],.09)
 for(const s of [-1,1])rod(boat,dark,[s*.67,2.122,-1.22],[s*.79,3.61,-1.5],.012)
 const person=group(boat,-.39,.683,1.12)
 for(const s of [-1,1]){
  const elbow=[s*.346,1.04,.176],hand=[s*.454,s>0?1.286:.949,.441]
  rod(person,dark,[s*.167,0,s*.161],[s*.115,.835,0],.104,16,.127)
  rod(person,suit,[s*.193,1.31,0],elbow,.119,20,.088)
  add(person,new T.SphereGeometry(.113),suit,s*.2,1.288,0)
  add(person,new T.SphereGeometry(.092),suit,...elbow)
  const fore=(f)=>elbow.map((x,i)=>mix(x,hand[i],f))
  rod(person,suit,elbow,hand,.092,20,.066)
  for(const [a,b,m] of [[.44,.54,ivory],[.76,.96,dark]])rod(person,m,fore(a),fore(b),.089,16,.081)
  add(person,new T.SphereGeometry(.083),black,...hand).scale.set(.76,1.2,.8)
  for(let i=0;i<4;i++){
   const y=hand[1]+.046-i*.027
   rod(person,dark,[hand[0],y,hand[2]+.02],[hand[0]-.092*s,y,hand[2]+.082],.019)
  }
 }
 rod(person,dark,[0,.673,0],[0,1.381,0],.188,28,.253).scale.z=.684
 for(const s of [-1,1]){
  const pad=group(person,.119*s,1.16,.05)
  pad.rotation.z=-s*.134
  box(pad,fabric,0,0,0,.208,.535,.377,.092)
  box(pad,ivory,0,.132,.19,.103,.117,.014,.006)
  box(pad,black,0,-.096,.18,.184,.043,.026)
  box(pad,dark,0,-.128,.193,.079,.084,.032)
  for(let i=0;i<3;i++)box(pad,steel,0,-.111-.015*i,.211,.06,.008,.012)
 }
 for(const y of [.883,.922])box(person,black,0,y,0,.443,.036,.374,.018)
 box(person,steel,0,.905,.192,.091,.056,.022)
 rod(person,dark,[0,1.32,0],[0,1.56,0],.112)
 const helmet=group(person,0,1.566,.044)
 helmet.rotation.set(.1,.23,-.063)
 add(helmet,new T.SphereGeometry(.15,24,18),dark).scale.set(.89,1.15,1.046)
 add(helmet,new T.SphereGeometry(.165,24,18,0,pi*2,0,1.74),suit,0,.019,0).scale.set(.98,.968,1.16)
 box(helmet,black,0,.009,.152,.266,.099,.108,.046)
 box(helmet,tint,0,.008,.164,.25,.083,.117,.04)
 box(helmet,ivory,0,.089,.153,.078,.034,.019)
 for(const s of [-1,1])rod(helmet,black,[s*.125,-.018,0],[s*.17,-.018,0],.066)
 const buoy=group(boat,0,1.014,3.221)
 ring(buoy,fabric,0,0,0,.329,.094)
 for(let i=0;i<4;i++){
  const k=group(buoy);k.rotation.z=pi*.5*i+.76
  add(k,new T.TorusGeometry(.329,.096,14,8,.316),silk)
 }
 const grip=new T.CatmullRomCurve3(Array.from({length:49},(_,i)=>{
  const a=i*pi/24,r=.434+.058*Math.sin(2*a)**2
  return v(r*Math.cos(a),r*Math.sin(a),.023)
 }))
 add(buoy,new T.TubeGeometry(grip,72,.011,8,true),ivory)
 for(const side of [-1,1])rod(boat,dark,[side*.19,1.31,3.211],[side*.19,1.04,2.9],.022)
 for(let j=0;j<12;j++){
  const a=pi*(.217+j*.047)
  add(prow,new T.TorusGeometry(1.031,.327,14,8,.017),j%3?dark:ivory).rotation.set(pi*.5,0,a)
 }
 batch(boat)
 const wake=group(root)
 for(let i=0;i<110;i++){
  const side=i%2?1:-1,l=(i/110)*9
  add(wake,new T.SphereGeometry(.108+.113*Math.sin(i*3)**2,6,5),foam,side*(1.2+l*.24+.26*Math.sin(i*8)),.025,1.17-l).scale.set(1.81,.68,2.62)
 }
 batch(wake)
 const support=new Waterline(.96,2.29,23,6.95)
 return {root,update(t,u,dt){
  const x=-4.45-26*(1-u),z=-2.31-128*(1-u),yaw=.19*(1-u)
  support.step(t,dt,x,z,yaw)
  root.position.set(x,support.y,z)
  root.rotation.set(support.pitch+.074*(1-u),yaw,support.roll,'YXZ')
  beacon.color.setRGB(.021,.19,Math.sin(t*12)>0?12:.41)
  wake.visible=u<.9999;wake.scale.z=.4+1.6*(1-u)**.25
  return root.localToWorld(v(0,1.014,3.221))
 }}
}
function spray(scene){
 const n=5300,pos=new T.BufferAttribute(new Float32Array(3*n),3)
 const geo=new T.BufferGeometry();geo.setAttribute('position',pos)
 const droplets=surface(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff');g.addColorStop(.18,'#ffffffcf');g.addColorStop(.53,'#ffffff45');g.addColorStop(1,'#fff0')
  c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const mist=new T.PointsMaterial({map:droplets,color:0xfff8ed,size:.155,transparent:true,depthWrite:false})
 const drops=new T.Points(geo,mist);drops.frustumCulled=false;scene.add(drops)
 return age=>{
  drops.visible=age>=0&&age<1.59
  if(!drops.visible)return
  for(let i=0;i<n;i++){
   const a=i*2.39996,b=Math.max(0,age-.26*Math.sin(392*i)**2)
   const r=2.07+b*(2.48+1.79*Math.sin(217*i))
   pos.setXYZ(i,r*Math.cos(a),b*(4.54+2.9*Math.cos(641*i)-4.91*b),r*Math.sin(a))
  }
  pos.needsUpdate=true
  mist.opacity=.85*(1-range(age,.6,1.56))
 }
}
export function rescue(scene,body){
 const chute=parachutes(scene),boat=skiff(scene),raft=group(scene),cabin=cockpit(scene,true),splash=spray(scene)
 const base=v(-4.45,1.14,3),support=new Waterline(1.1,1.1,38,7.2)
 for(const y of [.14,.418])ring(raft,fabric,0,y,0,1.128,.181).rotation.x=pi/2
 // The raft floor is a horizontal cylinder beneath the seated camera.
 rod(raft,dark,[0,.045,0],[0,.201,0],1.012,48)
 for(let j=0;j<10;j++){
  const g=group(raft);g.rotation.y=j*pi/5
  box(g,black,0,.298,1.13,.106,.632,.368,.028)
  box(g,ivory,0,.616,1.13,.109,.02,.16)
 }
 batch(raft)
 const path=new T.CatmullRomCurve3([v(-.77,1.31,-1.44).add(v(0,0,-1.49).applyAxisAngle(v(0,1,0),.48)),v(-3.65,1.62,-2.28),v(-4.56,1.72,.25),base])
 return function pose(camera,q,t,look,calm,dt){
  const k=q?.segment,f=q?.progress||0
  const falling=k==='canopy',impact=k==='splash',exit=k==='out',aboard=k==='aboard'
  const close=k==='escape'||exit&&f<.62||!!q?.inside
  support.step(t,dt,base.x,base.z)
  const bob=calm?0:support.y*.91
  const horizon=calm?0:support.roll*.52
  body.visible=!close
  cabin.root.visible=close
  raft.visible=exit||k==='wait'||k==='retrieve'||aboard
  boat.root.visible=raft.visible
  chute(body,q)
  splash(impact?q.age:-1)
  if(!q)return
  if(close){
   const tilt=calm?0:body.rotation.z
   const altitude=body.position.y
   cabin.root.position.set(body.position.x-.77,1.31+altitude,-1.44)
   cabin.root.rotation.set((calm?0:body.rotation.x*.74)-(falling?.32*range(altitude,0,49):0),.48,tilt*.81,'YXZ')
   return cabin.pose(camera,q,t,calm)
  }
  if(falling||impact){
   const a=impact?q.age:0,y=falling?q.descent.height:0
   const zoom=falling?1-range(y,1,52):1
   const x=body.position.x
   camera.position.set(mix(12,-6,zoom)+x*.35,y+mix(11.1,1.81,zoom)+bob,26-18*zoom)
   camera.lookAt(x*.84,y+mix(8.7,1.28,zoom),0)
   if(impact&&!calm)camera.rotateZ(.032*Math.exp(-a*3)*Math.sin(32*a))
   return
  }
  const approach=k==='wait'?1-(1-f)**2.4:exit?0:1
  const point=boat.update(t,approach,dt)
  raft.position.set(base.x,support.y,base.z);raft.rotation.set(support.pitch,0,support.roll)
  camera.position.copy(base);camera.position.y+=bob
  if(exit){
   const u=range(f,.62,1)
   camera.position.copy(path.getPoint(u));camera.position.y+=bob
   camera.rotation.set(-.045*u,mix(.48,-.453,u),horizon*u,'YXZ')
  }else if(aboard){
   camera.position.lerp(v(-4.25,2.46+(calm?0:boat.root.position.y),-1.22),q.u);camera.position.y+=Math.sin(q.u*pi)*.65
   camera.rotation.set(-.04-.179*q.u,-.02-1.82*q.u,bob*.23,'YXZ')
  }else{
   const yaw=k==='wait'?-.453+.435*range(f,.75,1):-.018
   camera.rotation.set(-.045+look.pitch+(calm?0:support.pitch*.42),yaw+look.yaw,horizon,'YXZ')
  }
  if(k==='retrieve')return point
 }
}
