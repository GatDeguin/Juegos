// node tools/test-filo-costes.mjs [directory containing valley-before.js and powder-before.js]
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ridges} from '../src/filo/valley.js'
import {powder} from '../src/filo/powder.js'
import {course,initial,simulate,dt} from '../src/filo/mountain.js'

const prior=process.argv[2]
const old=name=>import(pathToFileURL(resolve(prior,name+'-before.js')).href)
const [r0,p0]=prior?[(await old('valley')).ridges,(await old('powder')).powder]:[null,null]
const geo=ridges()
assert.ok(geo.attributes.position.array.every(Number.isFinite))
assert.ok(geo.attributes.position.count<65535)
if(r0){
 const g=r0()
 for(const attrib of ['position','normal'])assert.deepEqual(g.attributes[attrib].array,geo.attributes[attrib].array)
 assert.deepEqual(g.index.array,geo.index.array)
}
const med=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
const samples=[[],[]]
for(let i=0;i<12;i++)for(const k of (i%2?[1,0]:[0,1])){
 const build=k?ridges:r0
 if(!build)continue
 const t=performance.now()
 const g=build()
 if(i>2)samples[k].push(performance.now()-t)
 g.dispose()
}
console.log('Ridges ms median (9 builds)',samples.map(med))
const fx=powder(new T.Scene()),before=p0?.(new T.Scene())
const c=course(0),s=initial(),history=[]
const buffers=fx=>[...Object.values(fx.snow.geometry.attributes),...Object.values(fx.trail.geometry.attributes),fx.trail.geometry.index]
let total=0,requested=0,frames=0
for(let i=0;i<1200;i++){
 simulate(c,s,{turn:Math.sin(i*.008)*.58,tuck:.25,brake:i>=620&&i<690?1:0,skid:0,spin:0,jump:i===861,assist:true},dt,()=>{})
 if(i%4)continue
 history.push({...s})
 const args=[c,s,history,history.length-1,c.climate(s.d),540,false,1]
 fx.update(...args);before?.update(...args)
 if(before)for(const k of ['snow','trail']){
  assert.equal(fx[k].geometry.drawRange.count,before[k].geometry.drawRange.count)
 }
 buffers(fx).forEach((a,j)=>{
  if(before)assert.deepEqual(a.array,buffers(before)[j].array)
  const active=j<3?fx.snow.geometry.drawRange.count*a.itemSize:j===5?fx.trail.geometry.drawRange.count:0
  const count=a.updateRanges[0]?.count||0
  assert.ok(count<=a.array.length&&count>=active)
  requested+=count*a.array.BYTES_PER_ELEMENT
  total+=a.array.byteLength
 })
 frames++
}
console.log({frames,total,requested,percentSaved:(100-100*requested/total).toFixed(2)})
assert.ok(requested<total)
