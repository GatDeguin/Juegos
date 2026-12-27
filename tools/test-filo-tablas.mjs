import assert from 'node:assert/strict'
import {course,boards,simulate,dt,initial} from '../src/filo/mountain.js'
const run=(id,board,tuck,charged=false)=>{
 const c=course(id),s=initial(),events=[]
 let max=0,air=0,start=0,end=0
 const u={turn:0,tuck,brake:0,spin:0,grab:true,jump:false,skid:0,assist:true,board}
 s.d=c.length-175;s.v=charged?boards[board].limit:22;s.next=c.features.findIndex(f=>f.d>=s.d)
 while(s.d<c.length && s.t<55){
  u.jump=charged&&s.d>c.finale-1&&s.d<c.finale-.3
  simulate(c,s,u,dt,(m,e)=>{if(e==='jump'&&s.d>=c.finale)start=s.d;if(e==='land'&&start)end=s.d;events.push(e)})
  if(start&&!end){max=Math.max(max,s.air);air=Math.max(air,s.airTime)}
 }
 assert.ok(s.d===c.length&&end&&end<s.d&&!s.airTime&&max>1.8,id+' '+board+' '+tuck+' '+JSON.stringify([s.d,max,air,start,end,events]))
 return [max,air,s.top,end]
}
for(let i=0;i<5;i++){
 const all=boards.map((b,k)=>run(i,k,1))
 boards.forEach((b,k)=>{run(i,k,0);run(i,k,1,true)})
 assert.ok(all[3][0]>all[0][0]&&all[1][2]>all[0][2])
 console.log(course(i).name,'altura y velocidad por tabla',all.map(a=>[+a[0].toFixed(1),+a[2].toFixed(1)]))
}
const setup=course(0)
function side(board){
 const s=initial()
 s.v=19
 for(let i=0;i<48;i++)simulate(setup,s,{turn:1,tuck:0,brake:0,spin:0,grab:false,skid:0,assist:true,board},dt,()=>{})
 return s.x
}
assert.ok(side(2)>side(0))
assert.ok(!course(5).features.some(f=>f.kind==='jump'))
