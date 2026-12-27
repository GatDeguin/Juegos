import assert from 'node:assert/strict'
import {Partido,G} from '../src/tercer-toque/src/logica.js'
const totals={filas:0,propios:0,centrados:0,altos:0,lejos:0,manos:0,conSalto:0,desvio:0}
const casos=[]
const blanco={sinSalto:0,desviado:0,tarde:0}
for(const [nombre,demora,hx] of [['sinSalto',-1,0],['desviado',.35,.71],['tarde',.012,0]]){
 for(let i=1;i<=40;i++){
   const P=new Partido({sede:'galpon',semilla:i,nivel:0,modo:'bloqueo'})
   P.dar('bloqueo')
   for(let j=0;j<125&&P.fase==='juego';j++){
     const m=P.yo;m.hx=hx
     if(P.acc?.k==='blo'&&!m.salto&&P.acc.t-P.t<demora){
       m.salto=.62;m.tc=P.t+Math.sqrt(2*.62/G)
     }
     P.paso(1/60)
     if(P.ev.some(e=>e.k==='toque'&&e.j===P.yo&&e.kind==='bloqueo')){blanco[nombre]++;break}
     if(P.B.p[1]<-.24||P.contacto==='bloqueo')break
   }
 }
}
console.log('Controles negativos',blanco)
assert.deepEqual(blanco,{sinSalto:0,desviado:0,tarde:0})
for(let i=1;i<=120;i++){
 const P=new Partido({sede:'galpon',semilla:i,nivel:0,modo:'bloqueo',hasta:100})
 P.dar('bloqueo')
 const m=P.yo
 const old=P.bloquear.bind(P)
 P.bloquear=()=>{
   if(P.lado!==0||!P.acc||P.acc.k!=='blo')return old()
   const dx=P.B.p[0]-m.x,dist=Math.abs(dx),y=Math.abs(m.y),h=P.B.p[2],altura=2.42+m.z
   const result=old()
   totals.filas++
   if(m.z>.12)totals.conSalto++
   if(h>altura+.04)totals.altos++
   if(y>1.13)totals.lejos++
   if(dist<.29)totals.centrados++
   if(result)totals.manos++
   if(result&&P.ult===m)totals.propios++
   if(casos.length<6)casos.push([i,...[dx,y,h,altura].map(q=>Number(q.toFixed(3))),result?P.ult?.id:'-'])
   return result
 }
 for(let j=0;j<140&&P.fase==='juego';j++){
   if(P.acc?.k==='blo'&&!m.salto&&P.acc.t-P.t<.35){
     m.salto=.62;m.tc=P.t+Math.sqrt(2*.62/G)
   }
   P.paso(1/60)
   if(P.B.p[1]<-.24||P.contacto==='bloqueo')break
 }
}
console.log(totals,casos)
if(!process.argv.includes('--medir')){
 assert.ok(totals.filas>50)
 assert.ok(totals.propios>100)
 assert.equal(totals.lejos,0)
}