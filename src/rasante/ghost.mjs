import {routes,dt,clamp,lerp} from './flight.mjs'

// Store only the simulated flight at 20 Hz. The stream, landmarks and input history
// never enter the saved track. The final sample always carries the actual finish time.
const stride=6,period=stride*dt
const key=id=>'rasante-ghost-1-'+id
const values=['s','x','y','pitch','yaw','roll','tuck','speed']
const scale=[1000,1000,1000,10000,10000,10000,10000,100]
function valid(track,id){
 const {time,frames}=track||{}
 if(!Number.isFinite(time)||time<=0||time>180||!Array.isArray(frames)||frames.length!==Math.ceil(Math.round(time/dt)/stride)+1)return false
 const {start,end}=routes[id]
 return frames[0][0]===start*1000&&Math.abs(frames.at(-1)[0]-end*1000)<1000&&frames.every((a,i)=>
  Array.isArray(a)&&a.length===values.length&&a.every(x=>Number.isSafeInteger(x)&&Math.abs(x)<5000000)&&(!i||a[0]>frames[i-1][0]))
}
export function ghosts(storage,category='time'){
 const slot=id=>category==='chain'?'rasante-chain-2-'+id:key(id)
 const recent=new Map()
 function get(id){
  if(recent.has(id))return recent.get(id)
  try{
   const track=JSON.parse(storage?.getItem(slot(id))||'null')
   if(valid(track,id)&&(category!=='chain'||Number.isFinite(track.chain)&&track.chain>=0)){
    recent.set(id,track);return track
   }
  }catch{}
  return null
 }
 function save(f,history,distance=0){
  if(!f.done||f.crashes||f.penalty||f.pass||history.length!==f.ticks+1)return false
  const old=get(f.id)
  if(category==='chain'?old&&(old.chain>distance||old.chain===distance&&old.time<=f.t):old?.time<=f.t)return false
  const track={time:f.t,frames:[]}
  if(category==='chain')track.chain=distance
  for(let i=0;i<history.length;i+=stride)track.frames.push(pack(history[i]))
  if(f.ticks%stride)track.frames.push(pack(history.at(-1)))
  if(!valid(track,f.id))return false
  recent.set(f.id,track)
  try{storage?.setItem(slot(f.id),JSON.stringify(track))}catch{}
  return true
 }
 return {save,get}
}
const pack=a=>values.map((k,i)=>Math.round(a[k]*scale[i]))
function sampleTime(track,index){
 return index===track.frames.length-1?track.time:index*period
}
export function atTime(track,time){
 if(!track||time<0||time>track.time)return null
 const {frames}=track
 const i=Math.min(Math.floor(time/period),frames.length-2)
 const t=clamp((time-i*period)/(sampleTime(track,i+1)-i*period))
 const a={t:time}
 for(let k=0;k<values.length;k++)a[values[k]]=lerp(frames[i][k],frames[i+1][k],t)/scale[k]
 return a
}
// Compare both pilots at the same course position. Never compare screen coordinates.
export function split(track,f){
 const {frames}=track,s=f.s*1000
 let a=0,b=frames.length-1
 if(f.done||s>=frames[b][0])return f.t+f.penalty-track.time
 while(b-a>1){
  const m=(a+b)>>1
  if(frames[m][0]<=s)a=m
  else b=m
 }
 const u=clamp((s-frames[a][0])/(frames[b][0]-frames[a][0]))
 return f.t+f.penalty-lerp(sampleTime(track,a),sampleTime(track,b),u)
}
