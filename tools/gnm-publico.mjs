// Malla reducida de Google GNM 4.0 para las gradas. Generar al cambiar el modelo.
import {MeshoptSimplifier} from 'meshoptimizer'
import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {gnmHead} from '../src/gnm/cabeza.js'
await MeshoptSimplifier.ready
const b64=a=>Buffer.from(a.buffer).toString('base64')
const byte=v=>Math.max(0,Math.min(255,Math.round(v*170)))
function reducir(id){
 const g=gnmHead(T,{id,hair:false,facialHair:id!==5&&id!==2})
 const {position,normal,color}=g.attributes,indices=g.index.array.slice(0,g.groups[0].count)
 const p=position.array,atr=[]
 for(let i=0;i<position.count;i++){
  const [x,y,z]=p.subarray(3*i,3*i+3)
  const v=color.array.slice(3*i,3*i+3)
  // Cejas, sien, boca y cabello quedan en el mismo orden que los vértices.
  const ceja=z>-.02?Math.exp(-(((y-.018+.006*(Math.abs(x)-.029)*38)/.005)**2+((Math.abs(x)-.032)/.021)**4)):0
  const ojo=z>-.018?Math.exp(-((y/.009)**2+((Math.abs(x)-.031)/.015)**2)):0
  const pelo=y>.058+Math.sin(x*89+id*2)*.006+.11*Math.min(0,(z+.012)*9)-.04*Math.min(1,Math.max(0,(Math.abs(x)-.049)*39))&&y>-.08
  for(let k=0;k<3;k++)atr.push(pelo?(.079+.067*Math.cos(x*71+z*25)**2)*[1,.88,.77][k]:v[k]*(1-.81*ceja)*(1-.49*ojo))
  atr.push(...normal.array.subarray(3*i,3*i+3))
 }
 const [tri]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(indices),p,3,new Float32Array(atr),6,[.002,.003,.001,.0005,.0005,.0005],null,3*404,.76,['Permissive'])
 const P=[],C=[],I=[],V=new Map()
 for(const i of tri){
  if(!V.has(i)){
   V.set(i,P.length/3)
   for(let k=0;k<3;k++){
    P.push(Math.round(p[i*3+k]*100000))
    C.push(byte(atr[6*i+k]))
   }
  }
  I.push(V.get(i))
 }
 assert.ok(P.length>200&&I.length<2000)
 console.log('GNM',id,P.length/3,'vértices,',I.length/3,'triángulos')
 return [b64(new Int16Array(P)),b64(new Uint8Array(C)),b64(new Uint16Array(I))]
}
const m=[0,1,4,5,2,7].map(reducir)
fs.writeFileSync('src/gnm/grada-datos.js','// Google GNM v4.0, Apache-2.0. Simplificación de tools/gnm-publico.mjs\nexport default '+JSON.stringify(m)+'\n')
