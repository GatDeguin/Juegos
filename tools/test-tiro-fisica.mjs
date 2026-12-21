// Corre el integrador real del módulo, aislado de WebGL, sonido y defensores.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as THREE from 'three-tenis'

const src=fs.readFileSync(new URL('../tiro-libre.html',import.meta.url),'utf8')
const between=(a,b)=>{
  const start=src.indexOf(a),end=src.indexOf(b,start+1)
  assert(start>=0&&end>start,a)
  return src.slice(start,end)
}
const declaration=start=>between(start,'\n')
const flags={},wet={value:0},rain={value:0},sound=()=>{}
const sim=vm.runInNewContext([
  between('const clamp=','const MP='),
  ...['const _A1=','const ball={p:','const hTop=','const rearCableY=','const wind=V()','const H_STEP=','const _m4=','function closest(','const _a=V(),_b=V()'].map(declaration),
  'const scene=new THREE.Scene(),netMat=new THREE.MeshStandardMaterial(),netDepth=new THREE.MeshDepthMaterial();',
  between('const ribbonOrigin=', '// ---------- estadio:'),
  between('function blockedView(', 'function keeperUpdate('),
  between('function accelBall(', 'function launch('),
  between('const _n=V(),_cp=', '// ---------- flujo de tiros'),
  '({ballSpec,fitBall,accelBall,contactSpin,drainageAt,V,R,GW,GH,H_STEP,ball,wind,dirV,spinFor,solve,fly,shotSpeed,advanceBall,physStep,strikePlan,catchable,blockedView,nets,advanceNet,sweepLimb,collideRig,subStart})'
].join('\n'),{THREE,flags,kp:{},clock:1,trauma:0,crossbarShake:0,field:[],wall:[],surface:{wet,rain},
  keeper:{J:{pel:new THREE.Vector3(30,1,0)}},sfx:{post:sound,net:sound,bounce:sound},emit:sound})
const {V,R,GW,GH,H_STEP:h,ball,wind,dirV,spinFor,solve,fly,shotSpeed,advanceBall,physStep,strikePlan,catchable,blockedView,nets,advanceNet,sweepLimb,collideRig,subStart}=sim

// El cable superior trasero es más bajo en el centro. La fila de
// anclajes debe mantener esa curva y unirse a los dos paños laterales.
const mesh=nets[0],rear=12*mesh.nx
const heightAt=i=>mesh.rest[i*3+1]
assert.ok(Math.abs(heightAt(rear)-nets[1].rest[(nets[1].nx-1)*3+1])<1e-6)
assert.ok(Math.abs(heightAt(rear+mesh.nx-1)-nets[2].rest[(nets[2].nx-1)*3+1])<1e-6)
assert.ok(Math.abs(heightAt(rear)-heightAt(rear+(mesh.nx-1)/2)-.096)<1e-5)
function reset(p,v,w=V()){
  Object.keys(flags).forEach(k=>delete flags[k])
  ball.p.copy(p);ball.v.copy(v);ball.w.copy(w);ball.q.identity()
  for(const n of nets)n.reset()
  ball.t=0;ball.bounces=0;ball.events=[];ball.active=true;ball.held=false
}
const start=V(0,R,23),v=dirV(0,.25,30)
const bend=c=>fly(start,v,spinFor(v.clone().normalize(),c,0,.25,v.length()),-R).p
assert(Math.abs(bend(1).x+bend(-1).x)<.0001)
assert(Math.abs(bend(1).x)>1)
for(const c of [-.8,0,.8]){
  const speed=shotSpeed(.81,c,.36),{yaw,pitch}=solve(start,2.3,1.71,speed,c,.36)
  const vel=dirV(yaw,pitch,speed),spin=spinFor(vel.clone().normalize(),c,.36,pitch,speed)
  const target=fly(start,vel,spin,-R).p
  assert(target.distanceTo(V(2.3,1.71,-R))<.03,'puntería')
  wind.set(4,0,0)
  const guide=fly(start,vel,spin,-R).p
  assert(guide.x>target.x+.08,'viento')
  reset(start,vel,spin)
  for(let i=0;i<480&&!flags.crossed;i++)physStep(h)
  assert(flags.goal&&Math.hypot(flags.goalX-guide.x,flags.goalY-guide.y)<1e-5,'trayectoria')
  assert(Math.abs(ball.q.length()-1)<1e-6)
  for(let i=0;i<120;i++){physStep(h);advanceNet()}
  assert(flags.netS&&ball.v.z>0,'red')
  wind.set(0,0,0)
}
function bounce(humidity){
  wet.value=humidity
  const vel=V(0,-6,-18),spin=V()
  advanceBall(V(0,R,10),vel,spin,0,h,0,null,true,false)
  assert(spin.x<0)
  return vel
}
const dry=bounce(0),skid=bounce(1)
assert(skid.y<dry.y&&skid.z<dry.z,'pique y deslizamiento')
wet.value=0
for(const x of [-GW,0,GW]){
  reset(V(x,x?1.4:GH,.215),V(0,0,-34))
  physStep(h)
  assert(flags.post&&!flags.goal&&ball.v.z>0&&ball.v.z<34,'rebote del marco')
}
reset(V(0,1,.02),V(0,0,-12))
physStep(h)
assert(!flags.goal,'cruce parcial')
for(let i=0;i<3;i++)physStep(h)
assert(flags.goal,'cruce completo')
reset(V(GW+.7,1,.02),V(0,0,-12))
for(let i=0;i<4;i++)physStep(h)
assert(flags.miss&&!flags.goal,'afuera')
// La técnica cambia la trayectoria real, no solo la animación.
const gloveCenter={l:{center:V(-.106,1,.19)},r:{center:V(.106,1,.19)}}
const save={side:'l',part:'hand',vn:12},contact=V(0,1,.26)
assert.ok(catchable(save,gloveCenter,contact,14,0))
assert.ok(!catchable({...save,part:'arm'},gloveCenter,contact,14,0))
assert.ok(!catchable({...save,vn:15},gloveCenter,contact,18,1))
assert.ok(!catchable(save,gloveCenter,V(-.24,1,.26),14,0))
let runs=0
for(const kind of ['empeine','interior','rasante','caida','exterior','picada','nudillos'])for(const wetness of [0,1])for(const px of [-7,0,7])for(const curve of [-.63,.63]){
  const p=V(px,R,23)
  wet.value=wetness
  const shot=strikePlan(p,2.19,1.42,.81,curve,.14,kind),{yaw,pitch,speed,top}=shot
  const vel=dirV(yaw,pitch,speed),omega=spinFor(vel.clone().normalize(),shot.curve,top,pitch,speed,shot.kn),track=[]
  const predicted=fly(p,vel,omega,-R,0,track)
  assert.ok(predicted,kind)
  if(kind==='rasante')assert.ok(Math.max(...track.map(t=>t.y))<.24,'altura de la rasante')
  if(kind==='caida'){
   const normal=strikePlan(p,2.19,1.42,.81,curve,.14,'empeine')
   assert.ok(shot.top>1&&shot.pitch>normal.pitch,'la caída rápida necesita más elevación y giro')
  }
  if(kind==='interior')assert.ok(Math.abs(shot.curve)>Math.abs(curve),'efecto de interior')
  assert.ok(Math.abs(predicted.p.x-2.19)<.04,kind+' dirección')
  reset(p,vel,omega)
  for(let frame=0;frame<960&&!flags.crossed;frame++)physStep(h)
  assert.ok(Math.hypot(flags.goalX-predicted.p.x,flags.goalY-predicted.p.y)<1e-5,kind+' guía y vuelo')
  assert.ok(ball.events.some(e=>e.label==='Gol'))
  assert.ok(ball.events.every((e,i)=>i===0||e.time>=ball.events[i-1].time))
  runs++
}
console.log('Tiro Libre OK · recepción a dos manos y',runs,'vuelos con siete técnicas en seco y húmedo')
console.log('Tiro Libre OK · efecto, viento, guía y vuelo, giro, red, césped, palos, travesaño y línea de gol')
// El segmento roza el tubo aunque las dos muestras estén fuera de su radio.
for(const vertical of [true,false])for(const sign of [-1,1]){
 const edge=.169,dx=vertical?sign*(GW-edge):1.4,dy=vertical?1.14:GH+sign*edge
 reset(V(dx,dy,.07),V(0,0,-33.6))
 physStep(h)
 assert(flags.post,'se perdió un roce entre pasos')
 assert.ok(vertical?Math.sign(ball.v.x)===-sign:Math.sign(ball.v.y)===sign)
 assert.ok(ball.v.length()<34,'el marco añadió energía')
 assert(Math.abs(ball.q.length()-1)<1e-6)
}
reset(V(GW-.171,1,.07),V(0,0,-33.6))
physStep(h)
assert(!flags.post,'falso positivo cerca del poste')
// Después de un choque temprano debe avanzar durante lo que resta del paso.
reset(V(-GW,1.4,.173),V(0,0,-30))
physStep(h)
assert.ok(ball.p.z>.245&&ball.p.z<.265,'falta recorrido después del impacto')
reset(V(0,GH+.098,.175),V(0,0,-35))
physStep(h)
assert.ok(flags.post&&ball.v.y>0,'travesaño exterior')
const air=V(0,R+.003,10),velocity=V(0,-6,-18)
advanceBall(air,velocity,V(),0,h,0,null,true,false)
assert(air.y>R+.008&&velocity.y>0,'el pique quedó pegado al plano')
console.log('Tiro Libre OK · roces, rebote parcial y separación del suelo')
for(const x of [-9,0,8])for(const air of [-5,4]){
 wind.set(air,0,-.68)
 const p=V(x,R,22),vel=V(-x/.9,8,-28),omega=V(-37,11,0)
 const predicted=fly(p,vel,omega,-R)
 reset(p,vel,omega)
 for(let i=0;i<900&&!flags.crossed;i++)physStep(h)
 assert.ok(Math.abs(flags.goalX-predicted.p.x)<1e-5,'ráfagas en guía y vuelo')
 assert.ok(ball.events.some(e=>e.label==='Altura máxima'))
}
console.log('Tiro Libre OK · guía con ráfagas y registro de eventos')

const gaze=V(0,1.68,1),wallJ={chest:V(0,1.45,10),pel:V(0,.94,10),head:V(0,1.67,10),lk:V(-.12,.48,10),rk:V(.12,.48,10),la:V(-.13,.08,10),ra:V(.13,.08,10)}
assert.equal(blockedView(gaze,V(0,R,20),wallJ),1)
assert.equal(blockedView(gaze,V(0,2.68,20),wallJ),0)
assert.equal(blockedView(gaze,V(1,R,20),wallJ),0)
assert.equal(blockedView(gaze,V(0,R,9),wallJ),0)
const partial=blockedView(gaze,V(.42,R,20),wallJ)
assert.ok(partial>0&&partial<1)
console.log('Tiro Libre OK · línea de visión del arquero y cobertura parcial')

for(const wetness of [0,1])for(const spin of [-38,0,38]){
 wet.value=wetness;wind.set(2.2,0,-.5)
 reset(V(0,1.45,.09),V(.5,.4,-28),V(spin,16,0))
 let peak=0,energy=0,first=null
 for(let i=0;i<256;i++){
  physStep(h);advanceNet()
  const n=nets[0]
  if(!first&&flags.netS)first=ball.w.clone()
  for(let j=0;j<n.n;j++){
   const k=3*j
   if(n.pin[j])assert.equal(n.p[k+2],n.rest[k+2])
   peak=Math.max(peak,Math.abs(n.p[k+2]-n.rest[k+2]))
  }
  energy=Math.max(energy,ball.v.lengthSq()+2/3*R*R*ball.w.lengthSq())
 }
 assert(flags.goal&&flags.netS&&peak>.12&&peak<1.38,JSON.stringify({peak,flags}))
 assert.ok(energy<865&&first.distanceTo(ball.w)>2&&ball.v.z>0,'absorción de giro y velocidad')
}
console.log('Tiro Libre OK · deformación de la red, anclajes, giro y energía en seis goles')


// Balón y guante casi tangentes. Ambos extremos del subpaso quedan fuera.
const tipStart=V(0,1,.04),tipEnd=V(0,1.1,.04),reach=R+.012
const normal=V(),p0=V(reach-.003,1.045,.104),d=V(0,0,-.13)
const first=sweepLimb(p0,d,tipStart,tipEnd,reach,normal)
assert(first>0&&first<.5&&normal.z>0&&Math.abs(normal.length()-1)<1e-6)
assert(Math.abs(Math.hypot(p0.x,p0.z+d.z*first-.04)-reach)<1e-6)
assert.equal(sweepLimb(p0,d.clone().negate(),tipStart,tipEnd,reach,normal),2)
assert.equal(sweepLimb(p0.clone().setX(reach+.002),d,tipStart,tipEnd,reach,normal),2)
for(const y of [.95,1.05,1.15]){
 const t=sweepLimb(V(0,y,.25),V(0,0,-.28),tipStart,tipEnd,reach,normal)
 assert(Math.abs(.21-Math.sqrt(reach**2-(y-THREE.MathUtils.clamp(y,1,1.1))**2)-.28*t)<1e-6)
}
const keys='pel chest head nose ls le lw rs re rw lh lk la lt rh rk ra rt'.split(' ')
const mock={
 J:Object.fromEntries(keys.map(k=>[k,V(-.45,.74,.04)])),
 V:Object.fromEntries(keys.map(k=>[k,V()])),
 gloves:{l:{center:V(-.45,.7,.05),fingers:[{base:V(0,.85,.04),mid:tipStart,tip:tipEnd}]}}
}
for(const shift of [-.002,.001]){
 mock.V.lw.x=shift/h
 subStart.copy(p0).setX(reach+.00035)
 reset(subStart.clone().add(d),d.clone().divideScalar(h))
 ball.t=h
 const hit=collideRig(mock,.32,h,0)
 if(shift<0)assert.equal(hit,null)
 else{
  assert(hit?.finger&&hit.side==='l'&&hit.time>0&&hit.time<h)
  assert(ball.v.x>0&&ball.v.z<0)
  assert.ok(flags.yielding===mock.gloves.l.fingers[0]&&flags.yieldUntil>ball.t)
  assert.equal(collideRig(mock,.32,h,0),null)
  assert(!catchable({...save,finger:true},gloveCenter,contact,8,0))
 }
}
assert(catchable(save,gloveCenter,contact,16,1))
rain.value=1
assert(!catchable(save,gloveCenter,contact,16,1))
wet.value=1
function lowPoint(precip,speed,rolling){
 rain.value=precip
 const v=V(0,rolling?0:-6,-speed),spin=V(rolling?-speed/R:0,0,0)
 advanceBall(V(1.64,R,2.22),v,spin,0,h,0,null,true,false)
 return v
}
// El antiguo campo de dos ondas repetía la misma humedad en toda la cancha.
for(const [dx,dz] of [[4.237,1.065],[-.818,3.469]]){
 let difference=0
 for(let i=-20;i<=20;i++){
  const x=i*.42,z=11+3*Math.sin(i)
  const d=sim.drainageAt(x,z)
  assert.ok(d>=0&&d<=1)
  difference+=Math.abs(d-sim.drainageAt(x+dx,z+dz))
  assert.ok(Math.abs(d-sim.drainageAt(x+.0001,z))<.001)
 }
 assert.ok(difference/41>.06,'Se repite el drenaje a escala métrica')
}
const fast=lowPoint(1,21),damp=lowPoint(0,21)
assert(fast.y<damp.y&&fast.z<damp.z,'resbalón en la depresión inundada')
assert(lowPoint(1,2,true).z>lowPoint(0,2,true).z,'resistencia de la película a la rodadura')
console.log('Tiro Libre OK · contacto continuo, dedos en movimiento, agarre y película de agua')

// Perfiles de pelota. En todos los casos, el mismo golpe y las mismas condiciones.
rain.value=wet.value=0;wind.setScalar(0)
const {ballSpec,fitBall,accelBall,contactSpin}=sim
const energy=(v,w)=>.5*(ballSpec.mass*v.lengthSq()+ballSpec.I*w.lengthSq())
const speeds=[],profiles=[]
let count=0
for(const grams of [410,430,450])for(const bar of [.65,.85,1.05]){
 fitBall(grams,bar)
 const impulse=shotSpeed(.8,0,0)*ballSpec.mass
 const drag=accelBall(V(),V(0,0,-28),V(),0,0,null,false,V()).z
 const up=V(0,-6,0)
 advanceBall(V(0,R,9),up,V(),0,h,0,null,false,false)
 profiles.push({grams,bar,impulse,drag,rebound:up.y,speed:shotSpeed(.8,0,0)})
 for(const kind of ['empeine','interior','caida','rasante','exterior','picada','nudillos']){
  let prev=0
  for(const power of [.08,.26,.48,.63,.8,1]){
   const a=strikePlan(start,1.6,1.55,power,.43,.2,kind)
   const vel=dirV(a.yaw,a.pitch,a.speed),spin=spinFor(vel.clone().normalize(),a.curve,a.top,a.pitch,a.speed,a.kn)
   assert.ok(a.speed>prev&&a.speed<37&&a.pitch<.48,JSON.stringify(a))
   prev=a.speed
   const dots=[],target=fly(start,vel,spin,-R,0,dots)
   if(power===.08){
    assert.ok(!target&&Math.max(...dots.map(t=>t.y))<.25,'toque mínimo demasiado potente')
   }
   if(power===.8){
    assert.ok(target&&Math.abs(target.p.x-1.6)<.045,JSON.stringify({kind,grams,bar,target}))
    if(kind!=='rasante')assert.ok(Math.abs(target.p.y-1.55)<.045,JSON.stringify({kind,grams,bar,target}))
   }
   count++
  }
 }
 // El impulso de rozamiento no puede aportar energía en una superficie fija.
 for(const side of [-1,1])for(const spin of [-100,-20,0,37,88]){
  ball.v.set(side*12,-7,19);ball.w.set(spin,spin*2,-spin)
  const before=energy(ball.v,ball.w)
  contactSpin(V(0,1,0),V(),12,.42)
  assert.ok(energy(ball.v,ball.w)<=before+1e-9)
 }
}
for(const mass of [410,430,450]){
 const [a,b,c]=profiles.filter(p=>p.grams===mass)
 assert.ok(a.rebound<b.rebound&&b.rebound<c.rebound&&a.speed<c.speed)
}
for(const pressure of [.65,.85,1.05]){
 const [light,medium,heavy]=profiles.filter(p=>p.bar===pressure)
 assert.ok(light.drag>medium.drag&&medium.drag>heavy.drag&&light.speed>heavy.speed&&heavy.impulse>light.impulse)
}
fitBall()
for(const power of [.08,.25,.5,.8,1])speeds.push(Math.round(shotSpeed(power,0,0)*3.6))
assert.ok(speeds[0]<35&&speeds[3]>98&&speeds[4]<130)
console.log('Tiro Libre OK ·',count,'remates con 9 combinaciones de masa y presión. Empeine en km/h',speeds)
// Una pelota que resbala sin giro adquiere giro por contacto. Al alcanzar
// rodadura, la velocidad del punto apoyado es cero en los dos ejes.
for(const damp of [0,1])for(const freq of [120,240,480]){
 wet.value=damp
 const p=V(0,R,20),v=V(2,0,-9),w=V(0,25,0),dt=1/freq
 let old=energy(v,w),atRoll=0
 for(let i=0;i<freq*12;i++){
  advanceBall(p,v,w,i*dt,dt,0,null,false,false)
  const actual=energy(v,w)
  assert.ok(actual<=old+1e-7&&p.y>=R&&v.z<=1e-7,'la rodadura agregó energía o atravesó el pasto')
  old=actual
  if(!atRoll&&Math.hypot(v.x+R*w.z,v.z-R*w.x)<1e-4)atRoll=(i+1)*dt
  if(i===2*freq)assert.ok(w.x< -10&&Math.hypot(v.x+R*w.z,v.z-R*w.x)<1e-5)
 }
 assert.ok(atRoll>.25&&atRoll<1.65&&old<1e-7,JSON.stringify({freq,damp,atRoll,old}))
}
wet.value=0
const advancing=bounceSpin(-95),braking=bounceSpin(95)
function bounceSpin(spin){
 const v=V(0,-9,-6),w=V(spin,0,0),e=energy(v,w)
 advanceBall(V(1,R,9),v,w,0,h,0,null,false,false)
 assert.ok(energy(v,w)<e&&v.y>0)
 return -v.z
}
assert.ok(advancing>6&&braking<6,'respuesta del pique al giro')
assert.ok(!catchable({...save,skid:19},gloveCenter,contact,16,1))
console.log('Tiro Libre OK · energía, agarre, fricción al ras, rodadura y frenado en 120/240/480 Hz')
const flat=strikePlan(start,1.4,1.88,.83,0,0,'empeine')
const flatV=dirV(flat.yaw,flat.pitch,flat.speed)
const flatW=spinFor(flatV.clone().normalize(),flat.curve,flat.top,flat.pitch,flat.speed,flat.kn)
assert.ok(flat.kn&&flatW.length()<.5)
assert.ok(fly(start,flatV,flatW,-R).p.distanceTo(V(1.4,1.88,-R))<.03,'la puntería debe usar el giro reducido')

// Comparar el vuelo real con la misma mira, usando ambos perfiles y caras.
function byFoot(kind,sign,assist=false,lock=1){
 const kick=strikePlan(start,0,1.65,.83,0,0,kind,sign,lock,assist)
 const {yaw,pitch,curve,top,speed,kn}=kick
 const v=dirV(yaw,pitch,speed),w=spinFor(v.clone().normalize(),curve,top,pitch,speed,kn)
 return {x:fly(start,v,w,-R).p.x,w,speed,pitch}
}
for(const sign of [-1,1]){
 const inside=byFoot('interior',sign),outside=byFoot('exterior',sign)
 assert.ok(inside.w.y*sign>5&&outside.w.y*sign< -5)
 assert.ok(inside.x*sign<-.2&&outside.x*sign>.2,JSON.stringify([inside,outside]))
 assert.ok(Math.abs(byFoot('interior',sign,true).x)<.035)
 assert.ok(Math.abs(byFoot('exterior',sign,true).x)<.035)
 assert.ok(inside.speed>byFoot('interior',sign,false,.62).speed)
 assert.ok(byFoot('picada',sign).w.x>0&&byFoot('caida',sign).w.x<0)
 wet.value=1
 assert.ok(byFoot('interior',sign).w.length()<inside.w.length())
 wet.value=0
}
console.log('Tiro Libre OK · interior y exterior opuestos, compensación de comba, apoyo, humedad y giro vertical')
