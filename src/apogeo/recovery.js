import * as T from 'three'
import {v,group,add,box,rod,ring,disk,metal,lit,surface,batch,silver,steel,black,dark,ivory} from './hardware.js'
import {finishSurface} from './finishes.js'

// Pinned signal pennant. Verlet integration, structural and shear constraints.
function pennant(parent){
 const cols=24,rows=7,width=.87,height=.27
 const geom=new T.PlaneGeometry(width,height,cols,rows).translate(width/2,-height/2,0)
 const attr=geom.attributes.position,now=[],prev=[],links=[]
 attr.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<attr.count;i++){
  const p=v().fromBufferAttribute(attr,i)
  now.push(p);prev.push(p.clone())
  const x=i%(cols+1),y=Math.floor(i/(cols+1))
  const link=j=>links.push([i,j,p.distanceTo(now[j])])
  if(x)link(i-1)
  if(y)link(i-cols-1)
  if(x&&y)link(i-cols-2)
  if(x<cols&&y)link(i-cols)
 }
 const cloth=finishSurface(metal(0xff4811,.015,.76,{side:T.DoubleSide}),'fabric')
 const knit=cloth.onBeforeCompile
 cloth.customProgramCacheKey=()=>'pennant'
 cloth.onBeforeCompile=shader=>{
  knit(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   #if NUM_DIR_LIGHTS > 0
    float backlight=max(0.,-dot(normal,directionalLights[0].direction));
    outgoingLight+=vec3(.43,.104,.018)*backlight*directionalLights[0].color;
   #endif
   #include <opaque_fragment>`)
 }
 const flag=add(parent,geom,cloth,.68,3.57,.2);flag.frustumCulled=false
 let carry=0
 const step=1/90,f=v(),vel=v()
 function integrate(t){
  for(let i=0;i<now.length;i++){
   if(i%(cols+1)===0)continue
   const p=now[i],q=prev[i]
   vel.subVectors(p,q).multiplyScalar(.971);q.copy(p)
   const gust=Math.sin(t*5+p.y*6)
   f.set(21+8*gust,-6.7+Math.sin(p.x*13-t*8)*6.6,31*Math.sin(p.x*12-t*10+p.y*4)+12*Math.sin(t*16+p.y*13))
   p.add(vel).addScaledVector(f,step**2)
  }
  for(let pass=0;pass<5;pass++)for(const [i,j,len] of links){
   f.subVectors(now[j],now[i])
   f.multiplyScalar(.5*(1-len/Math.max(.0001,f.length())))
   if(i%(cols+1))now[i].add(f)
   if(j%(cols+1))now[j].sub(f)
  }
 }
 return (t,dt)=>{
  carry+=Math.min(.066,dt)
  while(carry>=step){integrate(t-carry);carry-=step}
  for(let i=0;i<now.length;i++){
   const p=now[i],fold=Math.min(1,4*p.x)*(.012+.011*Math.cos(25*p.y))
   attr.setXYZ(i,p.x,p.y,p.z+fold*Math.sin(p.x*19-11*t-7*p.y))
  }
  attr.needsUpdate=true;geom.computeVertexNormals()
 }
}

export function recovery(scene){
 const body=group(scene),shell=group(body)
 const tube=finishSurface(metal(0xbd4119,.037,.61),'fabric')
 const glass=metal(0x081827,.86,.095,{envMapIntensity:1.8})
 const skinMap=surface(2048,512,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#dddace');grad.addColorStop(.59,'#f4f2e7');grad.addColorStop(.86,'#a5a19b');grad.addColorStop(1,'#272327')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  for(let k=0;k<5000;k++){
   const x=Math.random()*w,y=Math.random()*h
   c.fillStyle='rgba(72,44,26,.045)';c.fillRect(x,y,1+5*Math.random(),Math.random()*50)
   c.fillStyle='rgba(40,27,21,.075)';c.fillRect(x,h,Math.random()*8,-156*Math.random()**3)
  }
  for(let x=0;x<w;x+=64){
   c.fillStyle='#2328328c';c.fillRect(x,0,1,h)
   for(let y=5;y<h;y+=23)c.fillRect(x+3,y,2,2)
  }
  for(let y of [51,275,412]){
   c.fillStyle='#46444099';c.fillRect(0,y,w,2)
   c.fillStyle='#fff9';c.fillRect(0,y+2,w,1)
  }
  for(let n=0;n<16;n++){
   const x=n*128+15;c.fillStyle='#343438';c.font='bold 10px Consolas';c.fillText('RCS / '+(n+1).toString().padStart(2,'0'),x,38)
   c.fillStyle='#bc3b16';c.fillRect(x,14,13,9)
  }
 })
 const skin=finishSurface(metal(0xffffff,.13,.61,{map:skinMap}),'panel')
 const hull=(a,b,r,s,m)=>rod(shell,m,[0,a,0],[0,b,0],r,96,s)
 hull(-.55,.03,1.63,2.03,black);hull(.03,.53,2.03,1.99,dark)
 hull(.44,2.59,2.02,1.04,skin)
 for(const [y,r,h,m] of [[.42,2.038,.06,steel],[.51,2.015,.055,black],[2.56,1.067,.07,black],[2.63,1.025,.075,silver],[2.705,.96,.06,dark],[2.765,.84,.15,ivory],[2.916,.8,.037,steel],[2.96,.57,.044,black]]){
  hull(y,y+h,r,r-.012,m)
 }
 function mount(az,y,dist=0){
  const frame=group(shell);frame.rotation.y=az
  const o=group(frame,0,y,2.02-(y-.44)*.456+dist)
  o.rotation.x=-.428
  return o
 }
 const label=surface(512,145,c=>{
   c.fillStyle='#171e28';c.font='900 94px Arial';c.textAlign='center'
   c.fillText('APOGEO',256,92)
   c.font='bold 26px Consolas';c.fillText('R E T O R N O    /    0 4',256,130)
   c.fillStyle='#d3411b';c.fillRect(44,5,424,7)
 })
 const print=metal(0xffffff,.16,.65,{map:label,alphaTest:.45})
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2
  const name=mount(a,.98,.018)
  add(name,new T.PlaneGeometry(1.02,.304),print)
  const win=mount(a,1.855,.004)
  box(win,black,0,0,0,.89,.62,.16,.077)
  box(win,steel,0,0,.065,.814,.549,.111,.052)
  box(win,black,0,0,.118,.713,.447,.074,.036)
  box(win,glass,0,0,.156,.611,.344,.031,.015)
  for(let s of [-1,1])for(let j=-2;j<=2;j++)disk(win,silver,j*.171,s*.242,.126,.011,.012,8)
  const hatch=mount(a+.795,1.358,.006)
  for(const [r,d,m] of [[.591,-.047,steel],[.55,.034,black],[.521,.065,ivory],[.25,.11,dark],[.215,.138,glass]])disk(hatch,m,0,0,d,r,.072,48)
  for(let j=0;j<16;j++)disk(hatch,steel,.48*Math.cos(j*.393),.48*Math.sin(j*.393),.11,.018,.021,6)
  box(hatch,steel,0,-.358,.116,.41,.092,.054,.012)
  box(hatch,tube,0,-.36,.158,.24,.048,.046,.012)
  for(let sign of [-1,1]){
   const pack=mount(a+.538*sign,2.281,.025)
   box(pack,black,0,0,0,.24,.156,.118,.029)
   for(let j of [-1,1])disk(pack,steel,.057*j,0,.055,.042,.037,12)
   const handle=mount(a+.411*sign,1.176,.025)
   for(let j of [-1,1])box(handle,steel,0,.192*j,0,.09,.079,.128,.02)
   rod(handle,tube,[0,-.201,.08],[0,.201,.08],.026)
  }
 }
 const inflatable=new T.TorusGeometry(2.17,.277,36,288)
 const pos=inflatable.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),a=Math.atan2(y,x)
  const r=1-.111*Math.pow(Math.abs(Math.cos(12*a)),12)+.036*Math.sin(7*a)+.021*Math.cos(93*a+pos.getZ(i)*15+2*Math.sin(a*12))
  pos.setXYZ(i,x*r+2.17*(1-r)*Math.cos(a),y*r+2.17*(1-r)*Math.sin(a),pos.getZ(i)*r)
 }
 inflatable.computeVertexNormals()
 const collar=add(shell,inflatable,tube,0,.194,0)
 collar.rotation.x=Math.PI/2
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,strap=group(shell)
  strap.rotation.y=a
  const band=ring(strap,black,0,.194,2.17,.272,.033);band.rotation.y=Math.PI/2
  box(strap,steel,0,.19,2.451,.095,.105,.03,.008)
  const pts=[]
  for(let j=0;j<=6;j++){
   const u=a+j*Math.PI/72
   pts.push(v(2.472*Math.sin(u),.19-(.086+.035*Math.cos(i*3))*Math.sin(j*Math.PI/6),2.472*Math.cos(u)))
  }
  add(shell,new T.TubeGeometry(new T.CatmullRomCurve3(pts),8,.016,6),ivory)
 }
 rod(shell,black,[.68,2.86,.2],[.68,3.68,.2],.018)
 rod(shell,steel,[-.54,2.92,0],[-.68,3.46,.07],.012)
 rod(shell,steel,[0,2.95,0],[0,3.22,0],.08)
 batch(shell)
 const blink=lit(0xff4824)
 add(body,new T.SphereGeometry(.077,20,12),blink,0,3.24,0)
 const wave=pennant(body)
 return {body,shell,glass,update(t,dt){
  wave(t,dt)
  blink.color.setRGB(Math.sin(t*4.7)>.84?12:.84,.041,.012)
 }}
}
