// Simulated software input, not a measurement of real cameras or people.
// Position gates refer to a visible marker in the course. Vary the phase of
// the 30 Hz sample against the 120 Hz simulation, with no position correction.
// The delayed sets follow the same markers with and without a projection.
// They measure cue timing in isolation, not human response to HUD wording.
import {start,step,frame} from '../src/rasante/flight.mjs'
import {Wings} from '../src/rasante/pose.mjs'
import {Lines,statusOf,cueStation,advice} from '../src/rasante/lines.mjs'
import {Pass} from '../src/rasante/coach.mjs'
import {exportFlight,importFlight} from '../src/rasante/league.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
function trace({side='Arco',turns:t,dive,duration=10,gain=1,assist=false,lag=0,anticipate=false,offset=0,driver='pose',noise=0}){
 const w=new Wings()
 w.gain=gain
 const f=start('ice'),pass=new Pass(),lines=new Lines(),frames=[frame(f)],inputs=[],body=[]
 const ticks=lag*120/1000
 let time=0,pad,dir=0,pic=0
 function feed(tilt,fold=0){
  time+=1000/30
  const a=tilt+noise*(.62*Math.sin(time*.71)+.38*Math.cos(time*.103))
  const open=fold?.16:1
  w.feed({angle:a,wrist:a,left:assist?null:open,right:assist?null:open,head:null},time,assist)
  return w.take(time)
 }
 for(const [tilt,count] of [[0,30],[-.23,16],[.23,16],[0,15]])for(let i=0;i<count;i++)pad=feed(tilt)
 const first=side==='Arco'?1:-1
 while(!f.crashes&&!f.done&&f.t<24){
  const reading=frames[Math.max(0,Math.round(frames.length-1-ticks))]
  const seen=cueStation(reading,anticipate?lag:0)
  const command=(+(seen>t[0]&&seen<t[1])-+(seen>t[2]&&seen<t[3]))*first
  const diveAt=assist?f.s:seen
  const tuck=+(diveAt>dive&&diveAt<dive+duration)
  if((f.ticks+offset)%4===0){
   const a=command*.34
   if(a!==dir||tuck!==pic)body.push([f.ticks,a,tuck])
   dir=a;pic=tuck;pad=feed(dir,pic)
  }
  const u=driver==='keys'?{turn:command,dive:tuck}:{turn:pad.turn,dive:assist?tuck:pad.dive}
  inputs.push([u.turn,u.dive])
  step(f,u);lines.add(f,pass);pass.add(f)
  frames.push(frame(f))
 }
 if(f.done)pass.close()
 const result=statusOf(f,lines)
 const metric={complete:f.done,score:Math.max(0,Math.floor(pass.best)-30*f.crashes),ticks:f.ticks,chain:pass.best,gap:f.best,line:f.arc,side:lines.wallMeters,tags:lines.tags,back:lines.returned,medal:result.earned,miss:f.hit?.part}
 return {f,pass,inputs,frames,body,metric}
}

const dir=process.env.RASANTE_FRAMES||'qa/rasante/cuerpo'
fs.mkdirSync(dir,{recursive:true})
const rows=[],controls=[]
const delays=[4,8,12,16,19].map(t=>1000*t/120)
const aimed=(side,assist)=>({
 side,assist,turns:side==='Arco'?[1571.84,1619.84,1717.84,1759.84]:[1558,1619.2,1836,1892],
 dive:side==='Arco'?(assist?1860:1855.933):0
})
for(const side of ['Arco','Exterior'])for(const assist of [false,true])for(const gain of [.75,1,1.25])for(let offset=0;offset<4;offset++){
 const setup={...aimed(side,assist),offset,gain,noise:.012}
 const tr=trace(setup),{f,frames,inputs,body,metric}=tr
 const raw=exportFlight(f,inputs)
 const read=importFlight(raw,'ice','classic',name=>start(name))
 assert.equal(read.time,f.t)
 assert(Math.abs(read.chain-metric.chain)<.0001)
 if(gain===1&&offset===0)fs.writeFileSync(path.join(dir,side+'-'+(assist?'asistido':'brazos')+'.rasante.json'),raw)
 assert.equal(metric.medal,side,JSON.stringify({setup,metric}))
 assert(metric.gap>=.2&&metric.gap<.6)
 const delayed=delays.map(lag=>({lag,raw:trace({...setup,lag}).metric,earlier:trace({...setup,lag,anticipate:true}).metric}))
 rows.push({setup,body,metric,delayed})
}
for(const name of ['neutral','tarde','alas abiertas','demasiado','picada temprana','exterior breve']){
 const cfg=aimed(name.startsWith('exterior')?'Exterior':'Arco',false)
 if(name==='neutral')cfg.turns=[0,0,0,0]
 if(name==='tarde')cfg.turns=[1638,1682,0,0]
 if(name==='alas abiertas')cfg.duration=0
 if(name==='demasiado')cfg.duration=24
 if(name==='picada temprana')cfg.dive=1810
 if(name==='exterior breve')cfg.turns[1]-=2.3
 const r=trace(cfg)
 controls.push({name,setup:cfg,metric:r.metric})
}
assert(controls[0].metric.miss&&controls[1].metric.miss)
assert.equal(controls[2].metric.medal,'')
assert(controls[3].metric.miss)
assert(!controls.at(-1).metric.medal)
const f=Object.freeze({...start('ice'),s:1541}),goal={line:'Arco'}
const cmd=(frame,web,assist,ms=100,level=1)=>advice(frame,level,null,goal,web,false,assist,ms)
assert.equal(cmd(f,true,false),'Hacia el arco →')
assert.equal(cmd(f,true,true),'Hacia el arco →')
assert.equal(cmd(f,true,false,0),'')
assert.equal(cmd(f,false,false),'')
assert.equal(cmd(f,true,false,100,2),'')
assert.match(cmd({...f,s:1812},true,false),/codos/)
assert.doesNotMatch(cmd({...f,s:1812},true,true),/Picar|codos/)
assert.match(cmd({...f,s:1835},true,true),/Picar/)
assert.equal(cueStation(f,999),cueStation(f,160))
assert.equal(cueStation({...f,hit:true},100),f.s)
const result={
 kind:'Ensayo de software con entradas sintéticas. Sin participante ni captura de webcam.',
 hz:30,hzSimulation:120,angle:.34,calibration:.23,phaseOffsets:4,noiseAmplitude:.012,rows,controls,
 measures:{complete:rows.filter(r=>r.metric.complete).length,correct:rows.filter(r=>r.metric.medal===r.setup.side).length,
 delay:delays.map((lag,i)=>({lag,raw:rows.filter(r=>r.delayed[i].raw.medal===r.setup.side).length,earlier:rows.filter(r=>r.delayed[i].earlier.medal===r.setup.side).length}))}
}
assert(result.measures.delay.every(q=>q.earlier>=q.raw))
console.log(result.measures,controls.map(q=>[q.name,q.metric.miss,q.metric.medal]))
fs.writeFileSync(path.join(dir,'ensayo.json'),JSON.stringify(result,null,2))
