import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const source=buildSync({entryPoints:['src/vision/tracking.ts'],format:'esm',bundle:true,write:false}).outputFiles[0].text
const {Tracking}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const t=new Tracking({videoWidth:960,videoHeight:540})
t.response=1.03
let raw=0,filtered=0,maxError=0
for(let frame=0;frame<115;frame++){
  const stamp=(frame+1)*33
  const target=.24+Math.max(0,frame-75)*.012
  const shake=.0017*Math.sin(7.3*frame)
  const sample=Array.from({length:21},(_,i)=>({x:target+shake+(i===8?.03:i===4?.025:0),y:.42-.002*i,z:0}))
  const pts=t.filter(1,sample,stamp,30,frame===0)
  t.sampleAt[1]=stamp
  const error=pts[0].x-target
  assert.ok(Math.abs(pts[8].x-pts[4].x-.005)<1e-8)
  if(frame>=5&&frame<75){raw+=shake**2;filtered+=error**2}
  if(frame>=75)maxError=Math.max(maxError,Math.abs(error))
}
assert.ok(filtered<raw*.5)
assert.ok(maxError<.012)
console.log('Reticle jitter ratio',Math.sqrt(filtered/raw).toFixed(3),'maximum reach error',maxError.toFixed(4))
const sample=Array.from({length:21},()=>({x:.224,y:.561,z:0}))
assert.deepEqual(t.filter(1,sample,5000,31,true),sample)
console.log('Pinch preserved and stale sample discarded')
