// Generar una vez, o al cambiar la topología de los nueve cuerpos. Solo para desarrollo.
// Las expresiones, los huesos y las coordenadas UV se heredan de la malla de cada atleta.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {MeshoptSimplifier as opt} from 'meshoptimizer'
import {makeSquad,athleteBind} from '../src/tiro-personas.js'
await opt.ready

// Presupuesto en triángulos por material, de izquierda a derecha en orden de distancia.
// Conservamos el cuello, la cara, las manos y los tacos incluso en la grada opuesta.
const budgets={
 body:{1:[145,80],2:[1380,660],3:[3600,1350],4:[1580,510],5:[1100,505],7:[1200,600],10:[1250,420]},
 upper:{0:[2050,1210],1:[1430,730],3:[436,220],11:[206,86]},
 head:{3:[4140,1170],6:[1300,402],8:[450,136],9:[190,94]}
}
function vertexData(g){
 const {position:p,uv,normal:n,skinIndex:id,skinWeight:w}=g.attributes
 const weights=[.16,.16,.16,.07,.07,.15,.15,.15,.15]
 const attrs=new Float32Array(p.count*weights.length)
 // Los cuatro canales codifican cambios de influencia de los huesos alrededor
 // de hombros, rodillas y dedos. No juntar los bordes de prendas distintas.
 for(let i=0;i<p.count;i++){
  const j=i*weights.length
  attrs.set(n.array.subarray(i*3,i*3+3),j)
  attrs.set(uv.array.subarray(i*2,i*2+2),j+3)
  for(let k=i*4;k<i*4+4;k++){
   const joint=id.array[k]
   attrs[j+5+joint%4]+=w.array[k]*(1+(joint%7)*.041)
  }
 }
 return {attrs,weights}
}
function level(g,piece,info,tier){
 const {position:p}=g.attributes,{attrs,weights}=info
 const counts=[],output=[]
 for(const gr of g.groups){
  const m=gr.materialIndex,idx=g.index.array.subarray(gr.start,gr.start+gr.count)
  const budget=budgets[piece][m]?.[tier]
  assert.ok(budget,piece+' material '+m)
  const flags=['Sparse','RegularizeLight']
  // Los pelos sueltos miden menos de un píxel a estas distancias.
  if(m===6||m===10||m===9)flags.push('Prune')
  const [indices]=opt.simplifyWithAttributes(new Uint32Array(idx),p.array,3,attrs,weights.length,weights,null,3*budget,.4,flags)
  assert.ok(indices.length>0&&indices.length%3===0&&indices.length<=gr.count)
  const keep=new Set(idx)
  for(const k of indices)assert.ok(keep.has(k)&&k<65536)
  counts.push(indices.length)
  output.push(...indices)
 }
 const bytes=Buffer.from(Uint16Array.from(output).buffer)
 return {counts,data:bytes.toString('base64')}
}

const squad=makeSquad(athleteBind()),variants=[]
for(const {body,upper,head,variant} of Object.values(squad)){
 const item=variants[variant]={}
 for(const [kind,geo] of Object.entries({body,upper,head})){
  const info=vertexData(geo)
  const levels=[0,1].map(n=>level(geo,kind,info,n))
  item[kind]={vertices:geo.attributes.position.count,original:geo.index.count,levels}
  if(variant===0||variant===1)console.log(variant,kind,'original',geo.index.count/3,levels.map(l=>l.counts.map(n=>n/3)))
 }
 const n=[0,1].map(i=>Object.values(item).flatMap(r=>r.levels[i].counts).reduce((a,c)=>a+c,0)/3)
 console.log(variant,'triángulos',n)
}
const file='src/tiro-indices.js'
fs.writeFileSync(file,'// Generado con node tools/tiro-niveles.mjs. Índices locales de cada material.\nexport default '+JSON.stringify(variants)+'\n')
console.log(file,fs.statSync(file).size,'bytes')
