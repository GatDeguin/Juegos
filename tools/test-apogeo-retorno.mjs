import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {trajectory,transferFraction} from '../src/apogeo/dynamics.js'
import {Segment} from '../src/apogeo/voyage.js'

const burn=new Segment('burn'),entry=new Segment('entry'),chute=new Segment('chute')
assert.equal(burn.next,'entry')
assert.equal(burn.tick(1.45,true,false),false)
assert.equal(burn.tick(1.45,true,true),true)
assert.equal(entry.seconds,19)
assert.equal(entry.next,'chute')
assert.equal(chute.next,'canopy')
assert.equal(chute.tick(1.25,false,true),false)
assert.equal(chute.tick(1.25,true,true),true)
assert.equal(entry.flight.altitude,408000)
assert.equal(chute.flight.altitude,3200)
assert.equal(entry.flight.speed,7650)
assert.equal(transferFraction,.2)
const epsilon=1e-6
const [left,mid,right]=[-epsilon,0,epsilon].map(x=>trajectory(transferFraction+x))
assert.equal(mid.altitude,120000)
entry.tick(3.8,false,false)
assert.deepEqual(entry.flight,mid)
assert.ok(Math.abs(left.altitude+right.altitude-2*mid.altitude)/epsilon<30)
for(const k of ['speed','heat','load'])assert.ok(Math.abs(right[k]-left[k])<.001,k)

for(const hz of [30,60,120]){
 const q=new Segment('entry'),radio=[]
 let prev=q.flight,step=0
 for(let i=1;i<=19*hz+1;i++){
  const done=q.tick(1/hz,false,false),f=q.flight
  assert.ok(f.altitude<=prev.altitude&&f.descent>=prev.descent)
  step=Math.max(step,prev.altitude-f.altitude)
  if((f.heat>.24)!==(prev.heat>.24))radio.push(q.age)
  prev=f
  if(done)break
 }
 assert.deepEqual(q.flight,chute.flight)
 assert.ok(Math.abs(q.age-19)<=1/hz+1e-8)
 assert.ok(step*hz<114000)
 assert.equal(radio.length,2)
 assert.ok(3.8<radio[0]&&radio[1]<q.radio.find(([,n])=>n===11)[0])
 console.log(hz+' Hz · paso máximo '+step.toFixed(1)+' m · sin señal de '+radio.map(t=>t.toFixed(2)).join(' a ')+' s')
}
if(process.argv.includes('--unit'))process.exit(0)

// Exercise the actual cockpit shader in memory, without a packaged game,
// saved checkpoints, microphone or camera.
const code=buildSync({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {cockpit} from './src/apogeo/homeward.js'
 import {Segment} from './src/apogeo/voyage.js'
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(58,16/9,.035,380)
 const w=new T.WebGLRenderer({preserveDrawingBuffer:true})
 w.setSize(768,432)
 sc.background=new T.Color(0x0b1629)
 sc.add(new T.HemisphereLight(0xffffff,0x807c74,1.25))
 const unit=cockpit(sc)
 let layer
 unit.root.traverse(o=>{if(o.material?.uniforms?.km)layer=o})
 window.draw=(time)=>{
  const q=new Segment('entry')
  q.tick(time,false,false)
  unit.pose(cam,q,time,false)
  w.render(sc,cam)
  const gl=w.getContext(),data=new Uint8Array(4),u=layer.material.uniforms
  gl.readPixels(384,216,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return {km:u.km.value,heat:u.heating.value,d:u.descent.value,error:gl.getError(),pixel:[...data]}
 }
`}}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true}),errors=[],pixels=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addScriptTag({content:code})
 for(const t of [0,1.9,3.8,8,11,14,19]){
  const r=await page.evaluate(t=>window.draw(t),t),f=trajectory(t/19)
  assert.deepEqual(errors,[])
  assert.equal(r.error,0)
  assert.equal(r.km,f.altitude/1000)
  assert.equal(r.d,f.descent)
  assert.equal(r.heat,Math.sqrt(f.heat))
  pixels.push(r.pixel)
 }
 assert.deepEqual(pixels[0],[11,22,41,255])
 assert.ok(new Set(pixels.map(String)).size>=5)
 console.log('Cabina y ventanilla · 7 muestras WebGL sin errores, de 408 a 3,2 km')
}finally{await browser.close()}
