import {RiderPose,measures} from '../src/desnivel/pose.mjs'
import {step,createRace,surface,split} from '../src/desnivel/race.mjs'
import * as pose from '../src/desnivel/pose.mjs'
const results=[]
const check=(n,name,actual,ok)=>results.push({n,name,actual,pass:!!ok(actual)})
const base={depth:0,tilt:0,lean:0,l:.92,r:.92,size:.7,shoulder:.22,hip:.50,hands:-.15,rest:-.18}
function setup(hz=30){
 const p=new RiderPose({confirmJump:true})
 let t=100
 function send(x={},n=1){
   const out=[]
   for(let i=0;i<n;i++){
     t+=1000/hz
     p.feed(x===null?null:{...base,...x},t)
     out.push(p.take(t))
   }
   return out
 }
 send({},hz*2)
 return {send,p}
}
for(const hz of [15,30,60]){
 const {p,send}=setup(hz)
 send({hands:.12},Math.floor(.72*hz))
 check(13,'congelado arriba '+hz,p.handsUp(p.at+200),x=>!x)
 send()
 send({rest:.11},Math.floor(.8*hz))
 check(13,'congelado abajo '+hz,p.handsDown?.(p.at+220)??(p.at+220-p.restAt>900),x=>!x)
 send({rest:.11},hz)
 check(13,'pausa real '+hz,p.handsDown?.(p.at)??(p.at-p.restAt>900),Boolean)
 send()
 let total=0
 for(let i=0;i<2*hz;i++){send({hands:.2});total+=+p.handsUp(p.at)}
 check(13,'sostener '+hz,total,x=>x===1)
 send()
 send({hands:.18},hz)
 check(13,'repetir '+hz,p.handsUp(p.at),Boolean)
 const air={hip:.45,l:.84,r:.84}
 const g=setup(hz)
 const seq=[...g.send(air),...g.send({},Math.ceil(hz*.06)),...g.send(air,hz/3),...g.send({},hz/2),...g.send(air,hz/3)]
 check(15,'ruido y dos saltos '+hz,seq.filter(x=>x.jump).length,x=>x===2)
 const a=setup(hz)
 check(15,'impulso aislado '+hz,[...a.send(air),...a.send({},hz)].some(x=>x.jump),x=>!x)
}
for(const mode of ['depth','auto','tilt'])for(const dir of [-1,1]){
 const {p,send}=setup()
 p.mode=mode
 const full={depth:dir,tilt:dir*.25}
 check(14,mode+' pico '+dir,Math.abs(send(full)[0].turn),x=>x<=.16)
 check(14,mode+' centrado '+dir,Math.abs(send({},2).at(-1).turn),x=>x<=.04)
 check(14,mode+' intencional '+dir,send(full,3).at(-1).turn*dir,x=>x>.78)
 check(14,mode+' contragiro '+dir,send({depth:-dir,tilt:-dir*.25},2).at(-1).turn*dir,x=>x<-.62)
}
const points=Array.from({length:33},(_,i)=>({x:i%2?.7:.3,y:i<15?.22:i<23?.35:i<27?.5:.92,z:0}))
check(16,'válida',measures(points)?.size,x=>x>.6)
for(const [key,idx,edit] of [['feet',28,{visibility:.1}],['hands',15,{x:0}],['depth',16,{z:NaN}],['body',23,{y:Infinity}],['distance',27,{y:.4}]]){
 const q=structuredClone(points)
 Object.assign(q[idx],edit)
 if(key==='distance')q[28].y=.4
 check(16,key,measures(q)===null&&pose.framing?.(q)===key,Boolean)
}
for(const s of [735,742])for(const dir of [1,-1]){
 const x=split-dir*.01
 const r={...createRace(),x,s,y:surface(s,x),vx:dir*4,v:17}
 const before=r.y
 step(r,{turn:dir,go:1,brake:0},1/120)
 check(17,'desnivel lateral '+s+' '+dir,Math.abs(before-r.y),v=>v<.1)
 check(17,'carril '+s+' '+dir,(r.x-split)*dir,y=>s<736?y>0:y<0)
}
const r={...createRace(),gate:672,s:743.98,v:18}
for(let i=0;i<145;i++)step(r,{turn:0,go:0,brake:0},1/120)
check(17,'retorno al control',r.s,x=>x>=672&&x<674&&r.falls===1&&r.t>1.15)
const chosen=results.filter(x=>!process.argv[2]||x.n===+process.argv[2])
console.log(JSON.stringify(chosen,null,2))
if(!chosen.length||chosen.some(x=>!x.pass))process.exitCode=1
