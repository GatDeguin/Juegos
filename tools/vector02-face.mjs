// La grada mantiene sus 404 triángulos. Sólo los pasajeros cercanos necesitan
// conservar la oclusión entre labios, dientes, párpados y globos oculares.
import {MeshoptSimplifier as opt} from 'meshoptimizer'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {gnmHead} from '../src/gnm/cabeza.js'
import raw from '../src/gnm/anatomia.js'

await opt.ready
const faces=[0,1,4,5,2,7].map(id=>gnmHead(T,{id,hair:false,facialHair:false}))
const ref=faces[0],p=ref.attributes.position.array
const shade=Buffer.from(raw.shade,'base64'),flags=Buffer.from(raw.flags,'base64')
const muscles=ref.morphAttributes.position
const cost=[],remap=new Map(),tri=[]
const pack=a=>Buffer.from(a.buffer).toString('base64')
for(let i=0;i<flags.length;i++){
  const f=flags[i]
  cost.push(...ref.attributes.normal.array.subarray(3*i,3*i+3),shade[i]/255,
    f&1?1:0,f&2?1:0,f&128?1:0,
    ...muscles.map(m=>m.getY(i)*1000))
}
for(const [k,group] of ref.groups.entries()){
  const indices=ref.index.array.slice(group.start,group.start+group.count)
  // Proteger por separado las piezas internas. Un solo límite sobre toda la
  // boca elimina antes los incisivos que la nuca por su menor superficie.
  const [out]=opt.simplifyWithAttributes(indices,p,3,new Float32Array(cost),12,
    [.0006,.0006,.0006,.005,.014,.014,.007,.0015,.0003,.0003,.0004,.0004],
    null,3*[2730,410,440][k],.25,['Permissive'])
  for(const i of out){
    if(!remap.has(i))remap.set(i,remap.size)
    tri.push(remap.get(i))
  }
}
const ids=[...remap.keys()]
const base=[],tag=[]
for(const i of ids){
  tag.push(flags[i],shade[i])
  for(let k=0;k<3;k++)base.push(Math.round(100000*p[i*3+k]))
}
// Misma topología para todas las personas y todas las expresiones. La
// escala por eje deja precisión submilimétrica aun al abrir la mandíbula.
function delta(data,reference){
  const step=[0,0,0]
  const d=[]
  for(const i of ids)for(let k=0;k<3;k++){
    const j=i*3+k,v=data[j]-(reference?reference[j]:0)
    d.push(v)
    step[k]=Math.max(step[k],Math.abs(v)/127)
  }
  return [step,pack(Int8Array.from(d,(v,j)=>Math.round(v/step[j%3])))]
}
assert.ok(ids.length<2300&&tri.length<11000)
const result={
  index:pack(new Uint16Array(tri)),points:pack(new Int16Array(base)),tag:pack(new Uint8Array(tag)),
  identities:faces.slice(1).map(f=>delta(f.attributes.position.array,p)),
  eyes:faces.map(f=>f.userData.gnm.eye[0][0]),
  motions:muscles.map(m=>delta(m.array))
}
const content='// Google GNM OpenXR Head 4.0, Apache-2.0. Derivado con tools/vector02-face.mjs.\nexport default '+JSON.stringify(result)+'\n'
const output='src/vector02/civil-gnm.js'
if(process.argv.includes('--check'))assert.ok(readFileSync(output,'utf8').replaceAll('\r','')===content)
else writeFileSync(output,content)
console.log(ids.length,'vértices,',tri.length/3,'triángulos,',Buffer.byteLength(content),'bytes')
