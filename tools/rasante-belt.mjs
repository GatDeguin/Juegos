// Bake the minimum longitudinal subdivisions per original cell. At run time the
// renderer only evaluates wall() once per vertex. This cache never drives physics.
// Rebuild on any edit to path/valley/wall or the width/height of the contact band.
import {path,wall,valley,lerp} from '../src/rasante/flight.mjs'
import {writeFileSync} from 'node:fs'

const heights=Array.from({length:27},(_,i)=>(i-13)*.25)
const makeRow=(s,d)=>{
 const b=valley(s)
 return {y:path(s),x:heights.map(h=>Math.fround(wall(s,d,h,b)))}
}
function within(a,b,side,limit){
 const A=makeRow(a,side),B=makeRow(b,side)
 for(const u of [.5,.25,.75]){
  const s=lerp(a,b,u),dy=lerp(A.y,B.y,u)-path(s),bounds=valley(s)
  for(let j=0;j<heights.length;j++){
   if(Math.abs(lerp(A.x[j],B.x[j],u)-wall(s,side,dy+heights[j],bounds))>limit)return false
   if(j+1<heights.length&&Math.abs(lerp(A.x[j],B.x[j+1],u)-wall(s,side,dy+heights[j]+u*.25,bounds))>limit)return false
  }
 }
 return true
}
let total=0
const dist={},data={}
for(let z=100;z<3600;z+=50)for(let side=0;side<2;side++){
 let code=''
 for(let x=0;x<52;x++){
  const at=k=>z+(x+k/32)*50/52
  const split=(a,b)=>{
   if(!within(at(a),at(b),side,b-a===1?.022:b-a===2?.016:.0115)){
    if(b===a+1)throw new Error([z,side,x,a,b].join('/'))
    const m=(a+b)/2
    split(a,m);split(m,b)
   }else{
    code+=(b-a).toString(36)
    total++
    dist[b-a]=(dist[b-a]??0)+1
   }
  }
  split(0,32)
 }
 data[z+side]=code
}
console.log({total,vertices:(total+140)*27,dist})
writeFileSync('src/rasante/contact-belt.json',JSON.stringify(data,null,1)+'\n')
