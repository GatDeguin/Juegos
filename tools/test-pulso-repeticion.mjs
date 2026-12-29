// Isolated render time. No webcam, recording, player profile or output files.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fallPose} from '../src/vision/caida.mjs'
import * as physics from '../src/vision/ring.mjs'
import {PunchReplay, worthy, replayAge, insertMs, contactMs, blendPose, trackedApproach, exposure, freezeAt, freezeMs, movingMs} from '../src/vision/impact-replay.mjs'
import {shoulderAt} from '../src/vision/arm.mjs'
import {run} from './test-pulso-webcam.mjs'
const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+'return Yr')(physics)
const opts={seconds:60,rounds:2,difficulty:1,arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,esquina:1,amarre:1,duel:1,mode:'arcade',seed:501,distancia:1}
function setup(bits,rival=0,add={},tko=false){
  const f=new Fight({...opts,rival,...add})
  f.resume()
  f.enemy.hp=1;f.open=33
  if(tko)f.enemy.roundDrops=2
  const r=new PunchReplay
  for(let j=0;j<50;j++){
    r.remember(f);f.step(j===9?bits:0)
    if(f.state==='end'||f.state==='count'&&f.enemy.t>=11)break
  }
  return {r,f}
}

const stamp=f=>JSON.stringify([f.frame,f.round,f.left,f.state,f.count,f.timer,f.stats,
  f.player,f.enemy,f.rng,f.duel.pose,f.duel.last,f.reason,f.winner,f.events])
const sub=.0001
assert.equal(replayAge(-10),-5)
assert.ok(Math.abs(replayAge(contactMs))<1e-9)
assert.ok(Math.abs(replayAge(insertMs+800)-11)<1e-9)
assert.equal(freezeMs,1000)
assert.equal(insertMs-movingMs,freezeMs)
assert.ok(movingMs>2380&&movingMs<3000)
assert.ok(insertMs<4000)
for(const scan of [false,true]){
 let last=-Infinity,stationary=0
 for(let i=0;i<=(scan?insertMs:movingMs);i++){
   const current=replayAge(i,scan)
   if(scan&&i>freezeAt&&i<=freezeAt+freezeMs){
      assert.equal(current,last)
      stationary++
   }else assert.ok(current>last)
   last=current
 }
 assert.equal(stationary,scan?1000:0)
 assert.ok(Math.abs(last-11)<1e-9)
}
for(const t of [contactMs,1840,freezeAt,freezeAt+freezeMs]){
  const left=(replayAge(t)-replayAge(t-sub))/sub
  const right=(replayAge(t+sub)-replayAge(t))/sub
  assert.ok(left>=0&&Math.abs(left-right)<1e-7)
}

for(const scan of [false,true])for(const code of [1,8,513,1025,8196]){
 const {f,r}=setup(code)
 const pre=stamp(f)
 assert.ok(r.begin(f,f,scan))
 assert.equal(r.duration,scan?insertMs:movingMs)
 const {study}=r.view.replayShot
 assert.equal(study.peak,freezeAt)
 assert.equal(study.release-study.peak,1000)
 assert.equal(study.start>contactMs+1000,true)
 const locked=r.seek(freezeAt).replayShot.u
 for(let j=0;j<=100;j++){
   const shot=r.seek(freezeAt+j*10).replayShot
   assert.equal(shot.frozen,scan)
   assert.equal(shot.injury,scan?j/100:0)
   if(scan)assert.equal(shot.u,locked)
   else if(j)assert.ok(shot.u>locked)
 }
 assert.equal(r.seek(0).replayShot.injury,0)
 assert.equal(r.seek(9000).replayShot.u,1)
 assert.equal(stamp(f),pre)
}
let cases=0
for(const code of [1,2,4,8,513,514,516,520,1025,1026,1028,1032,4097,4098,8196,8200])
for(const rival of [0,4,17]){
  const {f,r}=setup(code,rival)
  const before=stamp(f),h=f.duel.last
  assert.equal(f.state,'count')
  assert.equal(f.enemy.t,11)
  assert.equal(h.high,!(code&12))
  assert.equal(h.side,code&5?-1:1)
  assert.ok(r.history.length<=6)
  assert.ok(r.begin(f))
  assert.equal(r.begin(f),false)
  assert.equal(r.view.replayShot.hit,h)
  assert.equal(r.view.replayShot.history.at(-1).frame,h.frame-1)
  for(const ms of [0,16,200,contactMs-1,contactMs,contactMs+1,895,1651,2010,insertMs]){
    const v=r.seek(ms)
    assert.notEqual(v.duel,f.duel)
    assert.equal(v.duel.last,ms<contactMs?null:h)
    assert.equal(v.enemy.action,ms<contactMs?'idle':'down')
    assert.equal(v.frame,h.frame+replayAge(ms))
    if(ms===contactMs){
      const p=v.duel.pose,head=physics.ringWorld(p.head)
      const fall=fallPose(v,false,0,false,p)
      assert.ok(fall.head.every((x,i)=>Math.abs(x-head[i])<1e-6))
    }
    assert.equal(v.enemy.t,Math.max(0,replayAge(ms)))
    const a=v.replayShot.history.at(-2).rival,b=v.replayShot.history.at(-1).rival
    const pose=blendPose(a,b,.5)
    for(const arm of pose.arms)assert.ok(arm.fist.every(Number.isFinite)&&arm.elbow.every(Number.isFinite))
    assert.equal(stamp(f),before)
  }
  r.finish()
  assert.equal(r.view,null)
  assert.equal(r.begin(f),false)
  assert.equal(stamp(f),before)
  cases++
}
{
  const {f,r}=setup(513,4,{},true),before=stamp(f)
  assert.equal(f.reason,'TKO')
  assert.equal(r.begin(f),false)
  const shown=Object.assign(Object.create(f),{state:'count',enemy:{...f.enemy,t:11.25}})
  assert.ok(r.begin(f,shown))
  r.seek(contactMs);r.finish()
  assert.equal(stamp(f),before)
  assert.equal(f.enemy.t,0)
}
{
  const {f,r}=setup(514)
  const h=f.duel.last
  for(const [key,value] of [['contact','glance'],['blocked',true],['offset',null],
    ['deflect',true],['force',0],['square',0]]){
    const test=Object.assign(Object.create(f),{duel:{last:{...h,[key]:value}}})
    assert.equal(worthy(test),false)
  }
  for(const patch of [{training:true},{down:'player'},{enemy:{action:'idle'}}])
    assert.equal(worthy(Object.assign(Object.create(f),patch)),false)
  f.enemy.t=10
  assert.equal(r.begin(f),false)
  f.enemy.t=24
  assert.equal(r.begin(f),false)
  f.enemy.t=11
  // A small clean punch that puts the opponent down still gets a replay.
  f.duel.last={...h,force:.3,square:.2}
  assert.ok(r.begin(f))
  r.finish()
  assert.equal(r.begin(f),false)
  // A different knockdown in this very round has its own contact record.
  f.resume()
  f.open=35;f.enemy.hp=1
  for(let i=0;i<55;i++){
    r.remember(f);f.step(i===9?513:0)
    if(f.state==='count'&&f.enemy.t>=11)break
  }
  assert.equal(f.enemy.roundDrops,2)
  assert.ok(r.begin(f))
  r.finish()
  r.remember(new Fight({...opts,rival:2}))
  assert.equal(r.lastHit,null)
  assert.equal(r.history.length,0)
}
// Keep the same presentation controller across fights, as in the menu.
// Each block exposes all cuts; the transition never echoes either last cut.
for(const bits of [513,1025,1,8196,4100]){
  const reel=new PunchReplay(),list=[]
  for(let j=0;j<100;j++){
    const f=new Fight({...opts,rival:4})
    f.resume();f.enemy.hp=1;f.open=33
    for(let i=0;i<60;i++){
      reel.remember(f);f.step(i===9?bits:0)
      if(f.state==='count'&&f.enemy.t>=11)break
    }
    const state=stamp(f)
    assert.ok(reel.begin(f))
    const study=reel.view.replayShot.study
    assert.ok(study.start-contactMs>=1000&&study.end<insertMs)
    assert.equal(exposure(study,contactMs+600),0)
    assert.equal(exposure(study,study.peak),1)
    assert.equal(exposure(study,study.end),0)
    assert.ok(!list.slice(-2).includes(study.index))
    list.push(study.index)
    if(list.length%5===0)assert.equal(new Set(list.slice(-5)).size,5)
    for(const ms of [contactMs,study.start,study.release,insertMs])reel.seek(ms)
    reel.finish();reel.reset()
    assert.equal(stamp(f),state)
  }
}
console.log(cases+' trayectorias, reloj continuo, pausa exacta, KOT, filtros y estado del combate OK')

// One sensor frame may be received on two or four simulation ticks.
// The hand still travels between distinct samples during the insert.
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
for(const hz of [15,30,60]){
  let count=0
  for(const side of [-1,1])for(const [kind,low] of [[0,false],[1,false],[2,true],[4,true]])
  for(const [rival,seed] of [724,812,45678].entries()){
    const samples=run(kind,side,low,hz,{speed:1.2,rotation:.15}).rows
    const f=new Fight({...opts,rival,seed,cuentaPropia:1}),r=new PunchReplay
    for(let i=0;i<90;i++){r.remember(f);f.step(0,samples[0].frame)}
    f.enemy.hp=1
    loop:for(const row of samples)for(let i=0;i<60/hz;i++){
      r.remember(f);f.step(0,row.frame)
      if(f.state==='count'&&f.enemy.t>=11)break loop
    }
    if(!r.begin(f))continue
    const before=stamp(f),shot=r.view.replayShot
    assert.ok(shot.tracked&&shot.history.length<=10)
    count++
    let previous
    for(let t=0;t<=contactMs;t+=5){
      r.seek(t)
      const pose=trackedApproach(shot,f.duel.knockStance)
      const hand=shot.hit.side,a=pose.arms[hand>0?1:0]
      assert.ok(Math.abs(distance(shoulderAt(pose,hand),a.elbow)-.326)<1e-6)
      assert.ok(Math.abs(distance(a.elbow,a.fist)-.391)<1e-6)
      if(previous)assert.ok(distance(previous,a.fist)>1e-6,'frozen hand '+hz+' Hz at '+t+' ms')
      previous=a.fist
    }
    r.finish()
    assert.equal(stamp(f),before)
  }
  assert.ok(count>=6)
  console.log(hz+' Hz, '+count+' derribos con seguimiento continuo hasta el contacto')
}
