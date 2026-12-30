import {pilots} from './turns.mjs'
import {rankRun,winner} from './precision.mjs'
import {start,step,frame,clock,routes} from './flight.mjs'
import {ghosts} from './ghost.mjs'
import {Pass} from './coach.mjs'
export const palette=[...pilots,{name:'Huemul',color:'#c7a6ff',suit:0x9b76f9}]
export const nickname=(s,i)=>String(s??'').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,10)||palette[i].name
export const rule='1 punto por metro entero de tu mejor racha bajo 2 m. Cada reinicio resta 30. Mínimo cero. Desempata el menor tiempo.'
export function team(seats,kind='duel',objective=''){
 const pilots=seats.slice(0,4).map(({name,dye},i)=>({
  ...palette[dye]||palette[i],name:nickname(name,i),id:i
 }))
 if(pilots.length<2)throw Error('Falta otro piloto')
 const results=[]
 let at=0
 const combined=()=>results.reduce((n,r)=>n+Math.floor(r.meters),0)
 const dominant=()=>results.reduce((a,b)=>winner(a,b)===1?b:a)
 const match={
  kind,pilots,results,objective,
  get index(){return at},get pilot(){return pilots[at]},get first(){return at<pilots.length-1},
  get other(){return (at+1)%pilots.length},get next(){return pilots[this.other]},
  get goal(){return pilots.length*80},
  get target(){
   if(kind==='coop')return Math.max(0,this.goal-combined())+' m en equipo'
   if(!at)return 'Primera marca'
   if(objective)return objective+' · '+(dominant().badge?'insignia y ':'')+dominant().score+' pts'
   return dominant().score+' pts · '+clock(dominant().time)
  },
  advance(){
   at=this.other
   if(!at)results.length=0
  },
  submit(f,meters,medal='',save=Infinity){
   const r=rankRun(f,meters)
   results[at]={...r,id:at,meters,save,badge:objective&&objective===medal?1:0}
  },
  title(){
   if(this.first)return 'Turno '+(at+1)+' · '+this.pilot.name
   if(kind==='coop')return combined()>=this.goal?'¡Meta en equipo!':'Faltaron '+(this.goal-combined())+' m'
   const leader=dominant()
   if(objective&&!leader.badge)return 'Sin insignia · revancha'
   return results.filter(p=>winner(p,leader)===-1).length>1?'Empate':'Ganó '+pilots[leader.id].name
  },
  celebration(){
   const safe=results.filter(x=>Number.isFinite(x.save)).sort((a,b)=>a.save-b.save)[0]
   return safe?'Mejor salvada · '+pilots[safe.id].name+' · '+Math.max(1,Math.round(safe.save*100))+' cm':''
  },
  board(){
   return results.map(({score,time,meters,badge},i)=>{
    const p=pilots[i]
    return '<span style="color:'+p.color+'">'+p.name+'</span><b>'+(badge?'◆ ':'')+(kind==='coop'?Math.floor(meters)+' m':score+' pts')+'</b><span>'+clock(time)+'</span>'
   }).join('')
  }
 }
 return match
}
// Storage failures should only affect persistence. Continue keeping the in-session board.
export function sessionBook(storage){
 const memory=new Map()
 let available=false
 try{const k='rasante-persistence-test';storage.setItem(k,'1');available=storage.getItem(k)==='1';storage.removeItem(k)}catch{}
 return {
  get available(){return available},
  getItem(k){
   if(memory.has(k))return memory.get(k)
   try{return storage?.getItem(k)??null}catch{available=false;return null}
  },
  setItem(k,v){memory.set(k,String(v));try{storage.setItem(k,v)}catch{available=false}},
  removeItem(k){memory.delete(k);try{storage?.removeItem(k)}catch{available=false}}
 }
}
// Files contain only numeric steering samples. Replay locally, derive every
// score and frame, never write imported data to the personal record slots.
export const format='rasante/2'
export function exportFlight(f,inputs,config='classic'){
 if(!f.done||f.penalty||f.crashes||f.pass||inputs.length!==f.ticks)throw Error('Hace falta un vuelo limpio')
 const trace=[]
 for(const [turn,dive] of inputs){
  const prev=trace.at(-1)
  if(prev&&prev[1]===turn&&prev[2]===dive)prev[0]++
  else trace.push([1,turn,dive])
 }
 return JSON.stringify({format,id:f.id,config,trace})
}
export const maxBytes=950000
export function importFlight(text,id,config='classic',init=start){
 const invalid=()=>{throw Error('Fantasma incompatible o dañado')}
 if(typeof text!=='string'||text.length>maxBytes)invalid()
 let data
 try{data=JSON.parse(text)}catch{invalid()}
 if(!data||data.format!==format||data.config!==config||data.id!==id||!Object.hasOwn(routes,id)||Object.keys(data).length!==4||!Array.isArray(data.trace)||data.trace.length>16200)invalid()
 const f=init(id),frames=[frame(f)],pass=new Pass()
 for(const a of data.trace){
  if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))invalid()
  const [n,turn,dive]=a
  if(!Number.isInteger(n)||n<=0||n+f.ticks>16200||Math.abs(turn)>1||dive<0||dive>1)invalid()
  for(let i=0;i<n;i++){
   if(f.done)invalid()
   step(f,{turn,dive})
   if(f.crashes)invalid()
   frames.push(frame(f));pass.add(f)
  }
 }
 if(!f.done)invalid()
 pass.close()
 const guest=ghosts(null)
 if(!guest.save(f,frames))invalid()
 return {...guest.get(id),chain:pass.best,guest:true}
}
