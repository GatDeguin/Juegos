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
const flags={},wet={value:0},sound=()=>{}
const sim=vm.runInNewContext([
  between('const clamp=','const MP='),
  ...['const _A1=','const ball={p:','const hTop=','const wind=V()','const H_STEP=','const _m4='].map(declaration),
  between('function accelBall(', 'function launch('),
  between('const _n=V(),_cp=', '// ---------- flujo de tiros'),
  '({V,R,GW,GH,H_STEP,ball,wind,dirV,spinFor,solve,fly,shotSpeed,advanceBall,physStep,strikePlan,catchable})'
].join('\n'),{THREE,flags,clock:1,trauma:0,crossbarShake:0,field:[],wall:[],surface:{wet},
  keeper:{J:{pel:new THREE.Vector3(30,1,0)}},sfx:{post:sound,net:sound,bounce:sound},emit:sound})
const {V,R,GW,GH,H_STEP:h,ball,wind,dirV,spinFor,solve,fly,shotSpeed,advanceBall,physStep,strikePlan,catchable}=sim

function reset(p,v,w=V()){
  Object.keys(flags).forEach(k=>delete flags[k])
  ball.p.copy(p);ball.v.copy(v);ball.w.copy(w);ball.q.identity()
  ball.t=0;ball.active=true;ball.held=false
}
const start=V(0,R,23),v=dirV(0,.25,30)
const bend=c=>fly(start,v,spinFor(v.clone().normalize(),c,0,.25),-R).p
assert(Math.abs(bend(1).x+bend(-1).x)<.0001)
assert(Math.abs(bend(1).x)>1)
for(const c of [-.8,0,.8]){
  const speed=shotSpeed(.81,c,.36),{yaw,pitch}=solve(start,2.3,1.71,speed,c,.36)
  const vel=dirV(yaw,pitch,speed),spin=spinFor(vel.clone().normalize(),c,.36,pitch)
  const target=fly(start,vel,spin,-R).p
  assert(target.distanceTo(V(2.3,1.71,-R))<.03,'puntería')
  wind.set(4,0,0)
  const guide=fly(start,vel,spin,-R).p
  assert(guide.x>target.x+.08,'viento')
  reset(start,vel,spin)
  for(let i=0;i<480&&!flags.crossed;i++)physStep(h)
  assert(flags.goal&&Math.hypot(flags.goalX-guide.x,flags.goalY-guide.y)<1e-5,'trayectoria')
  assert(Math.abs(ball.q.length()-1)<1e-6)
  for(let i=0;i<120;i++)physStep(h)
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
for(const kind of ['empeine','interior','rasante'])for(const wetness of [0,1])for(const px of [-7,0,7])for(const curve of [-.63,.63]){
  const p=V(px,R,23)
  wet.value=wetness
  const shot=strikePlan(p,2.19,1.42,.81,curve,.14,kind),{yaw,pitch,speed,top}=shot
  const vel=dirV(yaw,pitch,speed),omega=spinFor(vel.clone().normalize(),shot.curve,top,pitch),track=[]
  const predicted=fly(p,vel,omega,-R,0,track)
  assert.ok(predicted,kind)
  if(kind==='rasante')assert.ok(Math.max(...track.map(t=>t.y))<.24,'altura de la rasante')
  if(kind==='interior')assert.ok(Math.abs(shot.curve)>Math.abs(curve),'efecto de interior')
  assert.ok(Math.abs(predicted.p.x-2.19)<.04,kind+' dirección')
  reset(p,vel,omega)
  for(let frame=0;frame<960&&!flags.crossed;frame++)physStep(h)
  assert.ok(Math.hypot(flags.goalX-predicted.p.x,flags.goalY-predicted.p.y)<1e-5,kind+' guía y vuelo')
  runs++
}
console.log('Tiro Libre OK · recepción a dos manos y',runs,'vuelos con tres técnicas en seco y húmedo')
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
