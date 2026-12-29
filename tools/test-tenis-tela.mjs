import assert from 'node:assert/strict'
import * as T from 'three-tenis'
import {balance,sportsFabric} from '../src/tenis-movimiento.js'

// Mismo frenado y viento en ambos sentidos. Reproducir una pose congelada
// comprueba que no dependemos del estado actual del integrador ni del reloj.
function run(hz,side=1,reduced=false){
  const p={side,vx:0,vz:0,v:{amp:0,run:0}},rig={opts:{}}
  const wind={x:0,z:0,mag:0}
  sportsFabric(T,new T.MeshStandardMaterial(),rig)
  const read=v=>{
    rig.updateCloth(v)
    return Array.from(rig.fabric.uHem.value)
  }
  const dt=1/hz
  let high=0,low=0,frame,snapshot,peakSpeed=0,previous
  for(let i=0;i<hz*4;i++){
    const t=i*dt
    p.vx=side*(t<.5?8*t:t<1?4:Math.max(0,4-16*(t-1)))
    p.vz=p.vx*.29
    p.v.turn=.2*p.vx*side
    p.v.run=t*9;p.v.amp=Math.abs(p.vx)/4
    wind.x=t<1?side*2:0;wind.mag=Math.abs(wind.x)
    balance(p,dt,wind,reduced)
    const a=read(p.v)
    assert.equal(a.length,24)
    assert.ok(a.every(Number.isFinite))
    if(i===hz){frame={...p.v};snapshot=a}
    if(previous)peakSpeed=Math.max(peakSpeed,...a.map((x,j)=>Math.abs(x-previous[j])/dt))
    previous=a
    high=Math.max(high,...a);low=Math.min(low,...a)
  }
  assert.deepEqual(read(frame),snapshot)
  assert.ok(high<=.024001&&low>=-.004001)
  assert.ok(previous.every(x=>Math.abs(x)<1e-5))
  assert.ok(peakSpeed<.46)
  if(reduced)assert.equal(high-low,0)
  else assert.ok(high>.01&&low<-.002)
  return {snapshot,peakSpeed,high,low}
}
const control=run(240)
for(const hand of ['right','left']){
  const rig={opts:{},hand}
  sportsFabric(T,new T.MeshStandardMaterial(),rig)
  const pose={extension:1,turn:-.31}
  rig.updateCloth(pose)
  const pull=rig.fabric.uPull.value.toArray()
  assert.deepEqual(pull,[hand==='right'?-1:1,-.31])
  rig.updateCloth({through:.5,turn:.64})
  assert.notDeepEqual(rig.fabric.uPull.value.toArray(),pull)
  rig.updateCloth(pose)
  assert.deepEqual(rig.fabric.uPull.value.toArray(),pull)
}
function impulse(load,reduced=false){
  const p={side:1,vx:0,vz:0,v:{amp:0,run:0},strike:{load,side:1}}
  const wind={x:0,z:0,mag:0}
  balance(p,1/120,wind,reduced)
  const first=p.v.hem3
  assert.equal(p.v.hem15,0)
  for(let i=0;i<4;i++)balance(p,1/120,wind,reduced)
  return [first,p.v.hem15]
}
assert.deepEqual(impulse(1,true),[0,0])
assert.ok(impulse(1)[0]>impulse(.3)[0]&&impulse(.3)[1]>0)
for(const hz of [30,60,90,144]){
  const a=run(hz)
  assert.deepEqual(run(hz,-1).snapshot,a.snapshot)
  run(hz,1,true)
  const drift=Math.max(...a.snapshot.map((x,i)=>Math.abs(x-control.snapshot[i])))
  assert.ok(drift<.004,'Desvío en metros '+drift)
  console.log(hz+' Hz · máximo '+(a.high*1000).toFixed(2)+' mm · diferencia a 1 s '+(drift*1000).toFixed(2)+' mm')
}
