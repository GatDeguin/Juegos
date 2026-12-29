import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {impactSight,sightCue} from '../src/vision/boxing-sight.mjs'
import {Duel,Ring,packPose} from '../src/vision/ring.mjs'
import {receivePose,followThrough} from '../src/vision/live-pose.mjs'
import {solveArm,shoulderAt} from '../src/vision/arm.mjs'

// The display may react to a hit, but the measured guard must stay where
// the camera saw it. Exercise retiming and both sides of the ring.
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const p={head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,-.09],yaw:.09}
p.arms=[-1,1].map(d=>solveArm(shoulderAt(p,d),[.118*d,1.59,.24],[.242*d,1.242,.117],d,1))
const foe={...p,chest:[0,1.44,.71],head:[0,1.64,.66],yaw:.74}
const before=JSON.stringify({p,foe})
const arrival={chest:[.03,1.45,.764],head:[.02,1.664,.712],yaw:.36}
const samples=[]
for(const side of [-1,1])for(const force of [.18,.68,1.35]){
 const j=side<0?0:1
 const clean={contact:'clean',high:true,arrival,frame:92,point:[side*.08,1.632,.102],side,force,reaction:[-.53*side,.03,-.84]}
 const variations=[clean,{...clean,high:false},{...clean,contact:'guard',guardArm:j,blocked:true},{...clean,contact:'glance'}]
 const sense=variations.map(hit=>impactSight({frame:95,duel:{homeHit:hit}},.4))
 assert.ok(sense[0].blur>sense[1].blur)
 assert.ok(sense[1].pitch<0&&sense[0].pitch>0)
 assert.ok(sense[2].blink===0&&sense[3].blink===0&&sense[0].blink>0)
 assert.ok(side*sense[0].yaw>0)
 const moved=variations.map(hit=>receivePose(p,hit,4))
 assert.ok(dist(moved[0].head,p.head)>dist(moved[1].head,p.head))
 assert.ok(dist(moved[0].chest,p.chest)<dist(moved[1].chest,p.chest))
 assert.ok(dist(moved[0].head,p.head)>dist(moved[2].head,p.head))
 assert.ok(dist(moved[2].arms[j].fist,p.arms[j].fist)>.002)
 assert.ok(dist(moved[2].arms[1-j].fist,p.arms[1-j].fist)<1e-6)
 for(const hit of variations){
  assert.equal(receivePose(p,hit,0),p)
  assert.equal(receivePose(p,hit,19),p)
  for(let n=0;n<78;n++){
   const a=n/4,pose=receivePose(p,hit,a)
   for(const [i,arm] of pose.arms.entries()){
    assert.ok(Math.abs(dist(shoulderAt(pose,i?1:-1),arm.elbow)-.326)<.00001)
    assert.ok(Math.abs(dist(arm.fist,arm.elbow)-.391)<.00001)
   }
   const other=followThrough(foe,p,pose,hit,a)
   if(a===0||a>=6)assert.equal(other,foe)
   else assert.ok(dist(other.arms[j].fist,foe.arms[j].fist)<.12)
   samples.push(a)
  }
  const f={frame:hit.frame,state:'fight',duel:{homeHit:hit}}
  assert.equal(impactSight(f,0,0),null)
  assert.equal(impactSight(f,40),null)
  for(let n=0;n<155;n++){
   const a=n/4
   const motion=impactSight(f,a)
   const split=impactSight({...f,frame:hit.frame+Math.floor(a)},a%1)
   assert.deepEqual(motion,split)
   assert.ok(Object.values(motion).every(Number.isFinite))
   assert.equal(impactSight(f,a,.84,false).flash,0)
   assert.ok(motion.flash<=.29&&motion.blink<1&&motion.blur<=1)
   if(a>4.2)assert.equal(motion.flash,0)
  }
 }
 const f={frame:92,state:'count',down:'player',player:{t:29},duel:{homeHit:clean}}
 assert.equal(impactSight(f,1,0),null)
 const knock=impactSight(f,.8)
 assert.ok(knock.blink>.6&&knock.flash===0&&knock.blur>.42)
 f.player.t=180
 assert.equal(impactSight(f,0),null)
}
assert.equal(JSON.stringify({p,foe}),before)
console.log(samples.length,'reacciones, apoyo, retorno, perspectiva, cuentas y efectos optativos OK')

// Test the six actual attacks (five responses) as delivered by the game.
// The same cue must be available to the audio event and to the lens.
const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,moves}=new Function('JuegosTV',src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+
  'return {Fight:Yr,moves:ui}')({Duel,Ring})
const bout=()=>new Fight({mode:'practice',rival:4,duel:1,contacto:1,seed:501})
const standing=packPose({...p,yaw:0,arms:[null,null]},17)
const keys=['ear','gray','soften','split','wind']
for(const [move,id] of [2,4,0,5,1,3].map((m,i)=>[m,Math.min(i,4)])){
  const f=bout()
  f.resume()
  f.move=moves[move]
  const rng=f.rng
  f.incoming()
  const h=f.duel.homeHit,ev=f.events.find(e=>e.kind==='hurt')
  assert.equal(h.pov.id,id)
  assert.equal(ev.pov,h.pov)
  assert.equal(h.pov.side,moves[move].side)
  assert.equal(f.rng,rng)
  const sample=impactSight(f,5)
  assert.equal(Math.sign(sample[keys[id]]),[0,3].includes(id)?h.pov.side:1)
  for(const key of keys)if(key!==keys[id])assert.ok(!sample[key])
  assert.equal(impactSight(f,1).flash>0,id===1)
  assert.equal(impactSight(f,1,1,false).flash,0)
  assert.equal(impactSight(f,5,0),null)
  assert.equal(impactSight({...f,lost:true},2),null)
  assert.equal(impactSight({...f,replayShot:{}},2),null)
  for(const state of ['end','break','count'])assert.equal(impactSight({...f,state,down:'enemy'},3),null)
  for(let i=0;i<156;i++){
    const age=i/4,motion=impactSight(f,age)
    assert.deepEqual(motion,impactSight({...f,frame:f.frame+Math.floor(age)},age%1))
    assert.ok(motion.blink<=.47&&motion.flash<=.22&&motion.blur<=1)
    assert.ok(Object.values(motion).every(Number.isFinite))
    if(age>=4.2)assert.equal(motion.flash,0)
  }
  assert.ok(Math.abs(impactSight(f,23)[keys[id]])<Math.abs(sample[keys[id]]))
  assert.equal(impactSight(f,39),null)
  f.duel.sightCutoff=f.frame
  assert.equal(impactSight(f,1),null)
  // The spatial sweep reports a target, direction and contact speed.
  // A centred, uncovered head should produce the same five profiles.
  const tracked=new Fight({...f.opts,arm3d:1,cuerpo:1,distancia:1,fixedMove:move})
  tracked.resume()
  tracked.plan()
  for(let j=0;j<82&&!tracked.history.length;j++)tracked.step(0,standing)
  const cue=tracked.events.find(e=>e.kind==='hurt')?.pov
  assert.ok(cue&&cue.id===id&&cue.side===moves[move].side)
}
for(const side of [-1,1]){
  const center=[-.21*side,1.61,0]
  const hit={frame:31,point:[center[0]+.06*side,1.62,.09],force:1.33,high:true,side:-side}
  assert.equal(sightCue(hit,center,2).side,side)
  for(const contact of ['glance','guard','clash','parry'])assert.equal(sightCue({...hit,contact},center,2),null)
  assert.equal(sightCue({...hit,blocked:true},center,4),null)
  let last,bright=-1000,ear=-1000
  for(let i=0;i<96;i++){
    hit.frame+=16+i%31
    last=sightCue(hit,center,i%3?4:2,last)
    if(last.id===0){assert.ok(hit.frame-ear>=480);ear=hit.frame}
    if(last.id===1){assert.ok(hit.frame-bright>=120);bright=hit.frame}
  }
  assert.ok(ear>0&&bright>0)
}
{
  const f=bout()
  f.resume()
  f.move=moves[4]
  f.frame=18
  f.incoming()
  assert.equal(f.duel.homeHit.pov.id,1)
  f.resume()
  f.frame+=55
  f.incoming()
  assert.equal(f.duel.homeHit.pov.id,2)
  f.resume()
  f.events.length=0
  f.player.action='guard'
  f.incoming()
  assert.equal(f.duel.homeHit.blocked,true)
  assert.ok(!f.events.some(e=>e.pov))
  f.resume()
  f.events.length=0
  f.player.hp=1
  f.incoming()
  assert.ok(f.events.some(e=>e.kind==='down')&&!f.events.some(e=>e.pov))
}
console.log('POV · seis ataques, cinco respuestas, controles y pose 3D, accesibilidad y cadencias OK')
