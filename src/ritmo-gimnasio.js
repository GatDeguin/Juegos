import * as T from 'three'
import {skinMaterial} from './boxing-arm.js'
import {shoulderAt,solveArm} from './vision/arm.mjs'
import {hide,leatherAO,leatherNormal} from './hide.js'
import {RitmoCorporal} from './vision/ritmo.mjs'
import {speedShot,speedSwing,speedHands,speedYaw} from './vision/speed-bag.mjs'

const {PI,sin,cos}=Math,clamp=x=>Math.max(0,Math.min(x,1))
// Los pulsos se miden con tiempo de juego, sin acumular error de cuadro en cuadro.
// En la soga el pulso es el despegue, un poco antes de que pase el cable.
const rounds={
 perita:[[66,8,'LR'],[80,12,'LLRR'],[96,16,'LRLLRLRR']],
 soga:[[78,12,'S'],[96,24,'S'],[116,40,'S']]
}
export function serieRitmo(modo,level){
 const [bpm,count,pattern]=rounds[modo][level],period=60/bpm
 const window=Math.min(modo==='soga'?.115:.19,period*.29),first=period*3
 const hand=i=>pattern[i%pattern.length],due=i=>first+i*period
 const goal=Math.ceil(count*.7)
 const s={level,bpm,count,period,window,goal,hand,due,time:0,index:0,hits:0,combo:0,best:0,extra:0,
  early:0,late:0,wrong:0,exact:0,abs:0,last:null,attempt:null,done:false}
 function mark(type,when,key,offset){
  const ok=type==='exact'||type==='early'||type==='late'
  s.last={type,when,key,offset,ok}
  if(ok){
   s.hits++;s[type]++;s.abs+=Math.abs(offset)
   s.best=Math.max(s.best,++s.combo)
  }else{
   s.combo=0
   if(type==='extra'||type==='wrong')s[type]++
  }
  if(type!=='extra')s.index++
 }
 s.advance=(time,margin=0)=>{
  if(s.done)return
  s.time=Math.max(s.time,time)
  while(s.index<count&&time-margin>due(s.index)+window)
   mark('miss',due(s.index)+window,hand(s.index),window)
  s.done=time-margin>=due(count-1)+period*.94
 }
 s.press=(time,key)=>{
  s.advance(time)
  if(s.done||s.index===count||time<first-window||time-(s.attempt?.when??-1)<.1)return
  const dt=time-due(s.index)
  const type=dt<-window?'extra':key!==hand(s.index)?'wrong':Math.abs(dt)<.065?'exact':dt<0?'early':'late'
  mark(type,time,key,dt)
  s.attempt=s.last
  return s.last
 }
 return s
}

// El eje del mango pasa por la palma. Las falanges cierran sobre la goma,
// y la venda sigue al extremo real del antebrazo al girar la muñeca.
function manosSoga(){
 const skin=skinMaterial().clone()
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=128
 const c=canvas.getContext('2d')
 c.fillStyle='#244273';c.fillRect(0,0,256,128)
 for(let j=0;j<128;j++){
  c.fillStyle=j%2?'#7e92ae55':'#07182f99'
  for(let i=j%3;i<256;i+=3)c.fillRect(i,j,2,1)
 }
 for(const y of [3,41,85,124]){
  c.fillStyle='#09162b';c.fillRect(0,y-2,256,2)
  c.fillStyle=y===124?'#c9964a':'#526181';c.fillRect(0,y,256,2)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 const wrap=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00028,roughness:.87})
 const up=new T.Vector3(0,1,0),axis=new T.Vector3(),wrist=new T.Vector3()
 // Sección elíptica variable, con pliegues en las articulaciones.
 const v=[],uv=[],colors=[],idx=[]
 function sweep(samples,rows=24,n=14){
  const path=new T.CatmullRomCurve3(samples.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const {normals,binormals}=path.computeFrenetFrames(rows,false)
  const start=v.length/3
  for(let j=0;j<=rows;j++){
   const t=j/rows,u=t*(samples.length-1),k=Math.min(samples.length-2,Math.floor(u))
   const point=path.getPoint(t),lerp=(i,def=1)=>T.MathUtils.lerp(samples[k][i]??def,samples[k+1][i]??def,u-k)
   const r=lerp(3),h=r*lerp(4),mark=lerp(5)
   for(let i=0;i<=n;i++){
    const a=2*PI*i/n
    const p=point.clone().addScaledVector(normals[j],r*cos(a)).addScaledVector(binormals[j],h*sin(a))
    v.push(p.x*.001,p.y*.001,p.z*.001)
    const ao=mark*(.76+.24*clamp((Math.hypot(p.y,p.z)-16)/19))
    colors.push(ao*.83,ao*.69,ao*.63)
    uv.push(i/n*.56,t*.68)
    if(i<n&&j<rows){
     const a=start+j*(n+1)+i,b=a+n+1
     idx.push(a,a+1,b,b,a+1,b+1)
    }
   }
  }
 }
 sweep([[-19,10,-72,9],[-13,8,-46,32,1.17],[-6,5,-30,40,1.09],[0,4,-22,41,1.1],[0,4,-8,26],[0,4,-5,.1]],20,26)
 // Cuatro arcos de distinta extensión. Las puntas se recogen bajo el mango.
 for(let i=0;i<4;i++){
  const x=[-36,-11,13,35][i],r=[13.2,13.7,12.4,10.7][i],o=[1,4,2,-5][i]
  sweep([[x*.74,13,-32,r*.9],[x*.96,25+o,-22,r*1.2],[x,31+o,-7,r*1.08],
    [x,30+o,5,r*.95,1,.77],[x,27+o,17,r*1.05],[x,13+o*.3,30,r*.91],
    [x,5,31+o*.3,r,1,.91],[x,-4,30,r*.88,1,.76],[x,-15-o,24,r*.9],
    [x*.96,-22-o,14,r*.88],[x*.94,-25-o,6,r*.64],[x*.9,-25-o,2,.32]],33)
 }
 sweep([[-26,12,-42,16],[-40,-2,-27,20],[-46,-15,-6,16],[-44,-25,12,14,1,.84],
  [-35,-30,23,14],[-18,-28,29,12],[-10,-26,29,8],[-6,-25,29,.35]],28,16)
 const hand=new T.BufferGeometry()
 for(const [key,a,n] of [['position',v,3],['uv',uv,2],['color',colors,3]])
  hand.setAttribute(key,new T.Float32BufferAttribute(a,n))
 hand.setIndex(idx);hand.computeVertexNormals()
 const wristGeo=new T.LatheGeometry([[.037,-.017],[.048,-.016],[.049,-.012],[.048,.001],[.049,.021],[.051,.046],[.05,.05],[.038,.051]].map(([x,y])=>new T.Vector2(x,y)),28)
 return (grip,d)=>{
  const palm=new T.Mesh(hand,skin),band=new T.Mesh(wristGeo,wrap)
  palm.scale.x=d
  grip.add(palm,band)
  for(const m of [palm,band])m.castShadow=m.receiveShadow=true
  return (actor,i)=>{
   actor.contacts[i+2].getWorldPosition(grip.position)
   actor.root.localToWorld(wrist.copy(actor.wrists[i]))
   axis.subVectors(wrist,grip.position).normalize()
   band.position.subVectors(wrist,grip.position)
   band.quaternion.setFromUnitVectors(up,axis)
  }
 }
}

// El satinado del cuero y el oclusor de grano son los de la bolsa grande.
// El pigmento se dibuja aparte para no grabar el logotipo en las normales.
function materialPerita(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const c=canvas.getContext('2d')
 let seed=5492
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<=8;i++){
  const x=i*128-64,g=c.createLinearGradient(x,0,x+128,0)
  for(const [t,color] of [[0,'#280d12'],[.042,'#5c1c17'],[.22,'#8d2a21'],[.51,i%2?'#a22c22':'#b83b28'],[.78,'#92251b'],[.96,'#711e19'],[1,'#2c1010']])g.addColorStop(t,color)
  c.fillStyle=g;c.fillRect(x,0,128,512)
  c.strokeStyle='#db9272';c.lineWidth=1.34;c.setLineDash([4,4])
  for(const offset of [6,122]){
   c.beginPath();c.moveTo(x+offset,0);c.lineTo(x+offset,512);c.stroke()
  }
 }
 c.setLineDash([])
 for(let i=0;i<650;i++){
  const x=random()*1024,y=random()*512,r=4+random()*37
  const gradient=c.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,i%3?'#fec8921c':'#300a1236');gradient.addColorStop(1,'#8f241200')
  c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r)
 }
 for(let i=0;i<620;i++){
  const x=random()*1024,y=120+random()*329
  c.strokeStyle=i%4?'#f0ccaa4a':'#3d11127c'
  c.lineWidth=.35+random()*1.3
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+4,y-1,x+random()*11,y+random()*9-4);c.stroke()
 }
 for(let i=0;i<5;i++){
  const x=256*i
  c.fillStyle='#111827';c.fillRect(x-76,262,152,66)
  c.strokeStyle='#eab15f';c.lineWidth=2;c.strokeRect(x-72,266,144,58)
  c.fillStyle='#fceccf';c.font='italic 900 34px Arial';c.textAlign='center';c.fillText('PULSO',x,306,119)
  c.fillStyle='#edb657';c.fillRect(x-51,312,102,3)
 }
 const pixels=c.getImageData(0,0,1024,512)
 for(let i=0;i<pixels.data.length;i+=4){
  const n=(random()-random())*32
  for(let j=0;j<3;j++)pixels.data[i+j]+=n
 }
 c.putImageData(pixels,0,0)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const roughnessMap=hide(5),normalMap=leatherNormal(5),aoMap=leatherAO(5)
 for(const m of [roughnessMap,normalMap,aoMap])m.repeat.y=3.4
 return new T.MeshStandardMaterial({map,roughnessMap,normalMap,aoMap,normalScale:new T.Vector2(.54,.54),roughness:.62})
}

function tableroPerita(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d')
 c.fillStyle='#925632';c.fillRect(0,0,512,512)
 for(let i=-24;i<540;i++){
  const wave=sin(i/26)*7+sin(i/63)*3
  c.strokeStyle=i%4?'#e1a9634b':'#39241642'
  c.lineWidth=.57+sin(i*1.78)*.36
  c.beginPath();c.moveTo(0,i)
  c.bezierCurveTo(132,i+wave,262,i-23*sin(i/47),512,i+12);c.stroke()
 }
 for(let i=0;i<12;i++){
  const x=256+142*cos(i*PI/6),y=256+142*sin(i*PI/6)
  const mark=c.createRadialGradient(x,y,0,x,y,41)
  mark.addColorStop(0,i%3?'#321b0a20':'#2d160943');mark.addColorStop(1,'#2d160900')
  c.fillStyle=mark;c.fillRect(x-41,y-41,82,82)
 }
 for(let r of [211,214,239,246]){
  c.beginPath();c.arc(256,256,r,0,2*PI);c.strokeStyle='#331d0fbb';c.lineWidth=r===239?6:1.5;c.stroke()
 }
 const center=c.createRadialGradient(256,256,41,256,256,87)
 center.addColorStop(0,'#190e07e3');center.addColorStop(1,'#190e0700')
 c.fillStyle=center;c.fillRect(165,165,182,182)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00074,roughness:.71})
}

function apparatus(scene,bag){
 const mat=(color,metalness=.07,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const steel=mat(0x40516a,.68,.29),gold=mat(0xffbb28,.3),ink=mat(0x09152b)
 const add=(root,geo,paint,x,y,z)=>{
  const mesh=new T.Mesh(geo,paint)
  root.add(mesh);mesh.position.set(x,y,z)
  return mesh
 }
 const tube=(root,r,h,m,x,y,z)=>add(root,new T.CylinderGeometry(r,r,h,32),m,x,y,z)
 if(bag){
  // Plataforma de madera laminada, rótula y paneles de cuero cosidos.
  const y=2.09,z=.426
  const plate=tableroPerita(),brass=mat(0xcda36e,.66,.31),washer=mat(0x374053,.74,.32)
  tube(scene,.039,1.46,steel,0,y+.82,z)
  for(const [i,m] of [plate,mat(0x67381e),mat(0xc99561),mat(0x94572c),ink].entries())
   add(scene,new T.CylinderGeometry(.47,.47,.018,80),m,0,y+.052+i*.0176,z)
  for(const [r,h,t,m] of [[.096,.012,.038,washer],[.081,.017,.027,steel],[.045,.028,.013,brass],[.124,.025,.139,steel]])
   tube(scene,r,h,m,0,y+t,z)
  for(let i=0;i<8;i++){
   const a=i*PI/4,x=.415*cos(a),b=z+.415*sin(a)
   tube(scene,.018,.004,washer,x,y+.041,b)
   add(scene,new T.CylinderGeometry(.012,.012,.01,6),brass,x,y+.036,b)
  }
  const joint=new T.Group()
  scene.add(joint);joint.position.set(0,y,z)
  const shape=[[.001,-.379],[.046,-.37],[.082,-.344],[.101,-.316],[.109,-.279],[.103,-.248],[.08,-.197],[.044,-.141],[.025,-.079]]
  const curve=new T.SplineCurve(shape.map(([x,y])=>new T.Vector2(x,y))).getPoints(45)
  const geo=new T.LatheGeometry(curve,112,-PI)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),a=Math.atan2(x,z),v=geo.attributes.uv.getY(i)
   const seam=Math.exp(-33*cos(4*a)**2)
   const fold=sin(24*a+v*2.3)*.011+sin(56*a+v*5.1)*.009
   const f=1-.036*seam+fold*(.22+Math.abs(v-.52))+.009*sin(a*3+v*4)+.005*sin(a+v*44)
   pos.setXYZ(i,x*f,pos.getY(i),z*f)
  }
  geo.computeVertexNormals()
  // Contacto blando en los dos flancos de la pera. Reposo exacto sin
  // acumular error en la piel ni trabajar sobre los vértices cada cuadro.
  const limit=1.375
  geo.morphTargetsRelative=true
  const positions=[],normals=[]
  for(const board of [false,true])for(const d of [-1,1]){
   const target=geo.clone(),q=target.attributes.position
   for(let i=0;i<q.count;i++){
    const x=q.getX(i),y=q.getY(i),z=q.getZ(i)
    if(board){
     const over=y*cos(limit)+z*d*sin(limit)-.043
     if(over>0)q.setXYZ(i,x,y-over*cos(limit),z-d*over*sin(limit))
    }else{
     const k=Math.exp(-(((x-d*.027)/.062)**2+((y+.276)/.067)**2+((z-.105)/.049)**2))
     q.setXYZ(i,x+(x-d*.027)*.12*k,y+(y+.276)*.115*k,z-k*.015)
    }
   }
   target.computeVertexNormals()
   for(const [key,list] of [['position',positions],['normal',normals]]){
    const attr=target.attributes[key],base=geo.attributes[key].array
    for(let i=0;i<attr.array.length;i++)attr.array[i]-=base[i]
    list.push(attr)
   }
  }
  geo.morphAttributes={position:positions,normal:normals}
  const cover=add(joint,geo,materialPerita(),0,0,0)
  cover.name='Pera · Cuero cosido'
  for(const [r,h,t,m] of [[.027,.044,-.074,ink],[.028,.006,-.09,brass],[.013,.008,-.378,ink],
   [.008,.009,-.38,brass],[.011,.053,-.039,steel],[.019,.008,-.053,brass]])
   tube(joint,r,h,m,0,t,0)
  add(joint,new T.SphereGeometry(.027,20,14),steel,0,0,0)
  scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  return (shot,time,reduced)=>{
   // Tres contactos con la tabla, seguidos de una oscilación amortiguada.
   const key=shot?.key,power=shot?.power??1
   const wave=speedSwing(shot,time)
   const angle=(reduced?.21:limit)*wave
   joint.rotation.set(angle,speedYaw(shot,time),0,'YXZ')
   const m=cover.morphTargetInfluences
   const dt=shot?time-shot.contact:Infinity
   const compression=(.55+.45*power)*Math.exp(-((dt/(dt<0?.009:.025))**2))
   m[0]=key==='L'?compression:0;m[1]=key==='R'?compression:0
   m[2]=clamp((angle-1.346)/(limit-1.346));m[3]=clamp((-angle-1.346)/(limit-1.346))
  }
 }
 // Cuerda continua de sección redonda. Los extremos siguen los mangos.
 const {cable,trace}=cableSoga()
 scene.add(cable)
 const grasp=manosSoga()
 const grips=[-1,1].map(d=>{
  const g=new T.Group()
  scene.add(g)
  tube(g,.016,.232,ink,0,0,0).rotation.z=PI/2
  for(const end of [-1,1])tube(g,.018,.009,gold,.102*end,0,0).rotation.z=PI/2
  g.userData.follow=grasp(g,d)
  return g
 })
 return (elapsed,key,period,phase,reduced,actor)=>{
  const [left,right]=grips
  actor.root.updateMatrixWorld(true)
  for(let i=0;i<2;i++)grips[i].userData.follow(actor,i)
  trace(left.position,right.position,phase,period)
 }
}

// La estación comparte a Vega, las sombras, el puerto y el reloj con la bolsa.
// La cámara, los hombros, la longitud de ambos segmentos y los guantes
// comparten el espacio del saco. El pivote apunta al mismo puerto.
function posePerita(work,w,fighters,view,reduced){
 const {serie:s,tracked,corporal:track}=work,cam=w.camera
 const live=work.state==='running',pov=view===2||view===1&&tracked
 const sample=tracked&&track.motion,body=sample?.body
 const hit=work.speedShot||work.tap||s.attempt,t=work.speedTime??s.time
 const motion=speedHands(hit,t)
 const sway=reduced?0:.007*sin(3*t)
 const dx=body?T.MathUtils.clamp(body.chest[0],-.125,.125):0
 const dy=body?T.MathUtils.clamp(body.head[1]-1.68,-.106,.047):0
 const dz=body?T.MathUtils.clamp(body.head[2],-.055,.07):0
 const pose={hip:[dx*.56,1.043+dy*.44,-.025],chest:[dx,1.478+dy+sway,-.025+dz*.55],
   head:[dx,1.68+sway+dy,dz],face:[-.11,0,0],
   yaw:(body?.yaw||0)*.64+(motion[1]-motion[0])*.178}
 pose.arms=[-1,1].map((d,i)=>{
  const hand=sample?.fists?.[i],trackedArm=sample?.arms?.[i]
  const reach=Math.max(motion[i],.74*(sample?.drive?.[i]||0))
  const u=reach*reach*(3-2*reach)
  const x=hand?T.MathUtils.clamp(.153+hand.x*.11,.099,.27):.179
  const y=hand?T.MathUtils.clamp(1.568+.196*hand.y,1.395,1.674):1.554
  const z=hand?T.MathUtils.clamp(.293+.46*(hand.z-.23),.215,.41):.293
  // El guante de primera persona es más compacto que el del cuerpo completo.
  const contact=(pov?.51565:.49345)-.0026*(1-(hit?.power??1))
  const fist=[(dx+d*x)*(1-u)+d*.038*u,
    (y+dy+sway)*(1-u)+1.635*u+.032*sin(PI*u),
    (z+dz)*(1-u)+contact*u]
  const pole=trackedArm?.elbow||[dx+d*(.27+.04*u),1.144+.15*u,.115]
  const arm=solveArm(shoulderAt(pose,d),fist,pole,d,trackedArm?.elbow ? .8 : 0)
  return {...arm,compression:u**5*.51}
 })
 const f={ring:{player:pose},player:{action:'idle',stamina:100,hp:100,maxHp:100,t:0,side:0},
   opts:{arm3d:1},bag:{camera:tracked},frame:t*60,pov}
 if(!pov)fighters(w,f,false,0,reduced)
 const portrait=cam.aspect<1,extra=Math.max(0,1.24-cam.aspect)
 cam.clearViewOffset()
 if(pov){
  cam.position.set(dx,1.91+dy+sway,1.68-dz)
  cam.lookAt(dx*.22,1.676+dy*.18,.21)
  cam.fov=62+extra*31
 }else if(view===1){
  cam.position.set(-.96,2.04,2.56)
  cam.lookAt(-.027,1.671,.38)
  cam.fov=41+extra*35
 }else{
  cam.position.set(-2.33,2.33,3.45)
  cam.lookAt(0,1.535,.88)
  cam.fov=36+extra*33
 }
 if(!live)cam.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.207,portrait?innerHeight*.161:0,innerWidth,innerHeight)
 cam.updateProjectionMatrix()
 return f
}

// Cable de goma. La sección se orienta por la tangente local, incluso
// donde la lona aplana el arco. La luz del gimnasio revela la curvatura.
export function cableSoga(){
 const segments=88,sides=8,indices=[],count=(segments+1)*sides
 const geo=new T.BufferGeometry(),ring=[],path=[]
 const attribute=()=>new T.BufferAttribute(new Float32Array(count*3),3)
 const pos=attribute(),normal=attribute(),color=attribute()
 geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('normal',normal.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('color',color)
 for(let i=0;i<sides;i++)ring.push([cos(2*PI*i/sides),sin(2*PI*i/sides)])
 for(let j=0;j<=segments;j++){
  const angle=PI*j/segments
  const edge=Math.min(j,segments-j)
  path.push({dx:-cos(angle),r:sin(angle),center:new T.Vector3()})
  for(let i=0;i<sides;i++){
   const a=j*sides+i,b=j*sides+(i+1)%sides
   if(j<segments)indices.push(a,a+sides,b,b,a+sides,b+sides)
   const polish=.91+.05*cos(3.41*j+i)+.04*sin(1.62*j-i)
   if(edge<2)color.setXYZ(a,.044,.027,.016)
   else color.setXYZ(a,polish,.88*polish,.72*polish)
  }
 }
 geo.setIndex(indices)
 const cable=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xf4b445,roughness:.49,vertexColors:true}))
 cable.frustumCulled=false
 cable.castShadow=cable.receiveShadow=true
 const tangent=new T.Vector3(),plane=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3()
 function trace(left,right,phase,period){
  const span=(right.x-left.x)*.5+.115
  const drag=.054*clamp(.54/period)*(1-cos(phase))
  for(const {dx,r,center} of path){
   const width=(span+.08*r)*dx
   const x=(left.x+right.x)*.5+width
   const y=(left.y+right.y+dx*(right.y-left.y))*.5
   const z=(left.z+right.z+dx*(right.z-left.z))*.5
   // El centro sigue a los extremos con un pequeño retardo. El tramo
   // apoyado se desliza y vuelve a tensarse sin un ángulo vivo.
   const a=phase-drag*r*r,reach=1.19*r
   const gap=y-cos(a)*reach-.007
   const floor=.007+(gap<-.105?0:gap>.105?gap:(gap+.105)**2/.42)
   center.set(x,floor,z-.135*r-sin(a)*reach)
  }
  plane.set(0,-sin(phase),cos(phase))
  for(let j=0;j<=segments;j++){
   const p=path[j].center
   tangent.subVectors(path[Math.min(segments,j+1)].center,path[Math.max(0,j-1)].center).normalize()
   axis.crossVectors(tangent,plane).normalize()
   across.crossVectors(axis,tangent)
   for(let i=0;i<sides;i++){
    const [u,v]=ring[i],index=j*sides+i
    const x=u*axis.x+v*across.x,y=u*axis.y+v*across.y,z=u*axis.z+v*across.z
    pos.setXYZ(index,p.x+.0065*x,p.y+.0065*y,p.z+.0065*z)
    normal.setXYZ(index,x,y,z)
   }
  }
  pos.needsUpdate=normal.needsUpdate=true
 }
 return {cable,trace}
}

// En la malla Bota, (0, -.121, .269) es la punta que queda en el
// piso al levantar el talón. Girar alrededor de ella evita que el pie
// patine o se hunda antes de despegar y al amortiguar la vuelta.
export function saltoSoga(elapsed,reduced=false){
 const t=reduced?0:elapsed
 const ease=x=>x*x*(3-2*x)
 const start=.036,flight=.218,land=start+flight,brake=.074
 const u=clamp(t/start),a=clamp((t-start)/flight),b=clamp((t-land)/brake)
 const speed=9.81*flight*.5,air=speed*flight*a*(1-a)
 const drive=ease(u),heel=ease(b),release=ease(clamp((t-land-brake)/.121))
 // La trayectoria del centro de masa y la velocidad vertical coinciden
 // en el despegue y la recepción. La flexión continúa después del apoyo.
 const rise=.058*drive+speed*start*u*u*(u-1)+air
   -.099*heel-speed*brake*b*(1-b)*(1-b)+.041*release
 const bend=heel-release
 const tuck=4*a*(1-a)
 const pitch=.16*(drive-heel)+.085*tuck
 const toe=air+.012*tuck*tuck
 const lift=toe+.269*sin(pitch)+.121*(cos(pitch)-1)
 const roll=.121*sin(pitch)+.269*(1-cos(pitch))
 return {rise,bend,pitch,lift,roll}
}

// El reloj de puntuación sigue en serieRitmo. El pase bajo las botas
// pertenece al salto que realmente hizo el jugador. Si falta el salto,
// la cuerda se apoya delante de los pies en lugar de atravesarlos.
const reposoSoga=-.38
export function giroSoga(t,period,start=reposoSoga,speed=0){
 const mid=.145,rate=2*PI/period
 const pass=Math.min(rate,-2.4*start/mid)
 if(t<mid){
  const u=clamp(t/mid),v=1-u
  return start*v*v*(1+2*u)+mid*u*v*(speed*v-pass*u)
 }
 const dt=t-mid
 const turn=dt*(rate+(pass-rate)*(1-clamp(dt/.138))**2)
 const stop=2*PI+reposoSoga
 return turn<stop-.32?turn:stop-.32*(1-clamp((turn-stop+.32)/.64))**2
}

export function estacionRitmo(w,fighters){
 const cache=new Map(),actor=fighters.vega
 let salto
 const local=(x,y,z)=>[-x/1.58,1.68+(y-1.86)/1.48,(1.46+z)/1.58]
 return (work,reduced,view)=>{
  for(const {root} of cache.values())root.visible=false
  const bag=work?.modo==='perita'
  // Only hide the two gloves. The remaining contacts include the trunks
  // and the articulated knees used by ringside ground shadows.
  for(const glove of actor.contacts.slice(2,4))glove.visible=!work||bag
  if(!work)return
  const {modo,serie:s,corporal:track}=work,cam=w.camera
  if(!cache.has(modo)){
   const root=new T.Group()
   root.name=bag?'Pera de velocidad · Pulso':'Soga · Pulso'
   w.scene.add(root)
   cache.set(modo,{root,move:apparatus(root,bag)})
  }
  const {root,move}=cache.get(modo)
  root.visible=true
  if(bag){
   const hit=work.tap||s.attempt
   const shot=work.speedShot||(hit&&speedShot(hit,s.period))
   move(shot,work.speedTime??s.time,reduced)
   return posePerita(work,w,fighters,view,reduced)
  }
  const run=work.state==='running'||work.state==='paused'
  const portrait=cam.aspect<1
  cam.clearViewOffset()
  cam.fov=portrait?55:35
  cam.position.set(1.28,1.36,4.26)
  cam.lookAt(0,1.04,0)
  const x=innerWidth,y=innerHeight
  cam.setViewOffset(x,y,portrait?0:-x*.198,portrait?y*.152:0,x,y)
  cam.updateProjectionMatrix()
  const t=s.time,attempt=s.attempt
  if(!run||reduced||salto?.serie!==s||!attempt||attempt.when<salto?.when)salto=null
  if(run&&!reduced&&attempt&&(!salto||attempt.when-salto.when>.27)){
   let start=reposoSoga,speed=0
   if(salto){
    const age=attempt.when-salto.when
    const angle=dt=>giroSoga(dt,s.period,salto.start,salto.speed)
    start=angle(age)-2*PI
    speed=(angle(age)-angle(age-.001))*1000
   }
   salto={serie:s,when:attempt.when,start,speed}
  }
  const elapsed=salto?t-salto.when:20,key=attempt?.key
  const phase=salto?giroSoga(elapsed,s.period,salto.start,salto.speed):reposoSoga
  const {rise,bend,pitch,lift,roll}=saltoSoga(elapsed,reduced)
  const pose={
   hip:local(0,.94+rise,-.018-.028*bend),chest:local(0,1.54+rise,.018+.012*bend),
   head:local(0,1.865+rise-.008*bend,.09+.024*bend),
   yaw:0,face:[.015+.04*bend,0,0],
   arms:[1,-1].map(side=>({fist:local(side*.524,1.015+rise*.79-.035*cos(phase),.237+.045*sin(phase))}))
  }
  const steps=[-1,1].map(d=>({
   x:-d*(.124+roll*sin(.14))/1.58,z:(1.46+roll*cos(.14))/1.58,lift,pitch
  }))
  const frame=t*60
  actor.root.rotation.y=PI
  actor.root.scale.setScalar(1)
  actor.pose(pose,{duel:{travel:{steps}},frame,player:{action:'idle',stamina:100,hp:100,maxHp:100}},0,reduced)
  actor.root.rotation.y=0
  move(elapsed,key,s.period,phase,reduced,actor)
  fighters.project(w)
 }
}

// La práctica libre arranca el reloj con el primer contacto, como la bolsa.
export function peritaLibre(){
 const s={free:true,hits:0,score:0,combo:0,best:0,left:0,right:0,first:null,
   period:60/92,window:.17,level:0,time:0,index:0,bpm:0,count:0,goal:0,
   hand:()=>'',due:()=>Infinity,
   get seconds(){return s.first===null?0:Math.max(0,s.time-s.first)}}
 s.advance=t=>{
  s.time=Math.max(s.time,t)
  if(s.time-s.attempt?.when>1.7)s.combo=0
 }
 s.press=(t,key,power)=>{
  if(t-(s.attempt?.when??-1)<.135)return
  s.advance(t)
  const gap=t-(s.attempt?.when??-2)
  s.first??=t
  s.hits++;s[key==='L'?'left':'right']++
  if(gap<1.7){
   s.period=T.MathUtils.clamp(s.period*.41+.59*gap,.41,.96)
   s.bpm=Math.round(60/s.period)
  }else s.bpm=0
  s.best=Math.max(s.best,++s.combo)
  s.score+=Math.round(5+power*8+Math.min(s.combo-1,12))
  s.last=s.attempt={when:t,key,period:s.period,ok:true,power}
  return s.last
 }
 return s
}

const style=`
[data-page=ritmo] #shade {background:linear-gradient(100deg,#030812fc 4%,#051123ed 25%,#0710279c 36%,#070f1a00 56%),linear-gradient(0deg,#060c1b8f,transparent 20%)}
#ritmoGimnasio {position:absolute;inset:0;display:flex;align-items:center;padding:3vh 4.5vw;box-sizing:border-box;overflow:auto}
#ritmoGimnasio .notes {width:33vw;min-width:278px;max-height:100%;display:flex;flex-direction:column;gap:.72em}
#ritmoGimnasio .nav,#ritmoGimnasio .pads,#ritmoGimnasio .score {display:flex;align-items:center;gap:.6em}
#ritmoGimnasio .nav {justify-content:space-between}
#ritmoGimnasio .overline {color:var(--gold);margin:0}
#ritmoGimnasio h2 {font-size:2.48em;line-height:.97;letter-spacing:-.025em;font-style:italic;text-transform:uppercase}
#ritmoGimnasio p {margin:0;line-height:1.36;text-wrap:pretty}
#ritmoGimnasio small {display:block;color:#c4d4e9;font-size:.8em;text-transform:uppercase;letter-spacing:.043em}
#ritmoGimnasio .score {justify-content:space-between;font-style:italic}
#ritmoGimnasio .score b {font-size:1.76em;color:white;font-variant-numeric:tabular-nums}
#ritmoGimnasio .score .tally {color:var(--gold)}
#ritmoGimnasio .tip {min-height:3em;color:#edf4ff}
#ritmoGimnasio .meter {position:relative;overflow:hidden;height:3em;flex:none;background:linear-gradient(90deg,transparent,#1c355a99,#122449,transparent)}
#ritmoGimnasio .meter:before {content:"";position:absolute;inset:0 auto 0 50%;border-left:.13em solid var(--gold)}
#ritmoGimnasio .band {position:absolute;inset:0 auto 0 50%;transform:translateX(-50%);background:#ffda3926}
#ritmoGimnasio .meter i {position:absolute;top:50%;transform:translate(-50%,-50%);background:#c0d7f8;
 color:#061128;display:grid;place-items:center;border-radius:50%;font-size:1.1em;width:2em;height:2em}
#ritmoGimnasio .cue {font-size:1.44em;min-height:1.12em;color:var(--gold);font-style:italic}
#ritmoGimnasio .track {height:.32em;background:#8594b252;position:relative;flex:none}
#ritmoGimnasio .track span {display:block;background:var(--gold);height:100%}
#ritmoGimnasio .track b {position:absolute;top:-.23em;bottom:-.23em;width:.12em;background:white}
#ritmoGimnasio .pads {display:grid;grid-template-columns:repeat(auto-fit,minmax(42%,1fr))}
#ritmoGimnasio button {justify-content:center;min-height:2.4em;padding:.4em .8em;background:#142749cc;
 border:1px solid #7ea0ce73;font-size:1em;font-style:italic;touch-action:manipulation;transform:skewX(-6deg)}
#ritmoGimnasio .pads button {min-height:2.85em;white-space:normal;line-height:1.04}
#ritmoGimnasio .nav button {background:#030b1c88;border:0;font-size:.86em}
#ritmoGimnasio .pads .go,#ritmoGimnasio button[data-now="1"] {color:var(--night);background:var(--gold)}
#ritmoGimnasio button:hover,#ritmoGimnasio button:focus-visible {outline:2px solid white;outline-offset:2px}
#ritmoGimnasio .pads button:active {background:white;color:var(--night)}
#ritmoGimnasio .live {position:absolute;top:4vh;right:3vw;width:min(20vw,36vh);border:1px solid #98dcff8f;background:#03132b;overflow:hidden}
#ritmoGimnasio .live canvas {width:100%;height:auto;display:block}
#ritmoGimnasio .read {font:600 .77em/1.22 Arial,sans-serif;color:#92f4dc}
#ritmoGimnasio .read[data-away] {color:#ffd983}
#ritmoGimnasio [hidden] {display:none!important}
@media(max-aspect-ratio:1/1){
 [data-page=ritmo] #shade {background:linear-gradient(0deg,#030715 0%,#061127f9 41%,transparent 63%)}
 #ritmoGimnasio {padding:1em 6vw max(1em,env(safe-area-inset-bottom));align-items:end;font-size:clamp(14px,2.07dvh,21px)}
 #ritmoGimnasio .notes {width:100%;min-width:0;gap:.48em;display:grid;grid-template-columns:1fr auto}
 #ritmoGimnasio .notes>* {grid-column:1/-1}
 #ritmoGimnasio .nav {position:fixed;inset:1em auto auto 5vw}
 #ritmoGimnasio h2 {font-size:1.85em}
 #ritmoGimnasio .tip {min-height:0}
 #ritmoGimnasio .live {width:31vw;right:4vw;top:2vh}
 #ritmoGimnasio .meter {height:2.45em}
 #ritmoGimnasio .score b {font-size:1.35em}
}
@media(max-height:570px) and (orientation:landscape){
 #ritmoGimnasio {font-size:clamp(11px,3.22vh,16px);padding:2.3vh 4vw}
 #ritmoGimnasio .notes {gap:.34em;min-width:0;width:37vw}
 #ritmoGimnasio h2 {font-size:1.9em}
 #ritmoGimnasio .overline {display:none}
 #ritmoGimnasio .tip {min-height:0}
}
#ritmoGimnasio .sets {display:flex;gap:.28em;padding:.28em;background:#050c1cd4}
#ritmoGimnasio .sets button {flex:1 1 0;font-size:.86em;min-height:2.15em;border:none;background:transparent}
#ritmoGimnasio .sets [aria-pressed=true] {color:#ffd253;background:#1f3452;box-shadow:inset 0 -2px var(--gold)}
[data-page=ritmo]:has(.speedPlay) #shade {background:linear-gradient(#070e1e39,transparent 19%,transparent 64%,#060b147d)}
#ritmoGimnasio.speedPlay {display:block;padding:0;overflow:hidden;cursor:default;user-select:none}
#ritmoGimnasio.speedPlay .notes {display:contents}
#ritmoGimnasio.speedPlay .notes>:is(h2,.tip,.cue,.score,.track,.overline,.sets,.nav:last-child) {display:none}
#ritmoGimnasio.speedPlay .nav:first-child {position:absolute;inset:3.4% 2% auto;pointer-events:none}
#ritmoGimnasio.speedPlay .nav button {pointer-events:auto;min-height:2.45em;background:#070e20d3}
#ritmoGimnasio.speedPlay .meter {position:absolute;bottom:11.6%;left:50%;transform:translateX(-50%);width:min(53vw,63vh);height:2.5em}
#ritmoGimnasio.speedPlay .meter i {font-size:.97em}
#ritmoGimnasio.speedPlay .pads {position:absolute;bottom:3.2%;left:50%;width:min(32vw,44vh);transform:translateX(-50%)}
#ritmoGimnasio.speedPlay .pads button {min-height:2.25em;font-size:.93em;background:#091632d9}
#ritmoGimnasio.speedPlay .pads button[data-now="1"] {background:var(--gold)}
#ritmoGimnasio.speedPlay .live {width:min(17vw,28vh);top:auto;bottom:4%;right:2%}
#ritmoGimnasio.speedPlay .read {position:absolute;bottom:3.5%;left:50%;transform:translateX(-50%);background:#050b1adb;padding:.6em 1em;text-align:center;max-width:58vw}
#ritmoGimnasio.speedPlay #bagHud {width:min(74vw,105vh)}
#ritmoGimnasio.speedPlay #bagFeedback {max-width:28vw;line-height:1.15}
#ritmoGimnasio.speedPlay #bagCue {max-width:28vw}
#ritmoGimnasio.speedPlay .read[data-away] {top:48%;bottom:auto;background:#060e21ec;z-index:2}
@media(max-aspect-ratio:1/1){
 #ritmoGimnasio.speedPlay #bagHud {width:96vw;font-size:clamp(11px,3.2vw,18px)}
 #ritmoGimnasio.speedPlay #bagHud small {font-size:.76em;letter-spacing:.02em}
 #ritmoGimnasio.speedPlay .nav:first-child {inset:11% 3.4% auto;font-size:.89em}
 #ritmoGimnasio.speedPlay #bagCue {top:17%;max-width:58vw}
 #ritmoGimnasio.speedPlay #bagFeedback {top:24%;max-width:46vw}
 #ritmoGimnasio.speedPlay .live {width:27vw;top:17%;bottom:auto}
 #ritmoGimnasio.speedPlay .meter {width:90vw;bottom:13%}
 #ritmoGimnasio.speedPlay .pads {width:82vw;bottom:4%}
 #ritmoGimnasio.speedPlay .read {max-width:90vw;width:max-content;bottom:4%}
}
@media(max-height:490px) and (orientation:landscape){
 #ritmoGimnasio.speedPlay .meter {bottom:15%;width:44vw}
 #ritmoGimnasio.speedPlay .read {max-width:54vw}
}
`

// Mismo lienzo, cámara y control de tiempo que el resto del gimnasio.
// Sin cámara, la serie sigue disponible con botones o teclado.
export function abrirRitmo({modo,volver,lang=0,reduced=false,room,camera,box,free=false,
  play=()=>{},save=()=>{},mirror=true,unlock=()=>{}}){
 const bag=modo==='perita',tr=(es,en)=>lang?en:es
 const ui=document.createElement('section')
 ui.id='ritmoGimnasio'
 ui.setAttribute('aria-labelledby','ritmoNombre')
 const $=q=>ui.querySelector(q)
 const title=bag?tr('Pera de velocidad','Speed bag'):tr('Soga','Jump rope')
 const pads=bag?[['L','J · '+tr('Izq.','Left')],['R','K · '+tr('Der.','Right')]]:[['S',tr('Espacio · Saltar','Space · Jump')]]
 const stat=(id,label)=>'<div><small>'+label+'</small><b class="'+id+'"></b></div>'
 ui.innerHTML=`<style>${style}</style>
 <div class="notes">
   <div class="nav"><button class="exit">‹ ${tr('Volver','Back')}</button>
     <button class="pause" hidden>${tr('Pausa','Pause')} · P</button></div>
   <div class="overline">${tr('CLUB PULSO　 /　 GIMNASIO','CLUB PULSO　 /　 TRAINING')}</div>
   <h2 id="ritmoNombre">${title}</h2>
   ${bag?'<div class="sets"><button class="setsMode" aria-pressed="true">'+tr('Series de ritmo','Rhythm sets')+'</button><button class="freeMode" aria-pressed="false">'+tr('Práctica libre','Free training')+'</button></div>':''}
   <div class="score">${stat('stage',tr('Serie','Set'))}${stat('rate',tr('Por min','Per min'))}${stat('tally',tr('Aciertos','Hits'))}${stat('chain',tr('Racha','Streak'))}</div>
   <div class="track" aria-hidden="true"><span></span><b></b></div>
   <p class="tip"></p>
   <div class="meter" aria-hidden="true"><span class="band"></span><i></i><i></i><i></i></div>
   <div class="cue" role="status"></div>
   <div class="read" hidden></div>
   <div class="pads"><button class="go"></button><button class="source"></button>
     ${pads.map(([key,label])=>'<button hidden data-key="'+key+'">'+label+'</button>').join('')}
   </div>
   <div class="nav"><button class="calibrate" hidden>${tr('Recalibrar','Recalibrate')}</button>
     <button class="off" hidden>${tr('Apagar cámara','Turn camera off')}</button></div>
 </div>
   <div class="live" hidden></div>
  ${bag?`<div id="bagHud" hidden>
    ${stat('hitTotal',tr('Golpes','Hits'))}${stat('hitStreak',tr('Racha','Combo'))}
    <div class="bagClock"><small class="clockName"></small><b class="bagTime"></b></div>
    <div><small>${tr('Potencia','Power')}</small><b class="hitPower"></b><i id="bagMeter"></i></div>
    <div><small class="scoreTitle"></small><b class="hitScore"></b></div>
   </div>
   <div id="bagCue" hidden><small></small><b></b></div><div id="bagFeedback" hidden></div>`:''}`
 if(room)room.replaceChildren(ui)
 else document.body.append(ui)
 const go=$('.go'),pause=$('.pause'),buttons=[...ui.querySelectorAll('[data-key]')]
 const marks=[...ui.querySelectorAll('.meter i')],cue=$('.cue'),tip=$('.tip'),status=$('.read')
 const source=$('.source'),off=$('.off'),live=$('.live'),again=$('.calibrate')
 const track=new RitmoCorporal(modo)
 const labels={L:'J',R:'K',S:'↑'},hands={L:tr('Izq','L'),R:tr('Der','R'),S:'↑'}
 const texts={miss:tr('Se pasó','Missed'),early:tr('Un poco antes','Slightly early'),
  late:tr('Un poco tarde','Slightly late'),exact:tr('¡A tiempo!','On time!'),
  wrong:tr('Otra mano','Wrong hand'),extra:tr('Esperá la marca','Wait for the mark')}
 const set=(el,text)=>{if(el.textContent!==String(text))el.textContent=text}
 let s=bag&&free?peritaLibre():serieRitmo(modo,0),state='ready',origin=0,raf=0,closed=false,rebound=0
 let tracked=!!(camera?.stream&&camera.spatial),lastValid=0,frozen=0
 let resumeAt=0,armed=false
 let sourceUsed=false,tap=null,flight=null,tail=0
 const actor={modo,corporal:track,get state(){return state},get tracked(){return tracked},
  get tap(){return tap},get serie(){return s},get frame(){return s.time*60},get elapsed(){return s.free?s.seconds*60:this.frame},
  get speedShot(){return flight},get speedTime(){return Math.max(s.time,tail)},
  hanger:[0,2.64,.825],tick,close,toggle,key,command}
 function close(){
  if(closed)return
  closed=true;cancelAnimationFrame(raf)
  if(s.free&&s.hits)save(modo,s,tracked||sourceUsed)
  document.removeEventListener('visibilitychange',visibility)
  ui.remove()
  volver?.()
 }
 const visibility=()=>{if(document.hidden&&state==='running')toggle()}
 const explain=()=>tracked?bag?
  tr('Puños a la altura del pecho. Hacé un toque corto hacia adelante con la mano indicada y volvé. Dejá tres rebotes.',
    'Hold your fists near your chest. Tap forward with the indicated hand and return. Wait three rebounds.'):
  tr('Dejá espacio alrededor tuyo. Sin soga real, hacé saltitos en el lugar cuando la flecha llegue al centro.',
    'Leave room around you. Without a real rope, hop in place as each arrow reaches the center.'):
  bag?tr('Tocá J o K con la mano indicada al llegar al centro. Dejá tres rebotes entre golpes.',
    'Press J or K at the center mark. Wait three rebounds between hits.'):
   tr('Saltá con Espacio cuando la flecha llegue al centro. Mantené el ritmo toda la serie.',
    'Jump with Space as each arrow reaches the center. Keep the pace through the set.')
 function display(){
  const running=state==='running',paused=state==='paused',done=state==='done',align=state==='align'
  const success=s.hits>=s.goal,finished=success&&s.level===2
  if(bag){
   ui.classList.toggle('speedPlay',running)
   for(const e of ui.querySelectorAll('#bagHud,#bagCue,#bagFeedback'))e.hidden=!running
   $('.sets').hidden=state!=='ready'
   $('.setsMode').setAttribute('aria-pressed',String(!s.free))
   $('.freeMode').setAttribute('aria-pressed',String(!!s.free))
   for(const e of ui.querySelectorAll('.track,.score,.meter'))e.hidden=!!s.free
   set($('.clockName'),s.free?tr('Libre','Free'):tr('Serie ','Set ')+(s.level+1)+'/3')
   set($('.scoreTitle'),s.free?tr('Puntos','Points'):tr('Aciertos','Hits'))
   set($('#bagCue small'),s.free?title:title+' · '+s.bpm)
  }
  ui.dataset.state=state;ui.dataset.input=tracked?'webcam':'manual'
  pause.hidden=!running
  go.hidden=running||align
  source.hidden=!camera||running
  off.hidden=!camera||!camera.stream&&camera.status!=='request'||running
  again.hidden=!tracked||running||!camera?.stream||align
  status.hidden=!tracked
  buttons.forEach(b=>{b.hidden=!running||tracked})
  $('.stage').textContent=(s.level+1)+'/3'
  $('.rate').textContent=s.bpm
  $('.band').style.width=2*s.window/s.period*20+'%'
  $('.track b').style.left=100*s.goal/Math.max(1,s.count)+'%'
  go.textContent=paused?tr('Seguir','Resume'):done?
   (finished?tr('Volver a empezar','Start over'):success?tr('Siguiente serie','Next set'):tr('Reintentar','Retry')):
   tracked?tr('Empezar con webcam','Start with webcam'):tr('Empezar','Start')
  source.textContent=tracked?tr('Teclado o toque','Keys or touch'):tr('Usar webcam 3D','Use 3D webcam')
  tip.textContent=done?
   tr('Mejor racha de ','Best streak of ')+s.best+' · '+s.exact+tr(' al centro',' on target')+
    (s.hits?' · '+Math.round(1000*s.abs/s.hits)+tr(' ms de desvío medio',' ms average error'):'')+
    (s.wrong?' · '+s.wrong+tr(' de otra mano',' wrong hand'):'')+
    (s.extra?' · '+s.extra+tr(' de más',' extra'):''):explain()
  cue.textContent=done?(finished?tr('¡Completaste las tres series!','Three sets complete!'):
   success?tr('¡Serie superada!','Set complete!'):tr('Objetivo de ','Target of ')+s.goal+tr(' aciertos',' hits')):
   paused?tr('En pausa','Paused'):align?tr('Prepará la posición','Get in position'):
   tr('Objetivo de ','Target of ')+s.goal+tr(' aciertos',' hits')
  if(bag&&s.free){
   tip.textContent=tracked?tr('Usá toques cortos, alternando a tu ritmo. Volvé a guardia entre golpes.','Use short taps at your own pace. Return to guard between punches.'):
    tr('Alterná J y K, los botones en pantalla o los dos botones del mouse. El reloj arranca con el primer golpe.','Use J and K, touch controls or either mouse button. The clock starts on your first tap.')
   if(paused)cue.textContent=tr('En pausa · ','Paused · ')+s.hits+tr(' golpes · ',' hits · ')+s.score+' pts'
   else if(!align)cue.textContent=tr('Sin límite de tiempo','No time limit')
  }
  if(!running)(go.hidden?source:go).focus({preventScroll:true})
  else (tracked?pause:buttons[0]).focus({preventScroll:true})
  paint()
 }
 function paint(){
  const running=state==='running',demo=state==='ready'||state==='align'
  set($('.tally'),s.hits+'/'+s.count)
  set($('.chain'),s.combo)
  if(s.free){
   if(running)paintSpeed()
   return
  }
  $('.track span').style.width=100*s.hits/s.count+'%'
  const dt=s.due(s.index)-s.time,now=Math.abs(dt)<=s.window
  const names=tracked?hands:labels
  for(const [i,m] of marks.entries()){
   const j=s.index+i
   m.hidden=j>=s.count||!(demo||running)
   if(m.hidden)continue
   set(m,names[s.hand(j)])
   m.style.left=(50+20*(i+(demo||reduced?0:dt/s.period)))+'%'
   m.style.background=i===0&&(demo||now)?'#ffd12e':''
  }
  if(running){
   const recent=s.last&&s.time-s.last.when<Math.min(.36,s.period*.48)
   for(const b of buttons)b.dataset.now=Number(s.index<s.count&&s.hand(s.index)===b.dataset.key&&now)
   set(cue,frozen?tr('Reloj detenido','Clock stopped'):resumeAt>0?
    tr('Seguí en ','Resume in ')+Math.max(1,Math.ceil((resumeAt-performance.now())/600)):
    recent?texts[s.last.type]:s.index===s.count?tr('Fin de serie','Set over'):
    now?tr('¡Ahora!','Now!'):s.index===0?tr('Prepará','Get ready')+' · '+Math.ceil(dt/s.period):
     tr('Sigue','Next')+' · '+(bag?names[s.hand(s.index)]:tr('Salto','Jump')))
   if(bag)paintSpeed()
  }
 }
 function paintSpeed(){
  const seconds=Math.floor(s.free?s.seconds:s.time)
  const clock=[Math.floor(seconds/60),seconds%60].map(a=>String(a).padStart(2,'0')).join(':')
  set($('.hitTotal'),s.free?s.hits:s.hits+s.wrong+s.extra)
  set($('.hitStreak'),'×'+s.combo)
  set($('.bagTime'),clock)
  set($('.hitPower'),tap?Math.round(tap.power*100):'—')
  $('#bagMeter').style.transform='scaleX('+(tap?tap.power*Math.exp(-2.7*(s.time-tap.when)):0)+')'
  set($('.hitScore'),s.free?s.score:s.hits+'/'+s.count)
  set($('#bagCue b'),!s.free?cue.textContent:s.bpm&&s.combo?s.bpm+' '+tr('por min','per min'):tr('Práctica libre','Free practice'))
  const recent=tap&&s.time-tap.when<.5
  const feedback=frozen?tr('Reloj detenido','Clock stopped'):resumeAt?tr('Volvé a guardia','Back to guard'):
   s.free?!s.hits?tr('Tirá el primer golpe','Throw your first punch'):recent?(tap.key==='L'?tr('Izquierda','Left'):tr('Derecha','Right')):
   tr('Mejor racha · ','Best streak · ')+s.best:tr('Objetivo · ','Target · ')+s.goal
  set($('#bagFeedback'),feedback)
 }
 // Drain crossed contacts exactly once, even when a render frame was
 // skipped or a button was pressed between successive camera frames.
 // No audio is queued in wall time while the exercise can be paused.
 function soundPerita(time){
  if(!flight)return
  const cues=flight.contacts
  while(rebound<cues.length&&cues[rebound].at<=time+1e-9){
   const cue=cues[rebound++]
   play(cue.kind,cue.key==='L'?-1:1,cue.power,cue.index)
  }
 }
 function dispatch(key,stamp,power=1){
  if(state!=='running'||frozen||resumeAt)return
  const when=(stamp-origin)/1000
  if(bag&&tap&&when-tap.when<.135)return
  const result=s.press(when,key,power)
  if(!result&&!bag)return
  if(result)result.power=power*(result.ok?1:.7)
  // El guante y la pera deben responder también durante la preparación.
  if(bag){
   soundPerita(s.time)
   tap=result||{when,key,power:power*.76,period:s.period}
   flight=speedShot(tap,s.period,flight,s.time)
  }
  rebound=0
  sourceUsed ||= tracked
  if(!bag)play('rope',0,result.power)
 }
 function advance(t){
  s.advance((t-origin)/1000,tracked?.17:0)
  if(bag)soundPerita(s.time)
  else if(s.attempt&&!rebound&&s.time-s.attempt.when>.29){
   play('land',0,s.attempt.power);rebound++
  }
  if(s.done){
   state='done';save(modo,s,tracked||sourceUsed)
   armed=false;display()
  }
 }
 function begin(){
  if(state==='running')return
  unlock()
  if(state==='done'){
   if(!room&&flight)cancelAnimationFrame(raf)
   s=serieRitmo(modo,s.hits<s.goal?s.level:(s.level+1)%3)
   tail=rebound=0;sourceUsed=false;tap=flight=null
  }
  const t=performance.now()
  if(tracked&&(!track.base||t-lastValid>210)){
   state='align';track.reset()
  }else{
   state='running';resumeAt=tracked&&s.time>0?t+1200:0
   origin=(resumeAt||t)-1000*s.time
   frozen=0
   track.restart()
  }
  armed=false
  display()
  if(!room)raf=requestAnimationFrame(tick)
 }
 function toggle(){
  if(state==='paused'){begin();return}
  if(state!=='running')return
  cancelAnimationFrame(raf)
  if(!frozen&&!resumeAt)advance(performance.now())
  if(!s.done){state='paused';armed=false;display()}
 }
 function manual(){
  tracked=false;frozen=resumeAt=0
  if(state==='align')state=s.time?'paused':'ready'
  track.reset();live.hidden=true
  display()
 }
 function activate(){
  unlock()
  if(tracked){manual();return}
  if(!camera)return
  if(!camera.spatial)camera.switchMode()
  if(!camera.stream&&camera.status!=='request')camera.start().catch(()=>{})
  tracked=true;track.reset()
  begin()
 }
 function halt(){
  camera.stop()
  manual()
 }
 function guide(msg,lost=false){
  set(status,msg)
  status.toggleAttribute('data-away',lost)
 }
 function webcam(t){
  const align=state==='align'
  live.hidden=!camera.stream||!mirror&&state==='running'&&!frozen
  if(!live.hidden&&camera.preview.parentNode!==live)live.append(camera.preview)
  if(camera.status==='off'||camera.status==='error'){
   const failed=camera.status==='error'
   if(align||state==='running')state=s.time?'paused':'ready'
   manual()
   if(failed){
    status.hidden=false;guide(camera.error,true)
    source.textContent=tr('Reconectar webcam','Reconnect webcam')
   }
   return false
  }
  off.hidden=state==='running'
  const reading=camera.status==='ready'?track.sample(box,t,camera.sensitivity):{}
  const ok=reading.valid&&reading.ready
  if(!ok){
   const help=bag?tr('Mostrá la cara, los codos y los puños.','Show your face, elbows and fists.'):
    tr('Mostrá la cara, los hombros y la cintura.','Show your face, shoulders and waist.')
   const text=camera.status==='request'?tr('Permití el acceso a la cámara.','Allow access to the camera.'):
    camera.status!=='ready'?camera.poseStatus:!reading.valid?help:
    reading.lower?tr('Bajá las manos a la guardia','Lower both hands to your guard'):
    tr('Quedate quieto un instante · ','Hold still for a moment · ')+Math.round(100*track.progress)+'%'
   guide(text,true)
   if(state==='running'&&!frozen){frozen=t;track.restart()}
   if(state==='running'&&t-lastValid>3100)toggle()
   return false
  }
  lastValid=t
  if(align){begin();return false}
  if(frozen&&state==='running'){
   if(t-frozen>270)resumeAt=t+1200
   origin=(resumeAt||t)-1000*s.time
   frozen=0;track.restart()
   return false
  }
  if(track.prev&&!track.prev.high)armed=true
  if(track.held>1080&&armed){
   armed=false
   if(state==='running')toggle()
   else begin()
   return false
  }
  if(state==='running'&&resumeAt){
   if(t<resumeAt){guide(tr('Volvé al ritmo','Get back in rhythm'));return false}
   resumeAt=0;track.restart();origin=t-1000*s.time
  }
  const still=state!=='running'
  const action=still?tr('seguir','continue'):tr('pausar','pause')
  const hint=track.held>190?Math.min(100,Math.round(track.held/10.8))+'% · '+action:
   tr('Webcam 3D · Ambas manos sobre la cabeza para ','3D webcam · Raise both hands overhead to ')+action
  guide(hint)
  if(!still&&reading.event&&t-reading.event.t<245){
   const {key,t:stamp,power}=reading.event
   dispatch(key,stamp,power)
  }
  return true
 }
 function tick(){
  if(closed)return
  const t=performance.now(),ok=!tracked||webcam(t)
  if(state==='running'&&ok)advance(t)
  if(state==='running')paint()
  // The last correct tap can be late within the scoring window. Let
  // its swing and the third board hit finish behind the results without
  // extending the series or re-opening the controls.
  let settling=false
  if(state==='done'&&flight){
   const end=flight.contact+flight.period*3.5
   tail=Math.min(end,Math.max(s.time,(t-origin)/1000))
   soundPerita(tail)
   settling=tail<end
  }
  if(!room&&(state==='running'||settling))raf=requestAnimationFrame(tick)
 }
 function command(code){
  if(code==='disconnected')return state==='running'&&toggle()
  if(code==='back')return close()
  if(code==='pause')return toggle()
  const items=[...ui.querySelectorAll('button:not([hidden])')]
  if(code==='ok')return document.activeElement?.closest('#ritmoGimnasio button')?.click()
  if(items.length){
   const n=items.indexOf(document.activeElement)+(code==='left'||code==='up'?-1:1)
   items[(n+items.length)%items.length].focus()
  }
 }
 function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab')return
  const k=bag?({KeyJ:'L',KeyK:'R',ArrowLeft:'L',ArrowRight:'R'})[e.code]:e.code==='Space'?'S':null
  if(e.code==='Escape'||e.code==='Backspace'){e.preventDefault();if(!e.repeat)close()}
  else if(k&&state==='running'){
   e.preventDefault()
   if(!tracked&&!e.repeat)dispatch(k,performance.now())
  }else if(e.code==='KeyP'){
   e.preventDefault();if(!e.repeat)toggle()
  }else if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code)){
   e.preventDefault();if(!e.repeat)command(e.code.slice(5).toLowerCase())
  }else if(e.repeat)e.preventDefault()
 }
 ui.addEventListener('keydown',e=>{e.stopPropagation();key(e)})
 for(const kind of ['keyup','click','pointerdown','pointerup'])ui.addEventListener(kind,e=>e.stopPropagation())
 for(const b of buttons){
  b.onpointerdown=e=>{if(e.button===0&&!tracked)dispatch(b.dataset.key,performance.now())}
  b.onclick=e=>{if(!e.detail&&!tracked)dispatch(b.dataset.key,performance.now())}
 }
 if(bag){
  const choose=free=>{
   if(state!=='ready')return
   s=free?peritaLibre():serieRitmo(modo,0)
   tap=flight=null;tail=rebound=0;display()
  }
  $('.setsMode').onclick=()=>choose(false)
  $('.freeMode').onclick=()=>choose(true)
  ui.addEventListener('contextmenu',e=>e.preventDefault())
  ui.addEventListener('pointerdown',e=>{
   if(tracked||state!=='running'||e.target.closest('button')||![0,2].includes(e.button))return
   const right=e.pointerType==='mouse'?e.button===2:e.clientX>innerWidth*.5
   e.preventDefault()
   dispatch(right?'R':'L',performance.now())
  })
 }
 go.onclick=begin;pause.onclick=toggle;$('.exit').onclick=close;source.onclick=activate
 off.onclick=halt
 again.onclick=()=>{camera.calibrate();track.reset();begin()}
 document.addEventListener('visibilitychange',visibility)
 display()
 return actor
}
