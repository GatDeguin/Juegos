// Ensayo reproducible de pelotón con la física, rivales, cinta y cronometraje de juego a 240 Hz.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Juego,CAL,CIRCUITOS} from '../src/polvareda/src/juego.js'
import {Pista,Terreno} from '../src/polvareda/src/pista.js'
import {HZ} from '../src/polvareda/src/fisica.js'
import {perfilVel} from '../src/polvareda/src/ia.js'
import {rng} from '../src/polvareda/src/mate.js'
const base=!!process.env.MEDIR
const data=[]
for(const def of CIRCUITOS.filter(d=>!process.env.PISTA||process.env.PISTA===d.id)){
 const p=new Pista(def),ter=new Terreno(p)
 for(const pc of ter.generar())void pc
 perfilVel(p,ter)
 for(const seed of (process.env.SEMILLAS||'31').split(',').map(Number)){
  Math.random=rng(seed)
  const n=def.id==='salina'?2:3
  const J=new Juego(null,{calidad:'alto',marcas:false,dif:'cachorro',susp:1,nombre:'Ensayo',num:41})
  Object.assign(J,{p,ter,def,cal:CAL.alto,esc:{add(){}},rig:()=>({nuevo(){}}),gatera(){},cam:{c:{position:{x:0,z:0}},golpe(){}},polvo:{limpiar(){},impacto(){}},confeti(){},mundo:{}})
  J.preparar('carrera')
  J.inp.gas=1
  if(process.env.AUTO)J.auto='si'
  const red=v=>+v.toFixed(3),L=p.L,ev=[],post=[],fallas=[],proximos=[]
  const actor=J.yo,ms=J.cor.map(c=>c.m),m=actor.m
  let foto,orden,final,comprobaciones=0,mesa=0,min=99,minInicio=99,par=0,parYo=0,largada=0,caidas=0,cortes=0
  const lento=ms.map(()=>({t:0,detenido:0,s:8})),vueltas=[]
  J.ui={suceso(t,d){
   if(foto)post.push(t)
   if(t==='fin'){foto=actor.pts;orden=J.orden().map(c=>c.n);final=red(J.tC)}
   if(t==='vuelta')vueltas.push(red(d.t))
   if(t==='caida')caidas++
   if(t==='caida'||t==='salto'||t==='fin')ev.push([red(J.tC),t,red(m.s%L),d.q||red(d.dist||0),d.pts||0,!!d.tajo])
  }}
  const salida=()=>J.orden().map(c=>[c.n,red(c.fin),Math.round(c.m.s),Math.round(c.m.vel)])
  let llegadas
  const traza=[]
  for(let k=0;k<300*HZ;k++){
   J.paso()
   if(J.fase==='gatera')continue
   if(actor.fin){
    if(!llegadas)llegadas=salida()
    if(J.tC>actor.fin+4)break
    continue
   }
   if(k%4)continue
   for(let i=0;i<ms.length;i++){
    const a=ms[i],l=lento[i]
    if(Math.abs(a.s-l.s)>3||a.cai){l.t=J.tC;l.s=a.s}
    else if(!J.cor[i].fin)l.detenido=Math.max(l.detenido,J.tC-l.t)
    if(a.cai)continue
    for(let j=i+1;j<ms.length;j++){
     const b=ms[j],dx=b.x-a.x,dz=b.z-a.z
     if(b.cai||Math.abs(b.y-a.y)>.95||Math.abs(dx)>3||Math.abs(dz)>3)continue
     comprobaciones++
     const d=Math.hypot(dx,dz)
     if(d<min){min=d;proximos.push([red(J.tC),i,j,red(d),red(a.s),red(b.s)])}
     if(J.tC<6)minInicio=Math.min(d,minInicio)
     // Dos testigos objetivos: centros de pilotos y distancia entre los ejes de rueda.
     if(d<.78){par++;if(!i)parYo++;if(J.tC<6)largada++}
     if(Math.abs(a.y-b.y)<.42&&Math.abs(a.hx*b.hx+a.hz*b.hz)>.93&&Math.abs(dx*a.rx+dz*a.rz)<.19&&Math.abs(dx*a.hx+dz*a.hz)<1.93)cortes++
    }
   }
   if(k%120===0)traza.push(ms.map(a=>[red(a.s),red(a.d),red(a.vel),red(a.cai)]))
  }
  for(const [i,e] of ev.entries()){
   if(e[1]==='salto'&&ev[i+1]?.[1]==='caida'&&ev[i+1][0]-e[0]<1.2)fallas.push([e,ev[i+1]])
  }
  const r={id:def.id,seed,final,foto,post,vueltas,caidas,comprobaciones,min:red(min),minInicio:red(minInicio),par,parYo,largada,cortes,detenidos:lento.map(l=>red(l.detenido)),tajo:ev.filter(e=>e[5]||e[3]==='tajo'),fallas,llegadas:llegadas||salida(),podio:J.orden().map(c=>c.n)}
  console.log(JSON.stringify(r))
  data.push({...r,ev,proximos,traza})
  if(!base){
   assert.ok(final,'No cruzó la meta')
   assert.equal(actor.pts,foto)
   assert.equal(vueltas.length,n)
   assert.ok(Math.abs(actor.vs.slice(1).reduce((a,b)=>a+b)-actor.fin)<1e-7)
   assert.deepEqual(post,[])
   assert.deepEqual(r.podio,orden)
   assert.equal(par,0)
   assert.equal(cortes,0)
  }
 }
}
if(process.env.ARCHIVO)fs.writeFileSync(process.env.ARCHIVO,JSON.stringify(data))
