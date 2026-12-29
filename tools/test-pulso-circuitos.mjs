import {GymCircuit,stations} from '../src/vision/gym-circuit.mjs'
import {circuitSummary,roundLog} from '../src/gym-coach.js'
import {run as motion} from './test-pulso-webcam.mjs'
import {packPose,unpackPose} from '../src/vision/ring.mjs'
import assert from 'node:assert/strict'
const cache=new Map()
function signals(technique,side,low,hz,reach,distance){
 const args=[technique===1024?2:technique===512?1:0,side,low,hz,{reach,distance}],id=JSON.stringify(args)
 if(!cache.has(id))cache.set(id,motion(...args).rows)
 return cache.get(id)
}
const fixture=(kind,sp=false,simple=false,kg=40)=>{
 const b=new GymCircuit(kind,kg,sp,simple),c=b.circuit
 const f={bag:b,opts:{contacto:1,arm3d:1,southpaw:sp},frame:0,state:'fight',player:{},move:{},enemy:{},
   events:[],stats:{landed:0,thrown:0,received:0,dodges:0},emit(n){this.events.push({kind:n})},end(){this.state='end'}}
 let last=0
 const events=[],wrong=[]
 function step(held=0,sample=null){
   if(c.completed)return
   const press=held&~last
   last=held;f.frame++;f.events.length=0
   b.tick(f,press|(held&1536),sample,held)
   if(b.last?.frame===b.frame&&!b.last.correct&&wrong.length<4)wrong.push([b.frame,c.action,c.info,b.last.point?.map(x=>x.toFixed(3)),b.last.technique||0,b.last.zone])
   for(const e of f.events)if(e.kind==='gym'||e.kind==='bell')events.push([f.frame,e.sound||e.kind])
 }
 return {b,f,c,events,step,wrong}
}
function practice(kind,sp=false,simple=false,hz=30,reach=1,distance=2.55,kg=40){
 const ctx=fixture(kind,sp,simple,kg)
 const {b,c,step}=ctx
 let lane=0,dip=0
 let base=hz&&signals(0,-1,false,hz,reach,distance)[0].frame
 let old=base,offset=0
 function guard(side=0,back=false){
   lane+=(side*.166-lane)*.3;dip+=(back*.19-dip)*.3
   if(!hz)return step(128|(back?64:side<0?16:side>0?32:0))
   if(offset++%Math.round(60/hz)===0){
     const pose=unpackPose(base)
     for(const joint of [pose.head,pose.chest,pose.hip,...pose.arms.flatMap(a=>[a.fist,a.elbow])]){
       joint[0]+=lane;joint[1]-=dip
     }
     old=packPose(pose,1000/hz)
   }
   step(0,old)
 }
 for(let i=0;i<20;i++)guard()
 let safety=0
 while(!c.completed&&safety++<7000&&c.errors<6&&b.frame<7300){
   const g=c.goal
   if(!g){guard(c.action==='d'?c.rebound.exit||-1:c.action==='l'?-1:c.action==='r'?1:0,c.action==='b');continue}
   if(!hz){
     if(b.frame<Math.max(c.ready+22,c.due-7)){step();continue}
     step(g.bits);continue
   }
   if(b.frame<Math.max(c.ready+7,c.due-18)){guard();continue}
   const rows=signals(g.technique,g.side,!g.high,hz,reach,distance)
   for(const row of rows)if(row.ms>=0&&row.ms<650)
     for(let i=0;i<Math.round(60/hz);i++)step(0,row.frame)
 }
 return ctx
}

let sessions=0
for(const kind of stations){
  const loads=['combos','distance','rounds'].includes(kind)?[25,40,60]:[40]
  for(const hz of [0,15,20,30,60])for(const sp of [false,true])
  for(const reach of (hz?[.86,1]:[1]))for(const simple of [true,false])for(const kg of loads){
    const {c,f,b,events,wrong}=practice(kind,sp,simple,hz,reach,2.55,kg)
    const where=JSON.stringify({kind,hz,sp,reach,simple,kg,wrong})
    assert.ok(c.completed&&c.wins===3&&c.errors===0,where)
    assert.equal(c.tempo,c.beats,where)
    assert.equal(c.success,f.stats.landed,where)
    assert.equal(b.high+b.low,c.success,where)
    assert.equal(c.attempts,c.success,where)
    assert.equal(b.mapBins.flatMap(x=>[...x]).reduce((sum,n)=>sum+n,0),c.air?0:c.success,where)
    assert.ok(c.energy>=0&&c.energy<=100,where)
    assert.equal(events.filter(e=>e[1]==='bell').length,kind==='rounds'?4:0,where)
    const cues=events.filter(e=>e[1]==='cue').map(e=>e[0])
    assert.equal(cues.length,new Set(cues).size,where)
    if(kind==='distance'||kind==='double')assert.equal(c.defended,4,where)
    if(kind==='rounds'){
      assert.ok(c.stage.every(stage=>stage.hits>=26),where)
      assert.equal(b.elapsed,6120,where)
    }
    if(kind==='feet'){
      assert.equal(c.steps,c.totalMarks)
      assert.equal(c.success,0)
    }
    sessions++
  }
}
// Miss the first rebound. Returning to centre must repeat this combination
// rather than awarding an escape against the next punch.
for(const kind of ['distance','double']){
  const {step,c,f}=fixture(kind)
  for(let n=0;n<140;n++)step(n===5?1:0)
  assert.deepEqual([c.failed,c.defended,c.action,f.stats.received],[1,0,'g',1])
  for(let i=0;i<90;i++)step(128)
  assert.deepEqual([c.wins,c.action,c.success],[0,1,1])
}
// A side step with the head still in the returning bag's path is not
// an escape. Compare the same stroke, posture and hand in both guards.
for(const kind of ['double','distance'])for(const southpaw of [false,true]){
 for(const exit of [-1,1])for(const moveHead of [false,true]){
  const {f,step,b,c}=fixture(kind,southpaw)
  for(let i=0;i<30;i++)step(i===5?c.goal.bits:0)
  const r=c.rebound
  assert.ok(r)
  const p=unpackPose(b.controls(0))
  p.chest[0]=exit*.105;p.hip[0]=exit*.14
  if(moveHead)p.head[0]=exit*.215
  const pose=packPose(p,33)
  for(let i=0;i<100&&!c.defended&&!c.failed;i++)step(0,pose)
  const clear=moveHead&&(kind==='distance'||exit===r.exit)
  assert.deepEqual([c.defended,c.failed,f.stats.dodges,f.stats.received],
    [+clear,+!clear,+clear,+!clear],JSON.stringify({kind,southpaw,exit,moveHead}))
 }
}
// Training must never reward pressing the prompted punch just by chance
// in a repeated frame, a guarded step without guard, or a punch during rest.
{
  const {b,c,step}=fixture('feet')
  for(let i=0;i<82;i++)step(16)
  assert.equal(c.steps,0)
  for(let i=0;i<23;i++)step(128)
  assert.equal(c.action,'l')
  for(let i=0;i<50;i++)step(128|32)
  assert.equal(c.action,'l')
  assert.equal(b.score,5)
  for(let i=0;i<65;i++)step(128|16)
  assert.equal(c.steps,2)
  assert.equal(c.action,'c')
}
{
  const {step,c,b}=fixture('rounds')
  for(let i=0;i<200;i++)step(0)
  assert.equal(c.clock,1800)
  while(!c.resting&&b.frame<2100)step(b.frame%12===0?(b.frame%24?1:2):0)
  assert.ok(c.resting&&c.energy<50&&c.errors>0)
  const score=b.score,punches=c.attempts
  for(let i=0;i<350;i++)step(i%24?0:1)
  assert.equal(b.score,score)
  assert.equal(c.attempts,punches)
  assert.ok(c.energy>60)
}
// The duration was completed, not a perfect set. Existing eleven-field
// log rows must continue to distinguish attempts from time and accuracy.
for(const correct of [false,true]){
  const {b,c,step}=fixture('rounds')
  for(let i=0;i<6400;i++)step(i===5?(correct?1:8):0)
  const es=a=>a,en=(_,b)=>b
  const {row,html}=circuitSummary(b,es,[])
  assert.deepEqual([c.wins,c.success,c.attempts,row.length,row[4],row[7]],[3,+correct,1,11,102,1])
  assert.equal(html.includes('Sin aciertos'),!correct)
  assert.match(html,/Tiempo cumplido/)
  assert.match(roundLog(row,es),/3\/3 por tiempo.*1 intento · (0|100)% de aciertos/)
  assert.match(roundLog(row,en),/3\/3 timed rounds.*1 attempt · (0|100)% correct/)
  assert.ok(circuitSummary(b,en,[row]).html.includes('Previous · 3/3 timed rounds'))
}
console.log(sessions,'circuitos completados. Guardias, marcas, manos, ritmo, descansos, mapas y rebotes OK.')
