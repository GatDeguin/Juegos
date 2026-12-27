import {bayTilt} from './approach.js'
import * as T from 'three'
import {finishSurface} from './finishes.js'
import {discharge,plume,fracture} from './damage.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sites,sequence,fuse,rail,slot,plug,crack,check,sampleSeam,clamp,mix} from './game.js'
export const v=(...a)=>new T.Vector3(...a)
export const metal=(color,metalness=.4,roughness=.44,opt={})=>new T.MeshStandardMaterial({color,roughness,metalness,...opt})
export const lit=color=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(2.6),toneMapped:false})
export const silver=metal(0xb6c0cc,.7,.32), ivory=metal(0xebe7d7,.24,.55), dark=metal(0x18202a,.34,.49),black=metal(0x060a0f,.22,.59),steel=metal(0x505b67,.73,.3),gold=metal(0xf79a27,.54,.32),orange=metal(0xff5412,.22)
const mint=lit(0x62ffbe),red=lit(0xff571d),marker=lit(0xffba4a)
for(const m of [silver,ivory,steel,gold])finishSurface(m)
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g
}
export function add(parent,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);m.castShadow=m.receiveShadow=true;return m
}
export const box=(g,m,x,y,z,w,h,d,r=0)=>add(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
export function rod(g,m,a,b,r,n=12,r2=r){
 const start=v(...a),end=v(...b),dir=end.clone().sub(start)
 const part=add(g,new T.CylinderGeometry(r2,r,dir.length(),n),m)
 part.position.lerpVectors(start,end,.5);part.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return part
}
export const disk=(g,m,x,y,z,r,d,n=32)=>rod(g,m,[x,y,z-d/2],[x,y,z+d/2],r,n)
export const ring=(g,m,x,y,z,r,d)=>add(g,new T.TorusGeometry(r,d,8,40),m,x,y,z)
const pipe=(g,m,pts,r,n=22)=>add(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>v(...a))),n,r,9,false),m)
export function batch(g){
 const bins=new Map()
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert()
 g.traverse(o=>{
  if(!o.isMesh)return
  let geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!bins.has(o.material))bins.set(o.material,[])
  bins.get(o.material).push(geo)
 })
 g.clear()
 bins.forEach((list,material)=>add(g,mergeGeometries(list),material))
}
export function surface(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d');paint(c,w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}
function plate(i){
 const map=surface(1536,864,(c,w,h)=>{
  c.fillStyle=['#414b53','#52616b','#323b46','#8c99a4'][i];c.fillRect(0,0,w,h)
  for(let j=0;j<57000;j++){
   c.fillStyle=j%2?'#14182120':'#fff2';c.fillRect(Math.random()*w,Math.random()*h,Math.random()*3,.8)
  }
  const x=a=>w*(.5+a/1.18),y=a=>h*(.5-a/.66)
  function text(t,a,b,size=32,color='white',align='center'){
   c.fillStyle=color;c.font='bold '+size+'px Consolas, monospace';c.textAlign=align;c.textBaseline='middle';c.fillText(t,x(a),y(b))
  }
  c.fillStyle='#101923';c.fillRect(0,0,w,88);c.fillRect(0,h-70,w,70)
  text(['EPS  /  SOLAR ARRAY','EATCS  /  COOLANT','S-BAND  /  DATA LINK','MLI  /  HULL BREACH'][i],-.49,.294,37,'#fff','left')
  text('ISS    '+sites[i].zone.toUpperCase(),.49,.294,29,'#cdd5d8','right')
  text('EVA   //   0'+(i+1),-.49,-.304,24,'#f7c15b','left')
  text('P/N  0127-43   REV. B',.45,-.304,22,'#dce9eb','right')
  for(let k=0;k<43;k++)c.fillRect(x(-.077)+k*5,h-49,1+((k*7)%4),28)
  if(i===0) for(let j=0;j<3;j++){
   const a=fuse(j)[0]
   text('ABC'[j],a,.19,66)
   text('RESET',a,-.223,24)
   for(let k=0;k<13;k++){
    c.fillStyle='#b9c4c8';c.fillRect(x(a+.094),y(.075)-4+k*21,k%3===0?25:11,3)
   }
  }
  if(i===1) for(let j=0;j<2;j++){
   const [a,b]=rail(j)
   text(j?'B':'A',j?-.451:.451,b,52)
   text(j?'RETURN':'SUPPLY',j?-.26:.26,b,23)
   c.fillStyle='#13212a';c.fillRect(x(-.41),y(b)-26,x(.41)-x(-.41),52)
   for(let k=-20;k<=20;k++){
    c.fillStyle='#e2e8ea';c.fillRect(x(k*.02)-2,y(b)-36,4,k%5===0?-38:-18)
   }
   c.fillStyle='#46ffac';c.fillRect(x(a)-65,y(b)-90,130,152)
  }
  if(i===2)for(let j=0;j<3;j++)for(const side of [-1,1]){
   const [a,b]=(side<0?slot:plug)(j)
   text(String(j+1),a+.117*side,b,49)
   c.fillStyle='#9eb4bd66';c.fillRect(x(a*.45)-48,y(b),96,1)
  }
  if(i===3){
   text('TEST',.445,-.088,24,'#152937')
   for(let k=-4;k<=4;k++)for(let s of [-1,1]){
    c.fillStyle='#314150';c.fillRect(x(k*.1)-12,y(.213*s),24,2);c.fillRect(x(k*.1),y(.213*s)-12,2,24)
   }
  }
 })
 return finishSurface(metal(0xffffff,.22,.62,{map,emissiveMap:map,emissive:0x555962,emissiveIntensity:.5}),'panel')
}
function frame(g,index){
 const s=sites[index],fix=group(g)
 const anchor=g.worldToLocal(v(...s.anchor)).toArray()
 const a=[clamp(anchor[0],-.48,.48),-1.09,-.41]
 rod(fix,steel,a,anchor,.115)
 rod(fix,silver,a,[a[0],-.48,-.35],.087)
 disk(fix,steel,...a,.17,.25)
 for(const sign of [-1,1]){
  const start=[.44*sign,-.22,-.25]
  rod(fix,steel,start,a,.063);rod(fix,silver,[.48*sign,.21,-.24],a,.044)
  for(let k=0;k<4;k++){
   const p=(t)=>start.map((b,i)=>mix(b,a[i],t))
   rod(fix,gold,p(.18+k*.18),p(.195+k*.18),.069)
  }
  pipe(fix,kColor(sign),[[sign*.41,0,-.22],[sign*.74,-.33,-.36],[sign*.47,-.67,-.7],a],.032)
 }
 function kColor(s){return s===1?black:orange}
 box(fix,steel,0,0,-.183,1.28,.75,.268,.044)
 box(fix,ivory,0,0,-.107,1.29,.766,.15,.025)
 box(fix,black,0,0,-.036,1.213,.696,.052,.019)
 box(fix,silver,0,0,-.021,1.195,.678,.023,.009)
 const skin=plate(index)
 add(fix,new T.PlaneGeometry(1.18,.66),skin,0,0,0)
 for(const s of [-1,1]){
  const x=s*.623
  for(let k=0;k<10;k++)box(fix,steel,x,-.146+k*.032,-.033,.025,.014,.018)
  for(const u of [-1,1]){
   box(fix,steel,s*.654,u*.256,-.121,.15,.083,.11,.018)
   disk(fix,black,s*.692,u*.256,-.047,.033,.06)
   disk(fix,silver,s*.692,u*.256,-.01,.023,.02,6)
   for(const a of [.53,.615,.24]){
    const b=a===.53?.297:.356
    disk(fix,steel,s*a,u*b,-.008,.0135,.027,6)
    disk(fix,black,s*a,u*b,.007,.006,.005,6)
   }
  }
  pipe(fix,gold,[[s*.672,-.25,-.118],[s*.761,-.238,-.078],[s*.783,-.185,-.038],[s*.783,.185,-.038],[s*.761,.238,-.078],[s*.672,.25,-.118]],.022)
  for(let k=0;k<4;k++)box(fix,black,s*.783,.137-k*.014,-.039,.043,.007,.043,.003)
  for(let k=0;k<7;k++)box(fix,black,s*(.312+k*.027),.356,-.029,.015,.028,.003).rotation.z=.43
 }
 for(let k=-1;k<2;k++){
  box(fix,steel,k*.355,.402,-.122,.185,.066,.127,.01)
  box(fix,dark,k*.355,.416,-.056,.158,.039,.03,.006)
  box(fix,lit(0xc4ecff),k*.355,.41,-.04,.133,.013,.01)
 }
 batch(fix)
 const light=new T.PointLight(0xd5efff,1.25,2.5,1.3)
 light.position.set(-.26,.37,.8);g.add(light)
 return {light,skin,chassis:fix}
}
// Reuse the braid's topology. Only positions and normals change as it flexes.
function lead(g,col,a,i,links){
 const start=v(...a,.069),bridge=v(),knee=v(),head=v()
 const shape=new T.CatmullRomCurve3([start,knee,bridge,head])
 const make=()=>Array.from({length:15},()=>v())
 const braid=make(),prev=make(),guide=make(),delta=v()
 const path=new T.CatmullRomCurve3(braid)
 // The socket pays out cable. A weak bending force restores its coiled
 // shape and the length constraints transfer pulls along the braid.
 function solve(h){
  const last=braid.length-1
  for(let j=1;j<last;j++){
   const p=braid[j]
   delta.subVectors(p,prev[j]).multiplyScalar(.944)
   prev[j].copy(p)
   p.add(delta).lerp(guide[j],90*h*h)
  }
  braid[0].copy(start);braid[last].copy(head)
  for(let pass=0;pass<8;pass++){
   for(let k=0;k<last;k++){
    const j=pass%2?k:last-1-k
    const a=braid[j],b=braid[j+1]
    delta.subVectors(b,a)
    const length=delta.length()
    const rest=guide[j].distanceTo(guide[j+1])
    const pull=(1-rest/Math.max(length,.00001))*(j&&j+1<last?.5:1)
    if(j)a.addScaledVector(delta,pull)
    if(j+1<last)b.addScaledVector(delta,-pull)
   }
   for(let j=1;j<last;j++)braid[j].z=Math.max(.059,braid[j].z)
  }
 }
 const line=Array.from({length:8},()=>v())
 links.push({line,col})
 const geo=new T.TubeGeometry(new T.LineCurve3(start,v(...a,.21)),28,.015,10)
 const mesh=add(g,geo,col);mesh.frustumCulled=false
 const {position,normal}=geo.attributes
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
 const t=v(),p=v(),up=v(),u=v(),n=v()
 let lastTime=-1,sleepAt=0
 return (x,y,z,time)=>{
  const fresh=lastTime<0||time<lastTime
  if(fresh||head.x!==x||head.y!==y||head.z!==z+.116)sleepAt=time+1.3
  else if(time>sleepAt){lastTime=time;return}
  const span=Math.hypot(x-a[0],y-a[1]),free=clamp(1-span*1.55)
  knee.set(a[0]+.101+.054*free,a[1]+.042*free-.03,.134)
  bridge.set((a[0]+x)*.5+.121*free,(a[1]+y)*.5-.046-.007*free,.142+i*.026)
  head.set(x,y,z+.116)
  for(let j=0;j<15;j++){
   shape.getPoint(j/14,guide[j])
   if(fresh){braid[j].copy(guide[j]);prev[j].copy(guide[j])}
  }
  const count=fresh?0:Math.min(12,Math.round((time-lastTime)*120))
  lastTime=time
  for(let j=0;j<count;j++)solve(1/120)
  for(let k=0;k<8;k++)line[k].copy(braid[k*2])
  up.set(0,1,0)
  for(let j=0;j<=28;j++){
   path.getPoint(j/28,p);path.getTangent(j/28,t)
   u.crossVectors(t,up).normalize();up.crossVectors(u,t).normalize()
   for(let k=0;k<=10;k++){
    const angle=-k*Math.PI/5,id=j*11+k
    n.copy(up).multiplyScalar(Math.cos(angle)).addScaledVector(u,Math.sin(angle))
    normal.setXYZ(id,n.x,n.y,n.z)
    position.setXYZ(id,p.x+.015*n.x,p.y+.015*n.y,p.z+.015*n.z)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 }
}
export function makeBay(scene,index){
 const s=sites[index],g=group(scene,...s.pos)
 g.rotation.set(bayTilt[index],s.yaw,0,'YXZ');g.updateMatrixWorld()
 const {light,skin,chassis}=frame(g,index)
 const fix=group(g),updates=[],links=[],knobs=[]
 const led=(x,y,i)=>{
  disk(fix,black,x,y,.01,.022,.021)
  const l=disk(g,red,x,y,.022,.014,.009)
  updates.push(q=>l.material=q.step>i?mint:q.step===i?marker:red)
 }
 if(index===0)for(let i=0;i<3;i++){
   const [x,y]=fuse(i)
   updates.push(discharge(g,x,y,i))
   box(fix,silver,x,y,0,.173,.297,.037,.018)
   box(fix,black,x,y,.019,.153,.274,.032,.013)
   for(let j=-4;j<=4;j++)box(fix,steel,x,y+j*.026,.036,.11,.01,.015)
   for(const side of [-1,1]){
    const u=x+side*.048,z=y+.052-.026*side
    box(fix,gold,u,z,.044,.024,.012,.007,.003)
    disk(fix,silver,u,z,.048,.004,.004,8)
   }
   const key=group(g,x,y,.042)
   knobs.push(key)
   box(key,dark,0,0,0,.14,.089,.066,.014)
   box(key,orange,0,0,.023,.127,.066,.058,.009)
   for(let k=-2;k<=2;k++)box(key,black,k*.018,0,.053,.006,.043,.003)
   led(x-.117,.197,sequence.indexOf(i))
   updates.push(q=>key.position.y=y+mix(-.073,.073,q.jobs[sequence.indexOf(i)]))
 }
 if(index===1)for(let i=0;i<2;i++){
   const [x,y]=rail(i)
   box(fix,black,0,y,.005,.856,.033,.022,.01)
   for(const s of [-1,1])box(fix,mint,x+s*.05,y,.014,.006,.106,.009)
   const valve=group(g)
   knobs.push(valve)
   disk(valve,black,0,0,.023,.073,.042)
   disk(valve,silver,0,0,.05,.061,.042,14)
   disk(valve,orange,0,0,.074,.053,.021,14)
   box(valve,dark,0,0,.093,.014,.081,.026,.004)
   led(i?-.36:.36,y,i)
   updates.push(q=>{
    valve.position.set(q.step>i?x:q.handle(i)[0],y,0)
    valve.rotation.z=q.jobs[i]*4.1
   })
 }
 if(index===2)for(let i=0;i<3;i++){
  const a=slot(i),b=plug(i),col=metal([0xff652d,0x24acff,0xffd343][i],.2,.47)
  for(const [x,y] of [a,b]){
    disk(fix,silver,x,y,.009,.075,.025,12)
    disk(fix,black,x,y,.031,.063,.037,16)
    ring(fix,col,x,y,.052,.056,.008)
    for(let k=0;k<6;k++)disk(fix,gold,x+.031*Math.cos(k*1.047),y+.031*Math.sin(k*1.047),.037,.006,.03,7)
  }
  led(b[0]-.107,b[1],i)
  const connector=group(g)
  knobs.push(connector)
  disk(connector,col,0,0,.075,.047,.056,18)
  disk(connector,steel,0,0,.106,.033,.017,12)
  for(let k=0;k<3;k++)ring(connector,k===1?silver:black,0,0,.061+k*.016,.047,.0034)
  for(let k=0;k<10;k++){
   const r=k*Math.PI/5
   box(connector,steel,.048*Math.sin(r),.048*Math.cos(r),.084,.009,.006,.035).rotation.z=-r
  }
  batch(connector)
  const flex=lead(g,col,a,i,links)
  updates.push(q=>{
   const active=q.phase==='work'&&q.grab&&i===q.step
   const end=q.step>i?b:active&&q.cableEnd?q.cableEnd:a
   const lift=active?.068*(1-q.fraction):0
   connector.position.set(...end,lift)
   flex(...end,lift,q.elapsed)
  })
 }
 if(index===3){
  const pts=crack.map(a=>v(...a,.005))
  const seam=new T.CatmullRomCurve3(pts,false,'catmullrom',.2)
  const close=fracture(g,skin)
  // Sample in the same parameter space as sampleSeam so the visible repair
  // does not run past the arc on the short parts of the crack.
  const rings=320,radial=10
  const skinPath=(sealed)=>{
   const geo=new T.TubeGeometry(seam,rings,.01,radial)
   const pos=geo.attributes.position,tan=v(),side=v(),center=v()
   for(let j=0;j<=rings;j++){
    const u=j/rings
    center.set(...sampleSeam(u),.003)
    tan.set(...sampleSeam(u+.004),0).sub(v(...sampleSeam(u-.004),0)).normalize()
    side.set(-tan.y,tan.x,0)
    const chip=Math.sin(78*u)*.41+Math.sin(523*u)*.32+Math.cos(161*u)*.27
    const width=sealed?.013+.0014*Math.cos(2.14*j)+.001*chip:.0075+.0045*chip
    center.addScaledVector(side,.0018*chip)
    for(let k=0;k<=radial;k++){
     const a=k*2*Math.PI/radial,d=width*Math.cos(a)
     pos.setXYZ(j*(radial+1)+k,center.x+side.x*d,center.y+side.y*d,.002-width*(sealed?.55:1)*Math.sin(a))
    }
   }
   geo.computeVertexNormals()
   return geo
  }
  add(fix,skinPath(false),black)
  const weld=add(g,skinPath(true),finishSurface(metal(0x999797,.61,.58)),0,0,.004)
  const heat=add(g,new T.SphereGeometry(.023,12,12),marker)
  const arc=group(g)
  const halo=surface(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'white');grad.addColorStop(.1,'#bdfffff8');grad.addColorStop(.38,'#52caf684');grad.addColorStop(1,'#378bff00')
    c.fillStyle=grad;c.fillRect(0,0,128,128)
  })
  const glow=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false}))
  glow.scale.setScalar(.22);arc.add(glow)
  const sparkLight=new T.PointLight(0x64dcff,0,.43,2)
  g.add(sparkLight)
  const emit=plume(arc)
  disk(fix,black,...check,.008,.062,.023)
  const test=disk(g,orange,...check,.028,.05,.036)
  led(.335,-.179,1)
  updates.push(q=>{
   close(q.jobs[0])
   weld.geometry.setDrawRange(0,Math.floor(q.jobs[0]*rings)*radial*6)
   heat.position.set(...sampleSeam(q.jobs[0]),.036);heat.visible=q.step===0
   arc.visible=heat.visible&&q.working
   sparkLight.intensity=arc.visible?.043+.008*Math.sin(q.elapsed*177):0
   if(arc.visible){
    arc.position.copy(heat.position);arc.position.z+=.01
    sparkLight.position.copy(arc.position);sparkLight.position.z+=.028
    emit(q.elapsed)
   }
   test.material=q.step>1?mint:orange
  })
 }
 batch(fix)
 return {g,light,structure:[chassis,fix],knobs,links,update(q){updates.forEach(fn=>fn(q))}}
}
