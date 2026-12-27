import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import * as T from 'three'
import {CIRCUITOS} from '../src/polvareda/src/circuitos.js'
import {Pista,Terreno} from '../src/polvareda/src/pista.js'
import {Moto} from '../src/polvareda/src/fisica.js'
import {BRUTO,mallas} from '../src/polvareda/src/recursos.js'
import {Rig,discoRueda} from '../src/polvareda/src/moto3d.js'
BRUTO['moto.bin']=gzipSync(readFileSync('src/polvareda/assets/moto.bin')).toString('base64')
const modelo=await mallas('moto.bin'),p=new Pista(CIRCUITOS[0]),t=new Terreno(p)
for(const _ of t.generar()){}
for(const pov of [true,false]){
 const m=new Moto(t).poner(12,0,12),r=new Rig(modelo,new T.MeshStandardMaterial(),discoRueda())
 let n=0,suma=0,max=0,brazo=0,clava=0,exceso
 for(let i=0;i<1800;i++){
  const f=i/60
  Object.assign(m,{apoyo:Math.sin(f*1.7),gx:.5+.5*Math.sin(f*3),g0:Math.cos(f*3.4),roll:.83*Math.sin(f*3),pre:.5+.5*Math.cos(f*1.9),vy:1.4*Math.sin(f*8),cf:.2+.1*Math.sin(f*7),aire:i%300>215?1:0,yo:i%300>215?.73*Math.sin(f*4):0})
  r.actualizar(m,1/60,{pov});r.ubicar(m);r.sellar()
  for(const k of ['L','R']){
   const b=r.J['ho'+k],c=r.J['co'+k],u=r.J['mu'+k]
   const a=new T.Vector3(...modelo._.grips[k][0]).applyMatrix4(r.mFr)
   const h=new T.Vector3().setFromMatrixPosition(r.g['mano'+k].matrix)
   const d=a.distanceTo(h)
   if(d>max){max=d;exceso=i}
   if(d>.003)clava++
   suma+=d;n++;brazo=Math.max(brazo,Math.abs(c.distanceTo(u)-.275),Math.abs(c.distanceTo(b)-.30))
  }
 }
 console.log({pov,n,max,exceso,media:suma/n,clava,brazo})
 if(!process.env.MEDIR){assert.ok(max<.003);assert.ok(brazo<1e-5)}
}
