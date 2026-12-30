// Matched controls for the three squeezes. Save the inputs as well as the
// image-bearing states. Even failed examples preserve post-impact recovery.
import {start,step,frame,dt,clock,replaySample} from '../src/rasante/flight.mjs'
import {Pass} from '../src/rasante/coach.mjs'
import {Lines,warning,statusOf} from '../src/rasante/lines.mjs'
import {controls} from './rasante-flight.mjs'
import {exportFlight,importFlight} from '../src/rasante/league.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const obstacles={
 aguja:{id:'needle',center:540,distances:[52,53,54],trigger:392,part:'Guante izq.',action:'Nivelar al entrar en la canaleta y volver a la derecha.'},
 hielo:{id:'ice',center:1915,distances:[10,12,14],trigger:1860,part:'Pecho',action:'Soltar la picada para recuperar antes de tocar el lecho.'},
 lengas:{id:'trees',center:3215,distances:[46,49,50],trigger:3040,part:'Guante der.',action:'Dejar de girar a la derecha y volver hacia la salida.'}
}
const names=['limpia','limite','tardia']
function steer(key,k,s){
 if(key==='aguja')return {turn:-+(s>392&&s<392+k)+ +(s>538&&s<538+k-4),dive:0}
 if(key==='hielo')return {...controls(s),dive:+(s>1860&&s<1860+k)}
 if(key==='lengas')return {turn:+(s>3040&&s<3040+k)-+(s>3210&&s<3210+k+3),dive:0}
 if(key==='velocidad')return {...controls(s),dive:+((s>2055&&s<k)||(s>1860&&s<1870))}
 throw Error(key)
}
export function attempt(key,index){
 const {id,distances,trigger,center,part,action}=obstacles[key]||{id:'valley',distances:[2055,2360,2650],trigger:2055,center:2450}
 const k=distances[index],f=start(id),frames=[frame(f)],inputs=[],lines=new Lines(),pass=new Pass(),tape=[],warnings=[]
 const speed=key==='velocidad'
 const name=key+'-'+(speed?String(index+1):names[index])
 let warningLast,measure=0,speedSum=0,lowest=Infinity,closest,release
 while(!f.done&&f.t<105){
  const u=steer(key,k,f.s)
  if(!release&&f.s>=trigger+k)release=f.ticks
  inputs.push([u.turn,u.dive])
  if(tape.at(-1)?.turn!==u.turn||tape.at(-1)?.dive!==u.dive)tape.push({tick:f.ticks,s:f.s,...u})
  step(f,u);lines.add(f,pass);pass.add(f)
  const text=warning(f)
  if(text&&text!==warningLast)warnings.push({tick:f.ticks,s:f.s,text})
  warningLast=text
  const row={...frame(f),chain:pass.length}
  if(!f.reset&&Math.abs(f.s-center)<100&&f.gap<lowest){lowest=f.gap;closest=f.ticks}
  frames.push(row)
  if(!measure&&speed&&f.s>=2390)measure=f.ticks
  if(speed&&measure&&f.ticks<measure+360)speedSum+=f.speed*3.6
  if(f.crashes&&f.ticks>=lines.failures[0].tick+90)break
 }
 if(f.done)pass.close()
 const fault=lines.failures[0]
 const at=fault?.tick??closest
 if(!speed){
  assert.equal(!!fault,index===2)
  if(index===2){
   assert.equal(fault.part,part)
   assert.deepEqual(replaySample(frames,at).hit,frames[at].hit)
   assert.equal(f.penalty,2)
  }else assert(f.done&&!f.crashes)
 }
 const startTick=speed?measure:Math.max(0,at-330)
 const endTick=startTick+(speed?360:420)
 assert(endTick<=frames.length)
 const summary={name,key,id,index,action,trigger,holdTo:speed?k:trigger+k,tape,release,at,station:frames[at].s,contact:fault||null,least:fault?0:lowest,
  pass:pass.best,score:f.done?Math.max(0,Math.floor(pass.best)-30*f.crashes):null,medal:statusOf(f,lines).earned,
  time:f.done?f.t:null,clock:f.done?clock(f.t):null,penalty:f.penalty,warnings,
  startTick,endTick,...speed&&{kmh:speedSum/360},sha256:createHash('sha256').update(JSON.stringify(inputs)).digest('hex')}
 return {summary,frames,inputs,f}
}
export const tests=()=>[...Object.keys(obstacles),'velocidad'].flatMap(key=>[0,1,2].map(i=>attempt(key,i)))
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=process.env.RASANTE_FRAMES||'qa/rasante/maniobras'
 fs.mkdirSync(out,{recursive:true})
 const observations=[]
 for(const {summary:t,inputs,f} of tests()){
  console.log(t.name,t.contact?.part||t.least.toFixed(3),t.kmh?.toFixed(2)||t.clock,t.at)
  observations.push(t)
  if(t.time){
   const file=exportFlight(f,inputs)
   const check=importFlight(file,t.id,'classic',id=>start(id))
   assert.equal(check.time,t.time)
   assert(Math.abs(check.chain-t.pass)<1e-7)
   fs.writeFileSync(path.join(out,t.name+'.rasante.json'),file)
  }
 }
 for(let i=0;i<9;i+=3){
  const [clean,limit,failure]=observations.slice(i,i+3)
  assert(clean.least>limit.least&&limit.least>.03&&failure.least===0)
 }
 for(let i=10;i<12;i++)assert(observations[i].kmh>observations[i-1].kmh+7)
 fs.writeFileSync(path.join(out,'maniobras.json'),JSON.stringify({hz:1/dt,observations},null,2))
}
