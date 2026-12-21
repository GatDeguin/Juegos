// MediaPipe ran on unmirrored frames of an animated Pulso boxer at 640×480.
// Each sequence: guard, right, guard, left. Only joint numbers and two flow
// points were retained. The second target is reset to the same open stance.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {gloveFrame} from '../src/boxing-arm.js'
import {Boxing} from '../src/vision/boxing.mjs'
import {shoulderAt,solveArm} from '../src/vision/arm.mjs'
import * as physics from '../src/vision/ring.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
const clips=JSON.parse(readFileSync(new URL('pulso-reach.json',import.meta.url)))
function sample(row){
  const pose=[],world=[],paths=[]
  let n=1
  const next=()=>row[n++]/1e5
  for(const j of [0,11,12,13,14,15,16,19,20,23,24]){
    pose[j]={x:next(),y:next(),z:0,visibility:next()}
    world[j]={x:next(),y:next(),z:next()}
  }
  for(let i=0;i<2;i++)paths.push({x:next(),y:next(),quality:next()})
  return {pose,world,paths,time:row[0]}
}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
for(const clip of clips){
  const b=new Boxing()
  const events=[]
  let f
  for(const [j,row] of clip.rows.entries()){
    if(j===0||j===37){
      f=new Fight({mode:'practice',fixedMove:0,rival:0,duel:1,arm3d:1})
      f.resume();f.enemy.high=false;f.open=500;f.enemy.duration=300
    }
    const s=sample(row)
    b.ingest(s,4/3)
    const frame=b.snapshot(s.time)
    if(!frame)continue
    const last=f.stats.thrown
    f.step(0,frame);f.step(0,frame)
    if(f.stats.thrown>last){
      const h=f.ring.notice
      assert.equal(h.side,j<37?1:-1,'wrong hand')
      events.push(h.zone)
      assert.equal(f.stats.thrown,1,'repeated punch without recovery')
    }
    const p=physics.unpackPose(frame)
    for(const [i,arm] of p.arms.entries()){
      if(!arm)continue
      assert.ok(Math.abs(distance(shoulderAt(p,i?1:-1),arm.elbow)-.326)<.003)
      assert.ok(Math.abs(distance(arm.fist,arm.elbow)-.391)<.003)
    }
  }
  console.log(clip.distance,clip.kind,events)
  if(clip.kind==='short')assert.ok(events.every(z=>z==='air'))
  else if(clip.kind==='head')assert.deepEqual(events,['head','head'])
  else assert.deepEqual(events,['body','glove'])
}
const b=new Boxing()
for(const row of clips[0].rows.slice(0,17))b.ingest(sample(row),4/3)
const occluded=sample(clips[0].rows[17])
occluded.pose[13].visibility=.1
b.ingest(occluded,4/3)
assert.ok(b.arms[0]?.elbow.every(Number.isFinite))
occluded.pose[15].visibility=.1
b.ingest({...occluded,time:occluded.time+33},4/3)
assert.ok(b.arms[0])
b.ingest({...occluded,time:occluded.time+121},4/3)
assert.ok(!b.arms[0]&&b.arms[1])
const reset=sample(clips[0].rows[17])
b.ingest({...reset,time:b.last+350},4/3)
assert.equal(b.frame[0],0)
console.log('Codo oculto, pérdida de una mano y reconexión OK')

// Glove model: +Y knuckles, +Z outer cuff, -X right thumb.
// Check mirrored hands and both camera bases through guard, straight,
// inward hook and rising shot. Palm orientation must not change with view.
const halfTurn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI)
for(const side of [-1,1]){
  for(const [index,dir] of [[0,1,-.08],[0,0,-1],[-side,.14,-.23],[side*.06,1,-.24]].entries()){
    const v=new T.Vector3(...dir).normalize()
    const q=gloveFrame(new T.Quaternion(),v,side)
    const other=gloveFrame(new T.Quaternion(),v.clone().applyQuaternion(halfTurn),side,true)
    assert.ok(q.angleTo(other.premultiply(halfTurn))<1e-6)
    const thumb=new T.Vector3(-side,0,-.43).normalize().applyQuaternion(q)
    const outer=new T.Vector3(0,0,1).applyQuaternion(q)
    assert.ok(Math.abs(thumb.dot(v))<1e-6)
    if(index===1)assert.ok(thumb.x*side<-.85&&outer.y>.9)
    if(index===0)assert.ok(thumb.z>.75&&side*outer.x>.7)
    const arm=solveArm([0,0,0],dir,[0,0,0],side)
    assert.ok(distance(arm.fist,[0,0,0])<.717)
  }
}
console.log('Pulgares, ejes del guante y longitud anatómica OK')
