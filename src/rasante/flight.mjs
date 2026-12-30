import {currents,cut,cutGap,woodGap,lakeHeight,atWater,waveY} from './variants.mjs'
// Metres, seconds. World coordinates (x, y, -s). Keep the simulation independent of Three.
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
export const lerp=(a,b,f)=>a+(b-a)*f
export const ease=t=>clamp(t)**2*(3-2*clamp(t))
export const blend=(s,a,b)=>ease((s-a)/(b-a))
export const approach=(a,b,r,dt)=>lerp(a,b,1-Math.exp(-r*dt))
export const dt=1/120, seed=62873
export const eye=1680,mirror=1915,lip=2050
// Only the central stretch of the glacier has a constant floor clearance.
export const mirrorStart=1875,mirrorEnd=2000
export const icyBed=s=>s>=850&&s<lip
export const names=['La Aguja','Ojo de Hielo','Las Lengas']
export const sector=s=>s<1130?0:s<lip?1:2
export const routes={
  valley:{name:'Vuelo completo',start:0,end:4000,steps:[0,455,897,1130,1470,1750,2080,2680,3010,3260,3610]},
  ice:{name:'Ojo de Hielo',start:1360,end:2140,steps:[1360,1470,1750,2080]},
  needle:{name:'La Aguja',start:315,end:1130,steps:[315,455,697,897]},
  trees:{name:'Las Lengas',start:2680,end:3640,steps:[2680,3010,3260,3460]},
  turn:{name:'Giro · columna',start:1480,end:1750,steps:[1480],drill:true},
  dive:{name:'Picada · espejo',start:1750,end:2020,steps:[1750],drill:true},
  flare:{name:'Reapertura · salida',start:1790,end:2090,steps:[1790],drill:true},
  pass:{name:'Paso del Cóndor',start:2110,end:3430,steps:[2110,2490,2760,3040,3310],drill:true},
  lake:{name:'Bajo el viento',start:4010,end:4380,steps:[4010,4120],drill:true},
  landing:{name:'Blanco en la isla',start:4091,end:4310,steps:[4091],drill:true},
  leave:{name:'Salida · paracaídas',start:3720,end:4000,steps:[3720]}
}
export function rng(i=seed){return ()=>((i=Math.imul(i,1664525)+1013904223>>>0)/4294967296)}
const {sin,cos,sqrt,abs,hypot,atan}=Math
const ramp=(s,a)=>Math.max(0,s-a)
function integral(s,a,b){
 const d=clamp(s-a,0,b-a)
 return d*d/(2*(b-a))+ramp(s,b)
}
// Mean descent through the air mass, with a high drop and a shallower glide over the mirror.
export function path(s){
 return -.3*s-178*(1-Math.exp(-s/152))+.19*(integral(s,1450,1670)-integral(s,2050,2190))
   -.29*(integral(s,2050,2220)-integral(s,2450,2690))+.12*integral(s,3510,3920)
}
export const lakeLevel=()=>path(4000)-139
export function trackHeight(id,s){
 if(id==='lake')return lakeLevel()+lakeHeight(s)
 if(id==='pass')return path(s)+cut(s)[3]
 return path(s)
}
export function terrainAt(id,x,y,s){
 if(id==='pass')return cutGap(x,y,s,path(s))
 if(id==='lake')return Math.min(9-Math.abs(x-13),y-lakeLevel())
 if(id==='landing')return y-lakeLevel()
 if(id==='trees'&&s>3080&&s<3315)return Math.min(woodGap(x,y,s,path),gap(x,y,s))
 return gap(x,y,s)
}
export const grade=s=>(path(s+.25)-path(s-.25))*2
// Left face, right face, clearance to the valley floor. Broad outside lines at both forks.
const stations=[
 [-100,-28,24,165],[0,-5,50,188],[90,-6,74,170],[220,-18,42,96],[370,-43,23,45],
 [510,-15,17,22],[635,-27,8,7],[715,-18,19,16],[845,-11,30,24],[965,-38,35,50],
 [1130,-28,45,19],[1210,-23,14,24],[1320,-14,12,18],[1420,-8,23,16],[1500,-18,10,21],
 [1555,-23,12,36],[1620,-52,26,78],[1680,-62,26,72],[1755,-35,26,29],
 [1810,-19,15,8],[mirrorStart,-19,24,1.58],[mirrorEnd,-24,26,1.58],[lip,-44,58,2.5],
 [2110,-58,95,184],[2180,-26,77,203],[2290,-142,58,210],[2490,-42,65,135],[2680,-23,26,57],
 [2850,-12,57,19],[3020,-38,28,12],[3150,-48,18,17],[3270,-20,49,13],
 [3450,-15,35,10],[3590,-37,35,12],[3670,-42,42,66],[3830,-98,115,170],[4250,-240,260,320]]
export function valley(s){
 let a=0,b=stations.length-1
 while(b-a>1){const m=(a+b)>>1;if(s<stations[m][0])b=m;else a=m}
 const p=stations[a],q=stations[b],t=blend(s,p[0],q[0])
 return [lerp(p[1],q[1],t),lerp(p[2],q[2],t),lerp(p[3],q[3],t)]
}
// Fractured sections are eased to zero at every transition to ice. Broad
// recesses use the same world coordinates in collision checks and the mesh.
export function rockZone(s,j){
 return blend(s,142,336)*(1-blend(s,839,900))
  +j*blend(s,1550,1587)*(1-blend(s,1718,1750))
  +blend(s,2050,2101)*(1-blend(s,3450,3630))
}
// The banks open separately at the mouth. Starting both at the pilot's
// height throughout the forest cut matching shelves into the canyon.
export const outletSlope=(s,j)=>1.7*blend(s,j?3550:3580,3640)
export function wall(s,j,h,bounds=valley(s)){
 const d=j?1:-1,w=bounds[j],active=rockZone(s,j)*blend(abs(w),10,21)
 let erosion=0
 if(active){
  const a=s+j*51.9+h*.24
  const dip=.12*h+.052*s
  const face=sin(.232*a+.31*sin(.92*dip))+.64*sin(.44*a+.091*h)+.43*sin(.74*a-.124*h)
  const joint=sin(.42*a+dip)+.3*cos(.82*a)
  erosion=active*(3.9*blend(face,-1.1,.91)+1.03*blend(joint,-.59,.48)+.65*(1-abs(sin(.82*a-.13*h))))
 }
 return w+d*(erosion+Math.max(h-3,0)*(.24+.16*sin(s*.019))+.84*sin(.124*s+h*.12+j*3)
   +.66*sin(s*.237-h*.19)+.25*cos(s*.53+h*.36)+1.4*cos(s*.063+j)+Math.max(0,h)*outletSlope(s,j))
}
export function floor(s,x,b=valley(s)){
 const rough=1-blend(s,1760,1870)+blend(s,2050,2170)
 return path(s)-b[2]+rough*(1.5*sin(s*.06+x*.21)+.52*cos(x*.51-s*.19)+.28*cos(x*1.3+s*.2))
}
// Tapered rock needles. Collision and rendering use the same station and radii.
export const needles=[
 [540,-8,4,14],[743,10,5,21],[978,-11,7,32],[1150,13,7,23],[1270,-8,4,16],
 [2720,11,6,27],[2940,-13,7,22],[3185,1,5,25],[3344,-11,6,19],[3550,11,6,14]]
export const widthAt=(r,H,h)=>r*clamp(1-h/H,0,2)**.56
// Arch centreline in its transverse plane. Each element is x, height and radius.
export const arch=[[-17,-75,8],[-16,-27,8],[-14,-8,6.6],[-13,1,5.7],[-11,7,5.4],
 [-7,12,5.7],[0,16,5],[6,17,5],[11,14,5.5],[16,9,6],[20,1,7],[22,-25,10]].map(([x,y,r])=>[x+13,y,r])
export const archZ=(x,y)=>eye+sin(y*.12+x*.19)*2
// The ice mesh and continuous collision queries sample the same segments.
// Precompute each oblique axis instead of rebuilding it for every probe.
const bones=arch.slice(1).map(([u,v,w],i)=>{
 const [a,b,c]=arch[i],z=archZ(a,b),dx=u-a,dy=v-b,dz=archZ(u,v)-z
 return {a,b,c,w,z,dx,dy,dz,n:dx*dx+dy*dy+dz*dz}
})
export function archGap(x,h,s){
 let closest=100
 for(const {a,b,c,w,z,dx,dy,dz,n} of bones){
  const t=clamp(((x-a)*dx+(h-b)*dy+(s-z)*dz)/n)
  const u=x-a-dx*t,v=h-b-dy*t,d=s-z-dz*t
  closest=Math.min(closest,sqrt(u*u+v*v+d*d)-lerp(c,w,t))
 }
 return closest
}
export const forest=[]
const rand=rng()
for(let s=2690;s<3650;s+=4){
 const b=valley(s),x=lerp(b[0],b[1],rand()),height=4+rand()*5*(abs(x)>6?1:.54)
 forest.push([s,x,height,floor(s,x,b)])
}
export function gap(x,y,s){
 const b=valley(s),h=y-path(s)
 let d=Math.min(x-wall(s,0,h,b),wall(s,1,h,b)-x,(y-floor(s,x,b))/sqrt(1+grade(s)**2))
 if(abs(s-eye)<55)d=Math.min(d,archGap(x,y-path(eye),s))
 for(const [z,a,r,H] of needles)if(abs(s-z)<35)d=Math.min(d,hypot(s-z,x-a)-widthAt(r,H,y-path(z)))
 if(s>2670&&s<3670){
  const k=Math.floor((s-2690)/4)
  for(let i=Math.max(0,k-4);i<=Math.min(forest.length-1,k+4);i++){
   const [z,a,l,f]=forest[i]
   d=Math.min(d,hypot(s-z,x-a,y-f-l*.69)-l*.35)
  }
 }
 return d
}
export const armSweep=tuck=>.248+.78*tuck
export const incidence=tuck=>.036-.022*tuck
// Knuckle centre in the local armature. The glove sits 0.677 m from the shoulder.
export const span=tuck=>.145+.887*cos(armSweep(tuck))-.051*sin(armSweep(tuck))
export const handZ=tuck=>-.445+.887*sin(armSweep(tuck))+.051*cos(armSweep(tuck))
// Envelope of the banking flyer. Sample swept centres at <= 55 mm, never wider than a fingertip.
export function envelope(f){
 const a=span(f.tuck),roll=f.roll,c=cos(roll),r=sin(roll),p=f.pitch+incidence(f.tuck)
 const cp=cos(p),sp=sin(p),cy=cos(f.yaw),sy=sin(f.yaw)
 const out=[]
 const ball=(x,y,z,radius)=>{
  // Match the suit's YXZ rotation: bank, pitch, then heading.
  const v=y*c-x*r,u=x*c+y*r,w=z*cp+v*sp
  out.push([f.x+u*cy-w*sy,f.y+v*cp-z*sp,f.s-w*cy-u*sy,radius])
 }
 ball(0,.08,-.737,.16);ball(0,0,-.34,.253);ball(0,0,.034,.21)
 for(const j of [-1,1]){
  ball(j*.255,0,.53,.146);ball(j*.325,-.03,1.01,.12)
  ball(j*a*.56,.01,-.322+.19*f.tuck,.125)
  ball(j*a,0,handZ(f.tuck),.077)
 }
 return out
}
export function sweep(prev,next,measure=gap){
 let d=Infinity
 for(let i=0;i<next.length;i++){
  const a=prev[i],b=next[i],len=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  const n=Math.max(1,Math.ceil(len/.055))
  const final=measure(...b)-b[3]
  d=Math.min(d,final)
  if(final>len*3+.25 && (measure===gap||measure.accelerated))continue
  for(let k=0;k<n;k++){
   const u=k/n
   d=Math.min(d,measure(lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u))-b[3])
  }
 }
 return d
}
const parts=['Casco','Pecho','Cadera','Pierna izq.','Bota izq.','Codo izq.','Guante izq.','Pierna der.','Bota der.','Codo der.','Guante der.']
// Only on a hit. Locate the first intersecting sphere, then bisect in time and
// move from its centre to the contacted surface along the measured normal.
export function contact(prev,next,measure=gap){
 let best=2,hit={}
 for(let i=0;i<next.length;i++){
  const a=prev[i],b=next[i],r=b[3]
  const at=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
  const n=Math.max(1,Math.ceil(hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.055))
  for(let k=0;k<=n&&k/n<best+1/n;k++){
   if(measure(...at(k/n))>r)continue
   let l=Math.max(0,(k-1)/n),u=k/n
   for(let j=0;j<9;j++){
    const m=(l+u)*.5
    if(measure(...at(m))<=r)u=m
    else l=m
   }
   if(u>=best)break
   const [cx,cy,cs]=at(u),e=.001
   const nx=measure(cx+e,cy,cs)-measure(cx-e,cy,cs)
   const ny=measure(cx,cy+e,cs)-measure(cx,cy-e,cs)
   const nz=measure(cx,cy,cs+e)-measure(cx,cy,cs-e)
   const scale=r/Math.max(1e-8,hypot(nx,ny,nz))
   const x=cx-scale*nx,s=cs-scale*nz,y=cy-scale*ny
   const bed=icyBed(s)&&Math.abs(y-floor(s,x))<.08
   best=u
   const material=bed?'lecho':icyBed(s)&&(s<1550||s>1750||x<20)?'hielo':'roca'
   hit={part:parts[i],index:i,point:{x,y,s},material,fraction:u}
   if(bed)hit.ice={x,y:floor(s,x),s}
   break
  }
 }
 return hit
}
function launch(s,id){
 const slope=(trackHeight(id,s+.25)-trackHeight(id,s-.25))*2
 return {s,x:id==='lake'?13:0,y:trackHeight(id,s),speed:s?58:5,vx:0,fall:0,h:0,roll:0,tuck:0,pitch:atan(slope),yaw:0,gap:12}
}
export function start(id='valley',test=null){
 const route=routes[id]
 const f={...launch(route.start,id),id,t:0,ticks:0,penalty:0,crashes:0,checkpoint:route.start,
  best:Infinity,bestAt:0,fastest:0,arc:'',candidates:[],done:false,reset:0,pass:0}
 if(test)f.trial=test
 if(id==='landing')Object.assign(f,{x:-119,y:lakeLevel()+68,speed:44,pitch:-.225,approach:true})
 if(id==='flare'){f.tuck=.8;f.fall=-1.5}
 f.gap=sweep(envelope(f),envelope(f),measureFor(id))
 return f
}
export function retry(f){
 if(!f.reset)delete f.hit
 Object.assign(f,launch(f.checkpoint,f.id))
 if(f.id==='lake'){delete f.splash;delete f.spray;f.left=f.right=false}
 f.reset=0;f.pass++;f.penalty+=2;f.candidates.length=0
 if(f.s<eye)f.arc=''
}
// The 75 simulation ticks cover the recoil and the return to the checkpoint.
// Rendering and replay use the same impact time. Never steer a stopped pilot.
export const impactTicks=75
export function impactPose(f){
 if(!f.hit)return null
 const age=f.t-f.hit.t
 const release=impactTicks*dt
 const veil=blend(age,.25,release-.08)*(1-blend(age,release,release+.34))
 if(!f.reset)return {veil,recoil:0,body:f}
 const {side,speed,pose}=f.hit
 if(pose)f={...f,...pose}
 const recoil=blend(age,0,.16)*(.61+.39*Math.exp(-Math.max(0,age-.16)*8))
 const power=(.44+.56*clamp(speed/62))*recoil
 const body={...f,tuck:lerp(f.tuck,1,recoil),
  roll:f.roll+side*.69*power,pitch:f.pitch-.41*power,
  yaw:f.yaw-side*.47*power,x:f.x-side*.35*power,y:f.y-.72*age*age}
 if(f.hit.ice){
  // Recoil is a visual pose only. Keep helmet and suit above the ice
  // without changing the stopped flight, its clock or the checkpoint.
  let lift=0
  for(const [x,y,s,r] of envelope(body))lift=Math.max(lift,floor(s,x)+r*hypot(1,grade(s))-y)
  body.y+=lift
 }
 return {veil,recoil,body}
}
function measureFor(id){
 if(id!=='trees'&&id!=='pass'&&id!=='lake'&&id!=='landing')return gap
 const fn=(x,y,s)=>terrainAt(id,x,y,s)
 fn.accelerated=true
 return fn
}
export function step(f,{turn=0,dive=0}){
 if(f.done)return
 f.t=++f.ticks*dt
 if(f.reset>0){
  if(f.reset===1)retry(f)
  else f.reset--
  return
 }
 if(f.hit&&f.t-f.hit.t>impactTicks*dt+.78)delete f.hit
 const last=envelope(f),oldS=f.s,oldY=f.y
 const oldX=f.x,oldRoll=f.roll,oldTuck=f.tuck,oldYaw=f.yaw,oldPitch=f.pitch
 const free=f.trial?.key==='free',air=f.trial?currents(f.trial,f.s):null
 if(air)f.air=air
 const v=f.speed,pressure=clamp((v/55)**2,.12,1.55)
 f.roll=approach(f.roll,.88*clamp(turn,-1,1),5.1+1.9*pressure,dt)
 f.tuck=approach(f.tuck,clamp(dive),5.3,dt)
 const lift=clamp((v-16)/37),bank=1-cos(f.roll)
 // The valley provides the trim glide path. Banking loses vertical lift.
 // Reopening a loaded wing arrests a dive and trades speed back for height.
 const flare=Math.max(0,f.tuck-clamp(dive))*pressure*blend(-f.h,1.4,5)
 const accel=-(free?.54:.89)*f.h-(free?1.15:1.56)*f.fall+2*(lift-1)-10*f.tuck-(free?4.65:3.04)*bank*pressure+6.4*flare+(air?.lift||0)
 f.fall+=accel*dt
 f.h+=f.fall*dt
 const drag=(.00087+.00042*bank-.00015*f.tuck+.00051*flare)*v*v
 const mid=f.s+.5*v*dt
 const slope=f.id==='lake'||f.id==='pass'?(trackHeight(f.id,mid+.25)-trackHeight(f.id,mid-.25))*2:grade(mid)
 // The running launch supplies the initial 5 m/s. During the drop only
 // gravity along the actual descent can accelerate the suit. Blend in the
 // arcade trim and dive assistance once the wing carries the pilot.
 const down=-(slope*sqrt(Math.max(0,(v*v-f.vx*f.vx)*(1+slope*slope)-f.fall*f.fall))+f.fall)/(1+slope*slope)
 const gravity=9.81*clamp(down/v,-1,1)
 const trim=free?0:blend(v,36,54)*(1.8*f.tuck+clamp((56-v)*.11,-.6,3.5))
 f.speed=clamp(v+(gravity-drag+trim)*dt,5,79)
 const authority=blend(v,5,30)*(1-.21*f.tuck)
 f.vx=approach(f.vx,sin(f.roll)*(12+v*.106)*authority+(air?.wind||0),2.9+.65*pressure,dt)
 // Solve |velocity|² = vx² + ds² + (grade*ds + fall)² in the valley frame.
 const along=Math.max(0,f.speed*f.speed-f.vx*f.vx)
 const forward=(sqrt(Math.max(0,along*(1+slope*slope)-f.fall*f.fall))-slope*f.fall)/(1+slope*slope)
 f.s+=forward*dt
 f.x+=f.vx*dt
 const nextY=trackHeight(f.id,f.s)+f.h
 if(free)f.speed=Math.min(f.speed,sqrt(Math.max(25,v*v+19.62*(oldY-nextY))))
 f.yaw=Math.atan2(f.vx,forward)
 const pitch=Math.atan2((nextY-f.y)/dt,hypot(forward,f.vx))
 f.pitch=approach(f.pitch,pitch,6,dt)
 f.y=nextY
 const next=envelope(f)
 const measure=measureFor(f.id)
 if(f.id==='lake'){
  const water=atWater(f,next,lakeLevel())
  f.gap=Math.min(water.body,9-abs(f.x-13),Math.max(.001,water.margin))
  f.waterMargin=water.margin
 }else f.gap=sweep(last,next,measure)
 f.fastest=Math.max(f.fastest,f.speed)
 if(f.gap<=0){
  const side=measure(f.x+.1,f.y,f.s)<measure(f.x-.1,f.y,f.s)?1:-1
  f.hit={t:f.t,side,speed:f.speed,...contact(last,next,measure)}
  // At flight speed the last part of one tick can carry the glove half
  // a metre beyond the impact. Store the pose at first contact for the
  // renderer. Do not change the scored tick, time or recovery state.
  const u=f.hit.fraction
  if(u!=null&&f.id!=='lake')f.hit.pose={
   x:lerp(oldX,f.x,u),y:lerp(oldY,f.y,u),s:lerp(oldS,f.s,u),
   roll:lerp(oldRoll,f.roll,u),tuck:lerp(oldTuck,f.tuck,u),
   yaw:lerp(oldYaw,f.yaw,u),pitch:lerp(oldPitch,f.pitch,u)
  }
  if(f.id==='lake')Object.assign(f.hit,{part:f.waterMargin<=0?'Cuerpo':'Límite',material:'agua'})
  if(f.id==='trees'&&woodGap(f.x,f.y,f.s,path)<1.6)f.hit.material='madera'
  // A wall or arch can stop us over ice without touching the bed. Retain
  // an actual point of contact for the spray, including on replay.
  for(const [x,y,s,r] of next)if(!f.hit.point&&icyBed(s)){
   const surface=floor(s,x)
   if(y-surface<=r*hypot(1,grade(s))){
    f.hit.ice={x,y:surface,s}
    break
   }
  }
  f.crashes++;f.reset=impactTicks;f.gap=0;f.speed=0;f.vx=0;f.fall=0
  return
 }
 // Keep only passes that survived the next 0.5 s. A crash must not win proximity.
 f.candidates.push([f.gap,f.ticks])
 while(f.candidates.length>60||f.s>=routes[f.id].end&&f.candidates.length){
  const [d,n]=f.candidates.shift()
  if(d<f.best){f.best=d;f.bestAt=n}
 }
 if(oldS<eye&&f.s>=eye)f.arc=f.x<0?'Exterior':'Arco'
 for(const s of routes[f.id].steps)if(f.s>=s)f.checkpoint=s
 if(f.s>=routes[f.id].end)f.done=true
}
// The opening impulse is separate from brake steering. Preserve the
// velocity at release. The risers load first, then the pilot swings underneath.
export function deployment(f,t){
 const load=blend(t,.06,1.46),swing=Math.max(0,t-.72)
 const coast=.72*(1-Math.exp(-t/.72)),brake=Math.exp(-t/.72)
 const forward=f.speed*cos(f.pitch)*cos(f.yaw),sink=f.speed*sin(f.pitch)
 const pitch=lerp(f.pitch,1.51,load)+.23*sin(swing*5.7)*Math.exp(-swing*1.32)
 return {...f,t:f.t+t,s:f.s+10*t+(forward-10)*coast,
  x:f.x+f.speed*cos(f.pitch)*sin(f.yaw)*coast,
  y:f.y-3.85*t+(sink+3.85)*coast,
  speed:10+(f.speed-10)*brake,roll:f.roll*(1-load)+.054*load*sin(swing*2.63),
  pitch,yaw:f.yaw*brake,tuck:lerp(f.tuck,1,blend(t,0,.96))}
}
export const frame=f=>({s:f.s,x:f.x,y:f.y,speed:f.speed,roll:f.roll,tuck:f.tuck,pitch:f.pitch,yaw:f.yaw,
 t:f.t,gap:f.gap,pass:f.pass,penalty:f.penalty,arc:f.arc,reset:f.reset,...f.hit&&{hit:f.hit},...(['pass','lake','trees','landing'].includes(f.id)||f.trial)&&{id:f.id,air:f.air,trial:f.trial,splash:f.splash,...f.spray&&{spray:f.spray},touchCount:f.touchCount}})
// Interpolate slow motion between simulation ticks. Keep cuts at checkpoint resets.
const continuous=['s','x','y','speed','roll','tuck','pitch','yaw','t','gap']
export function replaySample(frames,tick){
 const i=Math.floor(tick),u=tick-i,a=frames[i],b=frames[i+1]
 if(!a||!u||!b||a.pass!==b.pass||a.reset||b.reset)return a
 const result={...a}
 for(const k of continuous)result[k]=lerp(a[k],b[k],u)
 return result
}
export const clock=t=>{
 const n=Math.floor(t*100+1e-6),two=x=>String(x).padStart(2,'0')
 return two(Math.floor(n/6000))+':'+two(Math.floor(n/100)%60)+'.'+two(n%100)
}
