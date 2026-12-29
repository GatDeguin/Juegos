import assert from 'node:assert/strict'
import {Partido,Pelota,SEDES,azar,DT,R,lanzar,predecir} from '../src/tercer-toque/src/logica.js'
import {normal,impacto,apoyar} from '../src/tercer-toque/src/fisica.js'
import {Huellas} from '../src/tercer-toque/src/huellas.js'

const azar1=azar(271)
const energia=B=>Math.hypot(...B.v)**2+2/3*R*R*Math.hypot(...B.w)**2
const vec=r=>Array.from({length:3},()=>r*(2*azar1()-1))
for(let i=0;i<2000;i++){
  const B=new Pelota()
  B.v=vec(25);B.w=vec(80)
  const antes=energia(B)
  impacto(B,normal(...vec(1)),azar1(),azar1())
  assert.ok(energia(B)<=antes+1e-9)
}
function giro(w,sede){
  const B=new Pelota()
  B.v=[5,0,-8];B.w=[0,w,0]
  apoyar(B,SEDES[sede],[0,0,1],DT)
  return B
}
assert.ok(giro(36,'galpon').v[0]>giro(-36,'galpon').v[0]+2)
assert.ok(energia(giro(0,'playa'))<energia(giro(0,'galpon'))*.17)
for(const sede of Object.keys(SEDES)){
  const P=new Partido({sede})
  Object.assign(P.B,{p:[0,1,R],v:[1,2,-5],viva:true})
  for(let i=0;i<2400;i++)P.sub(DT)
  assert.equal(energia(P.B),0)
  assert.equal(P.B.p[2],R)
  assert.ok(P.ev.filter(e=>e.k==='piso').length<12)
}

let errorMax=0,objetivoMax=0
for(const sede of Object.keys(SEDES))for(let i=0;i<12;i++){
  const P=new Partido({sede})
  const B=P.B,T=1.39+i*.021
  Object.assign(B,{viva:true,p:[1,-7.5,2.6],flota:i%2,fase:azar1()*6.28,reloj:azar1()*4,w:i%2?[0,0,0]:[-34,3,7]})
  const b=[-2+azar1()*4,7,R]
  B.v=lanzar(B,B.p,b,T,B.w,P.S.viento)
  const copia=JSON.stringify(B),q=predecir(B,R,P.S.viento)
  assert.equal(JSON.stringify(B),copia)
  while(!P.ev.length&&P.t<3)P.sub(DT)
  const e=P.ev[0]
  assert.equal(e.k,'piso')
  assert.ok(Math.abs(e.t-q.t)<=DT+.0001)
  const dist=a=>Math.hypot(...e.p.map((x,j)=>x-a[j]))
  errorMax=Math.max(errorMax,dist(q.p))
  objetivoMax=Math.max(objetivoMax,dist(b))
}
assert.ok(errorMax<.001&&objetivoMax<.003)

function red(z,hz,s=1){
  const P=new Partido()
  Object.assign(P.B,{viva:true,p:[0,-s*.3,z],v:[0,s*15,0]})
  for(let i=0;i<hz/5;i++)P.paso(1/hz)
  assert.ok(Math.abs(Math.hypot(...P.B.q)-1)<1e-9)
  return {v:P.B.v,q:P.B.q,p:P.B.p,red:P.tejido.y,ev:P.ev}
}
for(const s of [-1,1]){
  const fuerte=red(2.15,30,s),tope=red(2.43,30,s),roce=red(2.50,30,s)
  assert.deepEqual(fuerte,red(2.15,60,s))
  assert.deepEqual(fuerte,red(2.15,120,s))
  assert.equal(fuerte.ev.length,1)
  assert.equal(fuerte.ev[0].borde,false)
  assert.ok(fuerte.ev[0].impulso*s>0&&fuerte.v[1]*s<0)
  assert.ok(tope.ev[0].borde&&tope.v[1]*s<0)
  assert.ok(roce.ev[0].borde&&roce.v[1]*s>0&&roce.v[2]>0)
  assert.equal(red(2.55,30,s).ev.length,0)
}
function mano(x,z,semilla=1){
  const P=new Partido({semilla})
  P.fase='juego'
  Object.assign(P.B,{p:[x,-.02,z],v:[0,-18,-4]})
  Object.assign(P.yo,{x:0,y:-.68,z:.6,a:'blo'})
  assert.ok(P.bloquear())
  return P.B.v
}
assert.deepEqual(mano(.15,2.8),mano(.15,2.8,140))
assert.ok(mano(.15,2.8)[2]<0&&mano(.15,2.8)[1]>0)
assert.ok(mano(.15,3.05)[2]>0&&mano(.15,3.05)[1]<0)
assert.ok(mano(.30,2.8)[0]>6&&mano(-.30,2.8)[0]<-6)

// Veredicto en el punto barrido, repetición sin volver a contar el punto.
for(const dx of [-.03,.03]){
  const P=new Partido({sede:'playa',alt:()=>.043})
  P.fase='juego';P.ult=P.yo
  Object.assign(P.B,{p:[P.S.w+R*.8+dx,1,R+.044],v:[17,0,-12],viva:true})
  P.paso(.1)
  const ev=P.ev.filter(e=>e.k==='punto')
  assert.equal(ev.length,1)
  assert.equal(ev[0].por,dx<0?'piso':'fuera')
  assert.equal(P.ev.find(e=>e.k==='piso').p[2],R+.043)
}
const h=new Huellas({add(){}})
h.pisar(0,1,1,1,0,1,.4,2)
assert.equal(h.historia.length,0)
h.pisar(0,2,1,1,0,1,0,2)
h.ver(h.historia,2,2)
const a=h.historia,primera=h.datos.slice()
assert.ok(primera.some(v=>v<110))
h.pique({t:3,p:[0,-3,R],deriva:[2,0],normal:10})
h.ver(h.historia,3.1,2)
assert.ok(h.granos.visible)
assert.notDeepEqual(h.datos,primera)
h.ver(a,2,2)
assert.deepEqual(primera,h.datos)
assert.ok(!h.granos.visible)
console.log({impactos:2000,vuelos:48,errorMax,objetivoMax,redHz:[30,60,120],repeticion:'OK'})
