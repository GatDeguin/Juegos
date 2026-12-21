import assert from 'node:assert/strict'
import {RiderPose} from '../src/desnivel/pose.mjs'
import * as race from '../src/desnivel/race.mjs'
const base={depth:0,tilt:0,lean:0,l:.92,r:.92,size:.7,shoulder:.22,hip:.50,hands:-.15,rest:-.18}
const rows=[]
function check(n,label,ok){rows.push({n,label,pass:!!ok})}
for(const hz of [12,30,60]){
 const pose=new RiderPose({confirmJump:true})
 let t=100
 function put(v={},n=1){
   for(let i=0;i<n;i++)pose.feed({...base,...v},t+=1000/hz)
 }
 put({},hz*2)
 put({depth:.96,hip:.57,shoulder:.29},hz)
 const fresh=pose.take(t+1000/hz)
 const old=pose.take(t+245)
 check(25,'fresh '+hz,fresh.go>.88&&fresh.turn>.88)
 check(25,'stale '+hz,old.go<.02&&old.turn<.02)
 pose.take(t+420);t+=450;put({},hz/2)
 check(25,'recovery '+hz,Math.abs(pose.out.turn)<.01&&!pose.out.jump)
 for(const [key,field,amount] of [['right','depth',.65],['left','depth',-.65],['back','lean',.26]]){
   put({},hz/2);put({[field]:amount})
   check(26,'one frame '+key+hz,!pose.learn(key))
   put({[field]:amount},hz/2);put({[field]:amount*2})
   check(26,'outlier '+key+hz,pose.learn(key)&&Math.abs(pose.cal[key]-Math.abs(amount))<.01)
   put({[field]:-amount},hz/2)
   check(26,'opposite '+key+hz,!pose.learn(key))
 }
}
for(const mode of ['jump','bridge','miss']){
 const r=race.createRace(true)
 check(27,mode+' starts on approach',r.practice&&r.s===698&&r.gate===698&&r.v>10)
 if(!r.practice)continue
 for(let i=0;i<1800&&!r.done;i++){
   const target=mode==='bridge'?-3:0
   race.step(r,{turn:race.clamp((target-r.x)*.66,-1,1),brake:0,go:1,jump:(mode==='jump'||r.falls>0)&&r.s>733&&r.s<734},1/120)
 }
 check(27,mode+' finish',r.done&&r.s===794&&!r.splits.length)
 check(27,mode+' outcome',r.falls===Number(mode==='miss')&&(mode==='bridge'?r.best===0:r.best>=14))
}
for(const [s,x,v,word] of [[711,0,18,'14 M'],[712,0,7,'PUENTE'],[733,-3,9,'IZQUIERDA'],[733,0,19,'AHORA'],[741,0,19,'AHORA']]){
 check(28,'advice '+s+','+x,race.guidance({...race.createRace(),s,x,v}).includes(word))
}
const tests=rows.filter(x=>!process.argv[2]||+process.argv[2]===x.n)
console.log(JSON.stringify(tests,null,2))
assert.ok(tests.length&&tests.every(x=>x.pass),tests.filter(x=>!x.pass).map(x=>x.label).join(', '))
