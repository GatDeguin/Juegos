import assert from 'node:assert/strict'
import {CIRCUITOS,Juego} from '../src/polvareda/src/juego.js'
import {Pista,Terreno} from '../src/polvareda/src/pista.js'
import {Moto,entrada,DT} from '../src/polvareda/src/fisica.js'
import {perfilVel} from '../src/polvareda/src/ia.js'
import {confirmar,cruce} from '../src/polvareda/src/carrera.js'
import {choques,reincorporar} from '../src/polvareda/src/peloton.js'
const p=new Pista(CIRCUITOS[0]),t=new Terreno(p)
for(const x of t.generar())void x
perfilVel(p,t)
function tajo(v,forzar=false){
 const m=new Moto(t,{tol:1.35,asist:.95}).poner(455,0,v)
 const yo={m,pts:0},J=new Juego(null,{})
 Object.assign(J,{p,ter:t,yo,tC:0,cam:{c:{position:{x:0,z:0}},golpe(){}},polvo:{impacto(){}},mundo:{},usados:{},envSeg:0,cadena:0,mejorSalto:0,eventos:[]})
 const inp={...entrada()}
 const toques=[]
 let puntos=0,cobro=0
 for(let k=0;k<6/DT;k++){
  J.tC+=DT;m.paso(inp)
  if(m.s>462)inp.gas=.45
  if(forzar&&k===toques[0]?.k+65)m.caer('cola')
  for(const e of m.ev){
   J.suceso(yo,e)
   if(e.t==='aterriza')toques.push({...e,k})
  }
  m.ev.length=0
  confirmar(J)
  if(yo.pts>puntos){puntos=yo.pts;cobro=k}
  if(m.cai)break
 }
 return {v,vuelo:+toques[0].dist.toFixed(2),cal:toques[0].cal,caida:m.causa||'',pts:puntos,demora:cobro?+((cobro-toques[0].k)*DT).toFixed(3):0,rebote:+(toques[1]?.dist||0).toFixed(2),tajo:J.eventos.filter(a=>a.d.tajo).length,record:J.mejorSalto}
}
const casos=Array.from({length:15},(_,i)=>tajo(11+i)),fallo=tajo(23,true)
console.table([...casos,fallo].map(({record,...a})=>a))
for(const a of casos){
 if(a.caida||a.vuelo<28){assert.equal(a.pts,0);assert.equal(a.record,0);assert.equal(a.tajo,0)}
 if(a.v>=21){assert.equal(a.tajo,1);assert.ok(a.pts>=300&&a.demora>=.52&&a.demora<2.6)}
}
assert.equal(fallo.pts,0);assert.equal(fallo.record,0)
const a=new Moto(t).poner(18,0,16),b=new Moto(t).poner(19.9,0,5)
choques([a,b],DT)
assert.ok(a.vel<14&&a.vx*a.hx+a.vz*a.hz<14&&b.vx*b.hx+b.vz*b.hz>8)
assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2.1)
b.poner(18,.03,8);b.y+=2
const antes=[a.x,b.x,a.z,b.z]
choques([a,b],DT)
assert.deepEqual([a.x,b.x,a.z,b.z],antes)
b.poner(18,0,12)
reincorporar(b,[a,b],5)
assert.ok(b.s<=18.1&&Math.hypot(a.x-b.x,a.z-b.z)>2.55)
const m=c=>({m:{s:c},vs:[0],tv:0})
const u=m(136.08),z=m(136.03)
for(const c of [u,z])cruce(c,135.96,36,100,1,11,DT)
assert.ok(u.fin<z.fin&&u.fin<11)
console.log('Alcance, sobrevuelo, reincorporación y orden de llegada dentro del mismo paso OK')
