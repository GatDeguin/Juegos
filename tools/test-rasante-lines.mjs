import assert from 'node:assert/strict'
import {start,step,frame,contact,dt,impactTicks} from '../src/rasante/flight.mjs'
import {Pass,guide,records} from '../src/rasante/coach.mjs'
import {ghosts} from '../src/rasante/ghost.mjs'
import {rating,rankRun} from '../src/rasante/precision.mjs'
import {mission,statusOf,Lines,logbook,validBand,low,segment,advice} from '../src/rasante/lines.mjs'
import {team,sessionBook,exportFlight,importFlight,nickname} from '../src/rasante/league.mjs'
import {lesson,examples,cupBook} from '../src/rasante/course.mjs'
import {controls} from './rasante-flight.mjs'
function sim(id,driver,level){
 const f=start(id),frames=[frame(f)],inputs=[],pass=new Pass(),lines=new Lines()
 while(!f.done&&f.t<115&&!f.crashes){
  const u=driver(f.s)
  if(level!=null)advice(f,level,lines,{},false,false)
  step(f,u);inputs.push([u.turn||0,u.dive||0]);lines.add(f,pass);pass.add(f);frames.push(frame(f))
 }
 if(f.done)pass.close()
 const award=statusOf(f,lines)
 return {f,frames,inputs,pass,lines,award,score:rankRun(f,pass.best).score}
}
const exterior=s=>({turn:s>1560&&s<1620?-1:s>1838&&s<1894?1:0})
const arc=sim('ice',controls,1),edge=sim('ice',exterior,1)
const safe=sim('ice',s=>({...controls(s),dive:0})),avoid=sim('ice',s=>controls(s,true))
const straight=sim('ice',()=>({})),late=sim('ice',s=>({turn:+(s>1638&&s<1682)}))
const dive=sim('ice',s=>({...controls(s),dive:+(s>1860&&s<1880)}))
assert.equal(arc.award.earned,'Arco')
assert.equal(edge.award.earned,'Exterior')
assert.equal(avoid.award.earned,'')
assert.equal(safe.award.earned,'')
assert.equal(arc.score,192)
assert.equal(avoid.score,arc.score)
assert.equal(rating(safe.f,safe.pass.best),2)
assert.equal(dive.f.hit.material,'lecho')
assert.equal(straight.f.hit.part,'Casco')
assert(straight.f.s<late.f.s&&late.f.crashes)
assert(dive.lines.failures[0].lost>35)
assert(deepCheck(dive))
function deepCheck(run){
 const hit=run.f.hit
 for(let i=0;i<impactTicks;i++)step(run.f,{turn:1})
 return run.f.penalty===2&&run.f.pass===1&&hit===run.frames.at(-1).hit
}
for(const d of [0,1.99,2,2.01]){
 const p=new Pass()
 for(let i=0;i<100;i++)p.add({pass:0,gap:d,s:i})
 p.close()
 assert.equal(p.best,d===1.99?99:0)
 assert.equal(low(d),d===1.99)
}
assert.deepEqual([.599,.6,1.99,2,2.01].map(validBand),[false,true,true,false,false])
assert.equal(segment(arc.frames,arc.f.bestAt).to-segment(arc.frames,arc.f.bestAt).from,2/dt)
for(const [idx,part] of [[0,'Casco'],[4,'Bota izq.'],[10,'Guante der.']]){
 const a=Array.from({length:11},(_,i)=>[i===idx?.15:2,0,0,.075])
 const b=a.map((p,i)=>i===idx?[0,0,0,.075]:p)
 const hit=contact(a,b,x=>x)
 assert.equal(hit.part,part);assert(Math.abs(hit.point.x)<.0002)
}
const memory=sessionBook()
assert(!memory.available)
const book=logbook(memory,'ice')
assert.equal(mission(book.read()).text,'Cruzá sin chocar')
book.save(arc.f,arc.lines,arc.pass)
assert.equal(mission(book.read(),192).target,80)
book.save(edge.f,edge.lines,edge.pass)
assert(book.read().both)
assert.equal(book.read().Exterior.wall,edge.lines.wallMeters)
for(const k of [0,1,2]){
 const trial=sim('ice',exterior,k)
 assert.deepEqual(trial.frames,edge.frames)
 assert.deepEqual(sim('ice',()=>({}),k).frames,straight.frames)
}
const fast=sim('ice',s=>({...controls(s),dive:+(s>1375&&s<1495)}))
assert(fast.f.t<arc.f.t&&fast.pass.best<arc.pass.best)
for(const {f,frames,pass} of [arc,fast]){
 for(const k of ['time','chain'])ghosts(memory,k).save(f,frames,pass.best)
}
assert.equal(ghosts(memory).get('ice').time,fast.f.t)
assert.equal(ghosts(memory,'chain').get('ice').time,arc.f.t)
const raw=exportFlight(edge.f,edge.inputs)
assert(!/video|landmark|camera|image|name|data:/i.test(raw))
const guest=importFlight(raw,'ice')
assert.equal(guest.time,edge.f.t)
assert.equal(guest.chain,edge.pass.best)
for(const corrupt of [raw.slice(20),'null','{}',raw.replace(/classic/,'other'),raw.replace(/ice/,'valley'),raw.replace(/\[\[\d+/, '[[99000'),raw.replace('trace','img'),raw.replace('rasante/2','rasante/1'),'x'.repeat(950001)])
 assert.throws(()=>importFlight(corrupt,'ice'))
assert.equal(ghosts(memory).get('ice').time,fast.f.t)
assert.equal(nickname('<img>',0),'img')
const pilots=['Sol','Luz','Luna','Fede'].map((name,dye)=>({name,dye}))
for(const n of [2,3,4])for(const k of ['cup','coop']){
 const m=team(pilots.slice(0,n),k)
 for(let i=0;i<n;i++){assert.equal(m.index,i);m.submit(arc.f,80+i);if(i+1<n)m.advance()}
 assert.equal(m.title(),k==='coop'?'¡Meta en equipo!':'Ganó '+pilots[n-1].name)
 m.advance();assert(m.first&&!m.results.length)
}
const match=team(pilots.slice(0,2),'cup','Exterior')
match.submit(arc.f,500,'Arco');match.advance();match.submit(edge.f,80,'Exterior')
assert.equal(match.title(),'Ganó Luz')
const board=cupBook(memory)
const side=s=>({turn:s>392&&s<442?-1:s>538&&s<584?1:0})
const stages=[sim('needle',side),arc,sim('trees',controls),sim('valley',controls)]
for(const {f,frames,pass,lines} of stages){
 const r=board.save(f,frames,pass,lines)
 assert(f.done&&!f.crashes,f.id+' · '+f.s)
 if(f.id==='valley')assert(r.v.final>0)
 else assert(r.r.passed,f.id+' '+JSON.stringify(r))
}
for(const k in examples)assert.equal(lesson(k).clean,['early','high','brief'].includes(k))
console.table([arc,edge,safe,avoid,straight,late,dive,...stages].map(({f,award,lines,pass,score})=>({id:f.id,ruta:f.arc,clean:award.clean,paso:f.best.toFixed(3),racha:pass.best.toFixed(2),lateral:lines.wallMeters.toFixed(2),insignia:award.earned,score:f.done?score:'—'})))
console.log('Dos líneas, 3 ayudas, contactos, rivales, escuela, perfiles, copa y regreso · OK')
