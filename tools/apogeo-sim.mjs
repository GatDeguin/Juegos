import {EVA,rail,plug,steps} from '../src/apogeo/game.js'
import {gesture,follow} from '../src/apogeo/webcam.js'
import assert from 'node:assert/strict'
function simulate(hz,index,level){
 const q=new EVA(index,level),dt=1/hz
 const move=(down,near,p=q.target)=>q.tick(dt,down,near,p)
 const until=(wanted,fn)=>{
  for(let n=0;n<hz*10;n++){
   const e=fn()
   if(e){assert.equal(e,wanted);return}
  }
  throw Error([hz,index,q.step,wanted].join(' / '))
 }
 for(let i=0;i<hz;i++)move(true,false)
 assert.equal(q.travel,0)
 until('arrive',()=>move(true,true));assert.equal(q.release,true)
 for(let j=0;j<steps[index];j++){
  move(true,true);assert.equal(q.grab,false)
  move(false,false)
  move(true,true)
  until(j+1===steps[index]?'complete':'step',()=>move(true,true,index===1?rail(j):index===2?plug(j):q.target))
  assert.equal(q.cableEnd,null);assert.equal(q.step,j+1)
 }
 assert.equal(q.misses,0)
 return [q.elapsed,q.score]
}
for(const level of ['normal','guided','expert']){
 for(let i=0;i<4;i++){
  const runs=[30,60,120].map(hz=>simulate(hz,i,level))
  console.log(level,i,...runs.map(([t,score])=>t.toFixed(3)+'s/'+score))
  assert.ok(Math.max(...runs.map(r=>r[0]))-Math.min(...runs.map(r=>r[0]))<.32)
  const q=new EVA(i,level)
  assert.equal(q.tick(q.reserve,false,false,[0,0]),'fail')
 }
}
let q=new EVA(1);q.phase='work'
q.tick(.05,true,true,q.handle(0));q.tick(.025,true,false,rail(0))
assert.ok(q.jobs[0]>0&&q.jobs[0]<.795)
q.tick(.3,false,false,rail(0));assert.equal(q.misses,1)
q=new EVA(2);q.phase='work'
q.tick(.05,true,true,q.target);q.tick(.05,true,false,[0,0]);assert.ok(q.cableEnd)
q.tick(.05,false,false,[0,0]);assert.equal(q.cableEnd,null)
q=new EVA(3);q.phase='work';q.tick(.15,true,true,q.target)
const saved=q.jobs[0];q.tick(.1,true,false,[.25,.2]);assert.equal(q.jobs[0],saved)
assert.equal(follow(.1,.1005,.016),.1)
const p=Array.from({length:21},()=>({x:.5,y:.5}))
p[9].y=.3;p[8].x=.59
assert.equal(gesture(p,1,true).closed,true)
assert.equal(gesture(p,1,false).closed,false)
console.log('OK · inertia, release, interruption, timeout, pinch hysteresis, dead zone')
