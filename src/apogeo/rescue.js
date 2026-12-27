import * as T from 'three'
import {group,v,add,surface,box,ring,rod,disk,metal,lit,orange,dark,steel,black,ivory,silver,batch} from './hardware.js'
import {smooth,clamp,mix} from './game.js'
import {finishSurface} from './finishes.js'
import {gnmHead} from '../gnm/cabeza.js'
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
// The skiff and both arms use the same moving reference during the lift.
// The captured camera pose is read only. Neither input nor scoring is involved.
function boardingHands(person,suit){
 const shoulder=v(.193,1.31,0),axis=v(),pole=v(),elbow=v(),up=v(0,1,0)
 const grip=group(person),crew=group(grip,-.026),eva=group(person)
 const leather=metal(0x222d36,.02,.83),lining=metal(0xd2cfc7,.03,.84)
 const fold=metal(0xc07819,.03,.75),red=metal(0xa73226,.05,.67)
 const knuckles=[]
 const mitt=(o,sign,cloth,pad)=>{
  const palm=group(o)
  add(palm,new T.SphereGeometry(1,18,12),cloth).scale.set(.027,.058,.065)
  box(palm,pad,-sign*.022,0,-.009*sign,.016,.071,.075,.008)
  for(let i=-1;i<=1;i++)box(palm,cloth,-sign*.03,i*.021,0,.004,.006,.039,.002)
  rod(palm,cloth,[-.015*sign,.038,-.023*sign],[.026*sign,.065,.004*sign],.022,12,.018)
  rod(palm,pad,[.026*sign,.065,.004*sign],[.058*sign,.047,.015*sign],.018,12,.015)
  batch(palm)
  const fingers=group(o,0,0,.04*sign)
  for(let i=0;i<4;i++){
   const y=.039-i*.025,k=.038-.004*Math.abs(i-1)
   const end=[.014*sign,y,k*sign]
   rod(fingers,cloth,[-.01*sign,y,-.016*sign],end,.015,12,.013)
   add(fingers,new T.SphereGeometry(.013,10,8),cloth,...end)
   rod(fingers,pad,end,[.054*sign,y-.002,(k+.011)*sign],.013,12,.011)
  }
  for(let i=0;i<4;i++){
   const y=.039-i*.025,z=(.049-.004*Math.abs(i-1))*sign
   add(fingers,new T.SphereGeometry(.011,10,8),pad,.054*sign,y-.002,z)
   rod(fingers,pad,[.054*sign,y-.002,z],[.071*sign,y-.003,z-.016*sign],.011,10,.009)
   add(fingers,new T.SphereGeometry(.009,10,8),pad,.071*sign,y-.003,z-.016*sign)
  }
  batch(fingers)
  knuckles.push(fingers)
 }
 mitt(crew,1,leather,black);mitt(eva,-1,lining,steel)
 eva.name='Guante de abordaje'
 crew.name='Guante de rescate'
 function sleeve(a,b,mat,details,parent=person){
  const g=group(parent)
  // A solid cap exactly under the cuff flashes through at grazing angles.
  const stop=details.at(-1)[0]+.004
  rod(g,mat,[0,0,0],[0,stop,0],a,22,mix(a,b,stop/.34))
  const tip=add(g,new T.SphereGeometry(b,20,12),details.at(-1)[2],0,.337,0)
  tip.scale.set(.97,.61,.97)
  for(const [y,w,m] of details){
   const r=mix(a,b,y/.34)+.004
   rod(g,m,[0,y,0],[0,y+w,0],r,18,r-.002)
  }
  batch(g)
  return (start,end)=>{
   axis.subVectors(end,start)
   g.position.copy(start);g.scale.y=axis.length()/.34
   g.quaternion.setFromUnitVectors(up,axis.normalize())
  }
 }
 const upper=sleeve(.112,.085,suit,[[.08,.024,ivory],[.245,.012,fold],[.284,.056,suit]])
 const lower=sleeve(.089,.053,suit,[[.042,.01,fold],[.148,.041,ivory],[.266,.074,leather]])
 const arm=group(person)
 const astronaut=sleeve(.077,.044,lining,[[.192,.022,red],[.242,.021,ivory],[.271,.019,steel],[.295,.012,black],[.31,.03,lining]],arm)
 // The elbow bulges beyond the two tapered sleeves as it bends.
 const joint=add(person,new T.SphereGeometry(.091,16,12),suit)
 const target=v(),wrist=v(),origin=v(),worldEye=v(),palm=v(),rest=v()
 const local=p=>person.worldToLocal(p.applyQuaternion(cameraQuat).add(worldEye))
 const cameraQuat=new T.Quaternion()
 return (camera,t,u,approach)=>{
  const reach=range(u,.42,.745)*(1-range(u,.95,1))
  const hold=range(u,.566,.751)*(1-range(u,.945,.995))
  const close=range(u,.718,.773)*(1-range(u,.91,.945))
  worldEye.copy(camera.position);cameraQuat.copy(camera.quaternion)
  const lift=range(u,.8,.941)
  local(target.set(.158-.042*lift,-.159+.028*lift,-.586+.082*lift))
  rest.set(.453,1.24+.1*Math.sin(3*t)*(1-approach),.471)
  grip.position.lerpVectors(rest,target,reach)
  grip.lookAt(worldEye)
  grip.rotateY(.23+.55*reach)
  // Reach limit measured at the wrist, not at a fingertip.
  wrist.set(-.026,0,-.083).applyQuaternion(grip.quaternion)
  axis.copy(grip.position).add(wrist).sub(shoulder)
  if(axis.length()>.675)grip.position.addScaledVector(axis,.675/axis.length()-1)
  wrist.add(grip.position)
  axis.subVectors(wrist,shoulder)
  const d=axis.length()
  axis.normalize()
  pole.set(.55,-1,-.22);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  elbow.lerpVectors(shoulder,wrist,.5).addScaledVector(pole,Math.sqrt(Math.max(.0001,.34*.34-d*d*.25)))
  joint.position.copy(elbow);upper(shoulder,elbow);lower(elbow,wrist)
  knuckles[0].rotation.y=knuckles[1].rotation.y=-.38+.67*close
  eva.visible=arm.visible=hold>0
  if(!eva.visible)return
  palm.set(.026,0,0).applyQuaternion(grip.quaternion).add(grip.position)
  eva.position.copy(local(rest.set(.22,-.49,-.24))).lerp(palm,hold)
  eva.quaternion.copy(grip.quaternion)
  origin.set(.008,0,.078).applyQuaternion(eva.quaternion).add(eva.position)
  astronaut(local(rest.set(.407,-.419,.023)),origin)
 }
}
function skiff(scene){
 const root=group(scene),boat=group(root)
 const suit=metal(0xf4a317,.07,.58),hardShell=metal(0xf7ad19,.13,.31)
 for(const material of [fabric,suit,silk]){
  finishSurface(material,'fabric')
  material.normalScale.setScalar(.19)
 }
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
 // Keep the crew member out of the static hull batch.
 const stance=group(root,-.39,.683,1.12),person=group(stance),hands=boardingHands(person,suit)
 const shell=metal(0x263744,.03,.73),sole=metal(0x141922,.015,.83)
 for(const s of [-1,1]){
  const shin=group(stance,s*.143,0,s*.13)
  rod(shin,shell,[0,.119,0],[-s*.033,.443,.045],.078,20,.101)
  rod(shin,shell,[-s*.033,.458,.04],[-s*.034,.873,-s*.13],.107,20,.119)
  add(shin,new T.SphereGeometry(.105,20,16),shell,-s*.033,.446,.044)
  box(shin,dark,-s*.032,.44,.124,.143,.174,.056,.026)
  box(shin,shell,s*.068,.649,.003-s*.077,.062,.166,.145,.018)
  box(shin,dark,s*.095,.702,.003-s*.077,.023,.06,.151,.011)
  for(let j=0;j<4;j++)rod(shin,j===2?ivory:sole,[-s*.013,.218+j*.026,.017],[-s*.014,.231+j*.026,.019],.095,20,.096)
  box(shin,sole,0,.094,.028,.176,.146,.302,.054)
  box(shin,black,0,.033,.028,.183,.045,.329,.018)
  batch(shin)
  add(person,new T.SphereGeometry(.113),suit,s*.2,1.288,0)
  if(s>0)continue
  const arm=person,elbow=[s*.346,1.04,.176],hand=[s*.454,.949,.441]
  rod(arm,suit,[s*.193,1.31,0],elbow,.119,20,.088)
  add(arm,new T.SphereGeometry(.092),suit,...elbow)
  const fore=(f)=>elbow.map((x,i)=>mix(x,hand[i],f))
  rod(arm,suit,elbow,hand,.092,20,.066)
  for(const [a,b,m] of [[.44,.54,ivory],[.76,.96,dark]])rod(arm,m,fore(a),fore(b),.089,16,.081)
  add(arm,new T.SphereGeometry(.083),black,...hand).scale.set(.76,1.2,.8)
  for(let i=0;i<4;i++){
   const y=hand[1]+.046-i*.027
   rod(arm,dark,[hand[0],y,hand[2]+.02],[hand[0]-.092*s,y,hand[2]+.082],.019)
  }
 }
 rod(person,dark,[0,.673,0],[0,1.381,0],.188,28,.253).scale.z=.684
 for(const s of [-1,1]){
  const pad=group(person,.119*s,1.16,.05)
  pad.rotation.z=-s*.134
  box(pad,fabric,0,0,0,.208,.535,.377,.092)
  box(pad,black,0,.132,.188,.118,.136,.011,.006)
  box(pad,ivory,0,.132,.19,.103,.117,.014,.006)
  for(let j=0;j<3;j++)box(pad,silver,0,.102+j*.03,.198,.096,.005,.002)
  for(let j=0;j<12;j++)box(pad,dark,-s*.075,.15-.021*j,.18,.004,.012,.008)
  rod(pad,black,[s*.071,.018,.195],[s*.071,-.048,.196],.008,12)
  disk(pad,steel,s*.071,-.05,.202,.012,.009,12)
  box(pad,black,0,-.096,.18,.184,.043,.026)
  box(pad,dark,0,-.128,.193,.079,.084,.032)
  for(let i=0;i<3;i++)box(pad,steel,0,-.111-.015*i,.211,.06,.008,.012)
  for(let i=0;i<5;i++)box(pad,ivory,s*.065,.086+i*.023,.187,.006,.011,.006)
  rod(pad,orange,[s*.078,.142,.169],[s*.078,-.063,.173],.008)
  box(pad,dark,0,.012,.19,.113,.045,.018,.008)
  box(pad,steel,s*.026,.014,.201,.032,.029,.009,.004)
 }
 for(const y of [.883,.922])box(person,black,0,y,0,.443,.036,.374,.018)
 box(person,steel,0,.905,.192,.091,.056,.022)
 rod(person,dark,[0,1.32,0],[0,1.56,0],.085)
 const helmet=group(person,0,1.566,.044)
 helmet.rotation.set(.1,.23,-.063)
 helmet.scale.set(.84,.88,.87)
 // The lower face must remain free of the helmet liner as the jaw moves.
 add(helmet,new T.SphereGeometry(.149,32,24),dark,0,.008,-.03).scale.set(.84,1.06,.85)
 for(const s of [-1,1]){
  rod(helmet,black,[s*.114,-.022,.069],[s*.077,-.12,.126],.009)
  rod(helmet,black,[s*.077,-.12,.126],[0,-.143,.131],.009)
  box(helmet,steel,s*.098,-.076,.101,.013,.018,.026,.003)
  for(let j=0;j<3;j++)box(helmet,ivory,s*.105,.076+j*.012,.131-j*.008,.022,.006,.012,.002)
 }
 add(helmet,new T.SphereGeometry(.165,24,18,0,pi*2,0,1.74),hardShell,0,.019,0).scale.set(.98,.968,1.16)
 const glass=metal(0x385a64,.22,.22)
 box(helmet,dark,0,.025,.155,.245,.073,.092,.032)
 box(helmet,ivory,0,.101,.166,.084,.031,.014,.006)
 for(const s of [-1,1]){
  const lens=add(helmet,new T.SphereGeometry(1,20,12),glass,s*.055,.025,.197)
  lens.scale.set(.053,.028,.012);lens.rotation.y=s*.12
  rod(helmet,ivory,[s*.038,.036,.207],[s*.069,.04,.205],.0022,8)
 }
 for(const s of [-1,1])rod(helmet,black,[s*.125,-.018,0],[s*.17,-.018,0],.066)
 for(const s of [-1,1]){
  box(helmet,orange,s*.158,.014,.035,.019,.092,.083,.008)
  disk(helmet,steel,s*.147,.013,.087,.009,.012,6)
 }
 rod(helmet,dark,[.153,-.022,.026],[.116,-.086,.16],.006)
 rod(helmet,dark,[.116,-.086,.16],[.057,-.087,.19],.006)
 add(helmet,new T.SphereGeometry(.016,12,8),black,.054,-.087,.19).scale.x=1.47
 batch(helmet)
 const skin=metal(0xc18a65,.012,.67,{vertexColors:true})
 const enamel=metal(0xffffff,.01,.45,{vertexColors:true})
 const head=gnmHead(T,{id:6,origin:[0,.011,.139],scale:[1.26,1.26,1.26],hair:false})
 const face=add(helmet,head,[skin,dark,enamel,enamel])
 face.name='Rescate · GNM'
 const expression=face.morphTargetInfluences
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
 return {root,hands,update(t,u,dt,boarding=0){
  const assist=range(boarding,0,.71)*(1-range(boarding,.82,1))
  person.rotation.set(.048+.078*u+.21*assist,.06+.11*Math.sin(.86*t),.026*Math.sin(1.82*t))
  // Rotate at the belt, not the soles. Keep boots in deck coordinates.
  person.position.set(0,-.823,0).applyQuaternion(person.quaternion)
  person.position.y+=.823-.042*assist
  expression[1]=.16+.09*Math.sin(2.6*t)
  expression[2]=.31*u
  expression[3]=.58*range(boarding,.84,1)
  expression[4]=.59*assist
  helmet.rotation.y=.06+.12*Math.sin(t*1.25)+.59*range(boarding,.61,1)
  helmet.rotation.x=.15+.12*u-.27*boarding+.125*range(boarding,.71,.85)*(1-range(boarding,.87,.96))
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
  // The cabin is a separate local set. Never render the raft or the
  // launch at their uninitialised origin through the open hatch.
  raft.visible=!close&&(exit||k==='wait'||k==='retrieve'||aboard)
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
  const point=boat.update(t,approach,dt,aboard?q.u:0)
  raft.position.set(base.x,support.y,base.z);raft.rotation.set(support.pitch,0,support.roll)
  camera.position.copy(base);camera.position.y+=bob
  if(exit){
   const u=range(f,.62,1)
   // Depart from the moving hatch, then blend into the raft's own swell.
   const tilt=calm?0:body.rotation.z
   const pose=new T.Euler(calm?0:body.rotation.x*.74,.48,tilt*.81,'YXZ')
   path.points[0].set(0,-.1,-1.49).applyEuler(pose)
    .add(v(body.position.x-.77,1.31+body.position.y,-1.44))
   camera.position.copy(path.getPoint(u));camera.position.y+=bob*u
   camera.rotation.set(pose.x*(1-u)-.045*u,mix(.48,-.453,u),pose.z*(1-u)+horizon*u,'YXZ')
  }else if(aboard){
   const seat=boat.root.localToWorld(v(.37,2.29,1.94))
   camera.position.lerp(seat,q.u);camera.position.y+=Math.sin(q.u*pi)*.57
   camera.rotation.set(-.045-.107*Math.sin(q.u*pi),-.018+.74*q.u,horizon*(1-q.u),'YXZ')
  }else{
   const yaw=k==='wait'?-.453+.435*range(f,.75,1):-.018
   camera.rotation.set(-.045+look.pitch+(calm?0:support.pitch*.42),yaw+look.yaw,horizon,'YXZ')
  }
  boat.hands(camera,t,aboard?q.u:0,approach)
  if(k==='retrieve')return point
 }
}
