import assert from 'node:assert/strict'
import {measure,Pose} from '../src/brava/pose.mjs'
import {create,step} from '../src/brava/surf.mjs'
import {run} from './brava-cases.mjs'

for(const southpaw of [false,true]){
 const p=[],pose=new Pose()
 Object.assign(pose,{seated:true,southpaw})
 for(const [i,x,y] of [[11,.6,.3],[12,.4,.3],[15,.64,.52],[16,.36,.52],[23,.59,.62],[24,.41,.62]])p[i]={x,y}
 assert.equal(measure(p),null)
 const feed=t=>pose.feed(measure(p,pose),t)
 for(let t=0;t<=2000;t+=40)feed(t)
 assert.ok(pose.base)
 p[11].y=p[12].y=.39;p[southpaw?15:16].x=southpaw?.82:.18
 for(let t=2040;t<=2400;t+=40)assert.equal(feed(t),false)
 const bent=pose.read(2400)
 assert.ok(bent.low>.95&&bent.reach>.95&&Math.abs(bent.turn)<.001)
 p[southpaw?16:15].y=.14
 const flips=[]
 for(let t=2440;t<=3800;t+=40){
   if(t===2880)pose.feed(null,t)
   else if(feed(t))flips.push(t)
 }
 assert.deepEqual(flips,[3480])
 assert.ok(pose.read(4900).lost)
 feed(4920)
 assert.ok(pose.read(4940).stale)
 feed(4970)
 assert.ok(!pose.read(4980).stale)
 // A frame captured before loss of tracking can arrive after the freeze.
 assert.ok(pose.read(5160).stale)
 feed(5110)
 assert.ok(pose.read(5180).stale)
 feed(5190)
 assert.ok(!pose.read(5200).stale)
}
function play(hz,amplitude=1){
 const s=create()
 for(let i=0;i<3*hz;i++){
   while(s.tick<Math.floor((i+1)*60/hz))step(s,{turn:amplitude*(s.tick<37?-1:s.tick<81?1:0)})
 }
 return [s.x,s.speed,s.cuts,s.score]
}
assert.equal(play(60)[2],1)
assert.equal(play(60,.3)[2],0)
for(const hz of [30,120])assert.deepEqual(play(60),play(hz))
for(const mode of ['normal','dificil','grab','reserva'])assert.equal(run(mode).at(-1).cuts,0)
console.log('Sentado, ambas manos, corte de señal, cutback y física 30/60/120 OK')
