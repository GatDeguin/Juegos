// Fit to crops 1 and 4. Leave Vega's default crop 2 for validation.
import {fit,rootLine} from '../src/vision/nuca.mjs'
const step=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=fs.readFileSync('src/props/ring.bin'),start=4+b.readUInt32LE(0)
const {parts}=JSON.parse(b.subarray(4,start))
const {hypot,abs,sin,cos,PI,sqrt,round,min,max}=Math
const mesh=key=>{
 const [o,n]=parts[key]
 return Array.from({length:n},(_,i)=>{
   const off=start+o+i*(key==='body'?22:14)
   const [x,y,z]=[0,1,2].map(d=>.053*b.readInt16LE(off+d*2))
   const d=hypot(x,z-67)
   let skull=0,neck=0
   if(key==='body')for(let j=0;j<4;j++){
    const id=b[off+14+j]
    if(id===5)skull=b[off+18+j]/255
    if(id===4)neck=b[off+18+j]/255
   }
   return {x,y,z,d,w:skull,u:abs(x)/d,a:Math.atan2(abs(x),67-z),neck}
 })
}
const cranium=mesh('body').filter(p=>p.z<65&&p.y>1070&&p.y<1410)
const roots=[1,2,4].flatMap(n=>mesh('crop'+n).filter(p=>p.z<34&&p.y<1340).map(p=>({...p,n})))
function match(p){
 const actual=cranium.map(q=>[q,((p.a-q.a)*116)**2+(p.y-q.y)**2]).sort((a,b)=>a[1]-b[1]).slice(0,7)
 const w=actual.map(([q,d])=>1/(5+d))
 const total=w.reduce((s,x)=>s+x)
 const at=key=>actual.map(([q],j)=>q[key]*w[j]).reduce((s,x)=>s+x)/total
 p.radius=at('d');p.skull=at('w')
}
roots.forEach(match)
const loss=(fit,holdout)=>{
 let sum=0,n=0,worst=0
 for(let i=0;i<roots.length;i++){
   const p=roots[i]
   if(holdout!==(p.n===2)||p.z>.011*1000||p.y>1285)continue
   const [scale,w]=fit?rootLine(p.x*.001,p.y*.001,p.z*.001,fit):[1,1]
   const volume=p.d*scale-p.radius-2.9-5.2*step(p.y,1226,1321)
   const separation=109*(w-p.skull)
   const e=volume**2+separation**2
   sum+=e;n++;worst=max(worst,sqrt(e))
 }
 return [sqrt(sum/n),worst,n]
}
const seed=[.099,.044,-.022,1.204,1.328,.008,1.134,1.334,.026,.026]
const d=[.003,.006,.006,.011,.011,.009,.012,.011,.009,.057]
let params=seed,accepted=0
for(let r=0;r<100;r++){
 const j=r%10,base=params
 for(const s of [-1,1]){
    const next=base.map((x,i)=>i===j?x+s*d[i]*.711**Math.floor(r/10):x)
    if(loss(next,false)[0]<loss(params,false)[0]){params=next;accepted++}
 }
}
const best=params.map(x=>round(x*1e5)/1e5)
assert.deepEqual(best,fit)
assert.ok(loss(fit,true)[0]<loss(seed,true)[0]&&loss(fit,true)[1]<15)
console.log('Nuca · 100 rondas · modelo combinado de error de anclaje y volumen, mm',loss(null,true),loss(fit,true))
