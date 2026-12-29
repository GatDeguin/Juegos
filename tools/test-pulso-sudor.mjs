// node tools/test-pulso-sudor.mjs --optimize
// Referencia independiente de vuelo para la aproximación a tiempo constante
// de cada partícula. No escribe archivos ni requiere cámara o navegador.
import assert from 'node:assert/strict'
import * as T from 'three'
import {impactSpray} from '../src/impact-spray.js'
import {dropletDrag,sprayFit} from '../src/vision/impact-spray.mjs'
import {ringWorld} from '../src/vision/ring.mjs'

const scene=new T.Scene(),spray=impactSpray(scene)
const g=spray.sprayMesh.geometry
const {spawn,launch,traits}=g.attributes
const shots=[
 [0,.017,-.029,.16,.08,.98],[512,.095,-.058,.77,-.11,.63],
 [1024,.051,-.096,.16,.81,.63],[4096,.051,-.009,.45,-.68,.78],
 [8192,.095,-.119,.5,.3,.76]
]
const drops=[]
for(const side of [-1,1])for(const [technique,x,y,dx,dy,dz] of shots){
 const high=technique!==8192
 const hit={frame:16+technique/512,force:.87,side,high,technique,
  direction:[-side*dx,dy,dz],point:[.07,1.54,.66],offset:[side*x,y,high?-.09:-.143],
  square:.94,impulse:12.1,normalSpeed:3.525,tangentSpeed:1.28,cinema:.85}
 spray(hit,1,2,true)
 const n=new T.Vector3(x*side,y*(high?.51:.16),-hit.offset[2]).normalize()
 const head=new T.Vector3(...ringWorld(hit.point)).add(new T.Vector3(-1.58*side*x,.022-1.48*y,.006+1.58*hit.offset[2]))
 for(let j=0;j<g.instanceCount;j++){
  if(traits.getW(j)!==0)continue
  const v=new T.Vector3().fromBufferAttribute(launch,j)
  // La película sale hacia el borde, sin volver hacia el cuero. Las
  // partículas tardías de la frente arrancan sobre la superficie.
  if(!high||j%7<5)assert.ok(v.dot(n)<.00001)
  if(high&&j%7>=5){
   const p=new T.Vector3().fromBufferAttribute(spawn,j).sub(head)
   const r=Math.hypot(p.x/.155,p.y/.191,p.z/.174)
   assert.ok(r>.94&&r<1.07)
  }
  const life=launch.getW(j),mm=spawn.getW(j)*1000
  assert.ok(Math.abs(traits.getY(j)-dropletDrag(mm,v,life))<.00001)
  drops.push({v,life,mm})
 }
}
assert.ok(drops.length>1000)
// La normal medida de un golpe bajo no se sustituye al girar el torso.
const body={frame:44,side:1,high:false,force:.95,direction:[-.6,.12,.8],
 point:[.08,1.29,.67],normal:[.6,0,-.8],offset:[.08,-.03,-.14]}
const origin=new T.Vector3(...ringWorld(body.point)),outward=new T.Vector3(.6,0,.8)
for(const bodyYaw of [-.4,.42]){
 spray({...body,bodyYaw},2,2,true)
 for(let j=0;j<g.instanceCount;j++){
  const p=new T.Vector3().fromBufferAttribute(spawn,j).sub(origin)
  assert.ok(Math.abs(p.dot(outward)-.006)<1e-6)
 }
}

// Referencia con arrastre de esfera dependiente de Reynolds y gravedad.
// Integración de punto medio a 1200 Hz. Aproximación de agua y aire en reposo.
function integrate({mm,v,life},hz){
 const radius=mm*.001,air=1.2,water=1000,nu=.000015,dt=1/hz
 function factor(vx,vy,vz){
  const speed=Math.sqrt(vx*vx+vy*vy+vz*vz)
  const re=2*radius*speed/nu
  const cd=re>1000?.44:24/re*(1+.15*Math.pow(re,.687))
  return .375*air/water*cd*speed/radius
 }
 let x=0,y=0,z=0,vx=v.x,vy=v.y,vz=v.z
 const frames=[]
 for(let i=1;i<hz*life;i++){
  const half=1-dt*.5*factor(vx,vy,vz)
  const ax=vx*half,ay=vy*half-9.81*dt*.5,az=vz*half
  const f=factor(ax,ay,az)
  x+=ax*dt;y+=ay*dt;z+=az*dt
  vx-=ax*f*dt;vy-=(ay*f+9.81)*dt;vz-=az*f*dt
  if(i%(hz/60)===0)frames.push({t:i*dt,x,y,z})
 }
 return frames
}
for(const d of drops)d.frames=integrate(d,1200)
for(const d of drops.filter((d,i)=>i%37===0)){
 const finer=integrate(d,2400)
 for(const [i,{x,y,z}] of d.frames.entries()){
  const f=finer[i]
  assert.ok(Math.hypot(f.x-x,f.y-y,f.z-z)<.000005)
 }
}
function flight(fit){
 let n=0,sum=0,energy=0,early=0,ticks=0,peak=0
 for(const {mm,life,v,frames} of drops){
  const drag=fit?dropletDrag(mm,v,life,fit):Math.min(10,.36+(.22*v.length()+.18/mm)/mm)
  for(const {t,x,y,z} of frames){
   const travel=-Math.expm1(-drag*t)/drag
   const px=travel*v.x-x,py=travel*v.y-9.81*(t-travel)/drag-y,pz=travel*v.z-z
   const err=(px*px+py*py+pz*pz)*1e6
   const w=1-T.MathUtils.smoothstep(t/life,.41,1)
   n++;sum+=w;energy+=w*err
   if(t<=11/60){early+=w*err;ticks+=w;peak=Math.max(peak,err)}
  }
 }
 return {n,mm:Math.sqrt(energy/sum),slow:Math.sqrt(early/ticks),peak:Math.sqrt(peak)}
}

function select(name,test,grid,score,keys){
 const before=test(null),live=test(sprayFit)
 assert.ok(score(live)<score(before),name)
 let best=live,trials=0
 if(process.argv.includes('--optimize')){
  const seen=new Set()
  let winner
  for(let i=0;i<10;i++)for(let j=0;j<10;j++){
   const config=grid(i,j).map(x=>+x.toFixed(6))
   const fit={...sprayFit}
   keys.forEach((key,i)=>{fit[key]=config[i]})
   seen.add(JSON.stringify(config))
   const result=test(fit)
   trials++
   if(!winner||score(result)<score(best)){winner=config;best=result}
  }
  assert.equal(seen.size,100)
  assert.deepEqual(winner,keys.map(k=>sprayFit[k]),'Cambió el ajuste de '+name)
 }
 console.log(name,JSON.stringify({trials,before,live}))
}
select('Vuelo',flight,(i,j)=>[.09+.03*i,.93+.015*j],m=>m.mm+m.slow,['sample','factor'])

// Desplazamiento del fondo por una esfera de agua. La referencia usa
// ángulos de Snell en las dos superficies, Fresnel sin polarizar y una
// apertura cuadrada con 16×16 rayos por píxel. Sólo estima distorsión
// local sobre el plano de contacto de la repetición, no la escena completa.
const rays=[]
const index=1.333,plane=3.7
for(const px of [.58,.74,.94,1.15,1.45,1.94,2.42,3,4,5.3,7]){
 for(let j=0;j<48;j++){
  const u=(j+.5)/48
  let weight=0,mean=0
  for(let i=0;i<16;i++)for(let k=0;k<16;k++){
   const x=u+((i+.5)/16-.5)/px,y=((k+.5)/16-.5)/px
   const r=Math.hypot(x,y)
   if(r>=1)continue
   const a=Math.asin(r),b=Math.asin(r/index),outer=2*b-a
   const c=Math.cos(a),d=index*Math.cos(b)
   const rs=(c-d)/(c+d),rp=(index*index*c-d)/(index*index*c+d)
   const flux=(1-.5*(rs*rs+rp*rp))**2*(1-T.MathUtils.smoothstep(r*r,.59,1))
   const shift=Math.sin(outer)-r-Math.tan(2*(a-b))*(plane-Math.cos(outer))
   mean+=flux*shift*x/r;weight+=flux
  }
  // Trayectoria de un rayo a través del centro del píxel, como en GPU.
  const n=Math.sqrt(1-u*u),t=Math.sqrt(1-u*u/(index*index))
  const internalX=(n/index-t)*u,internalZ=-1/index+(n/index-t)*n
  const exitX=u+2*t*internalX,exitZ=n+2*t*internalZ
  const dx=index*internalX-(index*t-n)*exitX,dz=index*internalZ-(index*t-n)*exitZ
  const w=weight*u*T.MathUtils.smoothstep(px,.54,1.27)*(1-T.MathUtils.smoothstep(u*u,.59,1))
  if(w>0)rays.push({u,px,expected:mean/weight,exitX,exitZ,dx,dz,w})
 }
}
function optics(fit){
 let energy=0,weight=0,max=0,small=0,m=0
 for(const r of rays){
  const {u,px,expected,exitX,exitZ,dx,dz,w}=r
  const bend=fit?plane+exitZ:plane
  let shift=exitX-u+dx*bend/Math.max(fit?.cap??.32,-dz)
  if(fit)shift/=1+fit.edge*u**6/(px*px)
  const error=Math.abs((shift-expected)*px)
  energy+=w*error*error;weight+=w;max=Math.max(max,error)
  if(px<1.5){small+=w*error*error;m+=w}
 }
 return {n:rays.length,px:Math.sqrt(energy/weight),tiny:Math.sqrt(small/m),max}
}
select('Refracción',optics,(i,j)=>[.735+.013*i,1.65+.115*j],m=>m.px+m.tiny+.009*m.max,['cap','edge'])
