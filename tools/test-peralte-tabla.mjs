import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {race,advance,gates,cones,step,clamp,track,LENGTH as finish} from '../src/peralte/route.js'
import {boardPose,width,top,AXLE,FLOOR,LENGTH,RADIUS,TRACK} from '../src/peralte/longboard.js'
import {trucks} from '../src/peralte/trucks.js'
import {stance,pushEnd} from '../src/peralte/stance.js'

assert.ok(width(AXLE)<TRACK/2-.028)
assert.ok(width(.30)>width(AXLE))
assert.ok(top(.30,0)<top(.30,.115))
const frame=new Group(),plank=new Group()
const align=trucks(frame,plank)
for(const steering of [-.21,0,.21]){
  align({steering,angle:51})
  assert.equal(frame.children.length,2)
  const [front,rear]=frame.children
  assert.equal(front.rotation.y,-rear.rotation.y)
  const q=new Vector3()
  for(const axle of [front,rear]){
    const wheels=axle.children.filter(o=>o.geometry.type==='LatheGeometry')
    assert.equal(wheels.length,2)
    for(const tire of wheels){
      tire.getWorldPosition(q)
      assert.ok(Math.abs(q.y-RADIUS-FLOOR)<1e-6)
      assert.ok(Math.abs(Math.abs(q.z)-LENGTH/2)<.4)
    }
  }
}
function run(hz,steer,brake){
  const r=race()
  Object.assign(r,{s:1768,v:18,gate:gates.length,cone:cones.length,sector:2})
  for(let i=0;i<hz/2;i++)advance(r,{steer,tuck:0,brake},1/hz,()=>{})
  return r
}
const flat=run(60,0,1)
assert.equal(boardPose(flat).yaw,0)
assert.ok(flat.v<18)
for(const hz of [30,60,120]){
  const start=race(),idle={steer:0,tuck:0,brake:0}
  assert.equal(start.v,0)
  advance(start,{...idle,brake:1,steer:1},.45,()=>{})
  assert.equal(start.s,0)
  assert.equal(start.x,0)
  assert.equal(start.launch,0)
  let peak=0
  for(let i=0;i<4*hz;i++){
    const v=start.v
    advance(start,idle,1/hz,()=>{})
    const shoe=stance(start)
    if(shoe.push>0)assert.ok(shoe.gap<1e-6)
    peak=Math.max(peak,shoe.push)
    assert.ok(start.v-v<=12/hz)
    if(i<.4*hz)assert.ok(start.v<3)
  }
  assert.ok(peak>.98&&start.v*3.6>=44)
  assert.equal(start.launch,pushEnd)
  assert.ok(stance(start).exposure<1e-6)
  const speed=start.v
  for(let i=0;i<5*hz;i++){
    advance(start,{...idle,brake:1},1/hz,()=>{})
    const shoe=stance(start)
    if(start.brake>0)assert.ok(shoe.gap<1e-6&&shoe.across>.2)
    if(i<.08*hz)assert.ok(start.v>=speed)
  }
  assert.equal(start.v,0)
  advance(start,idle,.8,()=>{})
  assert.ok(start.v>0&&stance(start).exposure<.01)
  const left=run(hz,-1,1),right=run(hz,1,1)
  const a=boardPose(left),b=boardPose(right)
  assert.equal(a.yaw,-b.yaw)
  assert.equal(a.lean,-b.lean)
  assert.equal(a.steering,-b.steering)
  assert.ok(left.slide>.4&&left.travel<left.s-1768)
  assert.ok(Math.abs(left.accumulator)<1e-12)
  assert.deepEqual({...left,accumulator:0},run(120,-1,1))
  assert.ok(Math.abs(left.vx)<Math.abs(run(hz,-1,0).vx))
}
const r=race(),dt=1/120
let peak=0
while(!r.finish&&r.t<200){
  const aim=(gates[r.gate]?.x||0)-r.x
  const {curve}=track(r.s),v=r.v,vx=r.vx
  const steer=clamp(aim*.55+curve*v*v*.067,-1,1)
  step(r,{steer,tuck:1,brake:0},dt,()=>{})
  if(!r.shake&&!r.edge&&!r.fall)peak=Math.max(peak,Math.abs((r.vx-vx)/dt+curve*v*v))
  assert.ok(Object.values(boardPose(r)).every(Number.isFinite))
}
assert.equal(r.hits,gates.length)
assert.ok(Math.abs(r.s-finish)<1e-5)
assert.ok(peak<11.2)
console.log('Tabla, ruedas, giro, frenada y derrape simétricos a 30, 60 y 120 Hz. Pico lateral',peak.toFixed(2),'m/s²')
