import {columnsFor} from '../src/rasante/belt.mjs'
import {valley,wall,path,rng} from '../src/rasante/flight.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import pathUtil from 'node:path'
const rand=rng(4824)
function measure(fine){
 const count={n:0,max:0,over:0,mae:0,left:0,right:0,vertices:0,sample:null}
 for(let s0=100;s0<3600;s0+=50)for(let j=0;j<2;j++){
  const cols=fine?columnsFor(s0,j,52):Array.from({length:53},(_,k)=>k)
  const ny=fine?26:s0<300?4:8,d=fine?.25:s0<300?2:1
  count.vertices+=cols.length*(ny+1)
  const rows=cols.map(x=>{
   const s=s0+x*50/52,b=valley(s)
   return {s:Math.fround(s),h:path(s),x:Array.from({length:ny+1},(_,k)=>Math.fround(wall(s,j,(k-ny/2)*d,b)))}
  })
  for(let i=0;i<(fine?8600:1900);i++){
   const k=Math.min(cols.length-2,Math.floor(rand()*(cols.length-1)))
   const p=rows[k],q=rows[k+1],m=Math.floor(rand()*ny)
   const u=i%2===0?.5:rand(),v=i%4===0?.5:rand()
   const x=(1-Math.max(u,v))*p.x[m]+Math.min(u,v)*q.x[m+1]+(u>v?(u-v)*q.x[m]:(v-u)*p.x[m+1])
   const s=p.s+(q.s-p.s)*u,dy=p.h+(q.h-p.h)*u-path(s),h=(m+v-ny/2)*d+dy
   const error=Math.abs(x-wall(s,j,h))
   if(Math.abs(h)>3.25)continue
   count.n++;count.mae+=error
   if(error>count.max){count.max=error;count.sample={s,j,h,x,error}}
   if(error>.03){count.over++;count[j?'right':'left']++}
  }
 }
 count.mae/=count.n
 return count
}
const result={coarse:measure(false),precision:measure(true)}
console.log(JSON.stringify(result))
if(process.env.RASANTE_FRAMES)fs.writeFileSync(pathUtil.join(process.env.RASANTE_FRAMES,'belt.json'),JSON.stringify(result,null,2))
assert(result.precision.max<.03)
assert(result.precision.mae<.0025)
