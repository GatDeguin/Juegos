import assert from 'node:assert/strict'
import fs from 'node:fs'
import pathUtil from 'node:path'
import {start,step,frame,dt,path,grade,clock,trackHeight,envelope,replaySample,routes} from '../src/rasante/flight.mjs'
import {controls} from './rasante-flight.mjs'
import {challenge,currents,daily,atWater,waveY,woodGap} from '../src/rasante/variants.mjs'
import {Pass} from '../src/rasante/coach.mjs'
import {Lines,statusOf} from '../src/rasante/lines.mjs'
import {team,exportFlight,importFlight,sessionBook} from '../src/rasante/league.mjs'
import {approachStep,launchCanopy,target} from '../src/rasante/landing.mjs'
import {Framing,Wings} from '../src/rasante/pose.mjs'
import {meters} from '../src/rasante/lodge.js'
import {inspectStage} from '../src/rasante/course.mjs'
const out=process.env.RASANTE_FRAMES||'qa/rasante/variantes'
fs.mkdirSync(out,{recursive:true})
const table={},curves={},hardware={}
const save=(k,v)=>fs.writeFileSync(pathUtil.join(out,k+'.json'),JSON.stringify(v,null,2))
const store=sessionBook()
const bend=s=>s>2135&&s<2182?-1:s>2380&&s<2468?1:s>2670&&s<2710?-1:s>3050&&s<3100?-1:0
const edge=(s,a=1620)=>s>1560&&s<a?-1:s>1838&&s<1894?1:0
const outside=s=>({turn:edge(s)})
const crossing=(s,last=3086)=>({turn:+(s>3040&&s<last)-+(s>3210&&s<3259)})
const willow=s=>({turn:-controls(s).turn})
const needle=(s,k=442)=>({turn:s>392&&s<k?-1:s>538&&s<584?1:0})
const curve=(f,s)=>[f.t,f.s,f.x,f.h,f.y,f.fall,f.speed,f.roll,f.tuck,f.gap,s]
const nav=(name,key,driver=s=>controls(s),code='20261230')=>{
 const trial=Object.hasOwn(routes,key)&&!['pass','lake'].includes(key)?null:challenge(key,code),id=trial?.id||key
 const f=start(id,trial),frames=[frame(f)],inputs=[],pass=new Pass(),lines=new Lines(),trace=[]
 let maxError=0,energyGain=0
 while(!f.done&&!f.crashes&&f.t<110){
  const u={turn:0,dive:0,...driver(f.s,f)}
  const {x,y,s,speed}=f
  inputs.push([u.turn,u.dive])
  step(f,u);lines.add(f,pass);pass.add(f)
  frames.push(frame(f))
  energyGain=Math.max(energyGain,.5*(f.speed**2-speed**2)+9.81*(f.y-y))
  if(!f.crashes)maxError=Math.max(maxError,Math.abs(Math.hypot(f.x-x,f.y-y,f.s-s)/dt-f.speed))
  if(f.ticks%4===0)trace.push(curve(f,u.turn))
 }
 if(f.done)pass.close()
 const pos=s=>frames.find(g=>g.s>=s),win=statusOf(f,lines)
 const aim={id,trial:trial?.version,seconds:f.t,done:f.done,x:f.x,best:f.best,chain:pass.best,line:f.arc,award:win.earned,side:lines.wallMeters,crashes:f.crashes,impact:f.hit,water:f.splash,energyGain,maxError,save:lines.rescue}
 if(f.id==='pass'&&pos(2865))aim.height=pos(2865).y-trackHeight('pass',pos(2865).s)
 table[name]=aim
 if(f.done&&!f.crashes){
  const file=exportFlight(f,inputs,trial?.version)
  fs.writeFileSync(pathUtil.join(out,name+'.rasante.json'),file)
  const guest=importFlight(file,id,trial?.version,k=>start(k,trial))
  assert.equal(guest.time,f.t);assert.equal(guest.chain,pass.best)
  if(trial)assert.throws(()=>importFlight(file,id))
 }
 if(f.hit)assert.deepEqual(replaySample(frames,f.ticks).hit,f.hit)
 return {f,frames,inputs,pass,lines,win,aim,trace,pos}
}
function success(v){assert(v.f.done&&!v.f.crashes,JSON.stringify(v.aim));return v}
const test=(...args)=>success(nav(...args))
const normal=test('arco','ice')
const edgeOK=test('ladera','ice',outside)
const neutral=nav('falla-neutra','ice',()=>({}))
const tooLate=nav('falla-tardia','ice',s=>({turn:+(s>1638&&s<1682)}))
assert.equal(normal.win.earned,'Arco')
assert.equal(edgeOK.win.earned,'Exterior')
assert.equal(neutral.f.hit.part,'Casco');assert(tooLate.f.s>neutral.f.s)
const stage=test('aguja-izquierda','needle',s=>needle(s))
assert(inspectStage(stage.f,stage.frames,stage.pass,stage.lines).secrets[0])
test('aguja-derecha','needle')
const treeRight=test('bosque-derecha','trees')
const treeLeft=test('bosque-izquierda','trees',willow)
assert(inspectStage(treeRight.f,treeRight.frames,treeRight.pass,treeRight.lines).passed)
assert(inspectStage(treeLeft.f,treeLeft.frames,treeLeft.pass,treeLeft.lines).secrets[2])
const high=test('paso-alto','pass',s=>({turn:bend(s)}))
const under=test('paso-tunel','pass',s=>({turn:bend(s),dive:+(s>2765&&s<2860)}))
assert(high.aim.height>-1&&under.aim.height< -4.45&&under.f.t<high.f.t)
assert(nav('techo','pass',s=>({turn:bend(s),dive:+(s>2765&&s<2824)})).f.crashes)
const dry=test('lago-sin-toque','lake',()=>({}))
const wet=test('lago-izquierda','lake',s=>({turn:+(s>4155&&s<4175)-+(s>4200&&s<4220)}))
assert(!dry.f.splash&&wet.f.splash?.arm==='left')
assert.deepEqual(wet.frames[Math.round(wet.f.splash.t*120)].splash,wet.f.splash)
assert(nav('lago-cuerpo','lake',s=>({dive:+(s>4120&&s<4200)})).f.crashes)
const rain=nav('temporal-sin-ajuste','rain')
assert.equal(rain.f.hit?.material,'madera')
const adjusted=test('temporal-corregido','rain',s=>crossing(s,3083))
assert(adjusted.f.best<1)
test('nevada','snow')
const wind=test('viento','wind')
test('nube','cloud')
const long=test('resistencia','lives')
assert(!long.f.penalty)
const steady=test('libre-recuperar','free',s=>({...controls(s),dive:+(s>1860&&s<1864)}))
assert(steady.aim.energyGain<1e-6)
const late=nav('libre-tarde','free')
assert(late.f.crashes)
const pump=nav('libre-bombeo','free',(s,f)=>({...controls(s),dive:+(Math.round(f.t*120)%55<18&&s<1520)}))
assert(pump.aim.energyGain<1e-6)
assert.equal(daily(new Date('2026-12-30T23:59:59-03:00')),'20261231')
for(const code of ['20261230','20261231']){
 const driver=s=>code.endsWith('0')?{turn:edge(s,1630)}:{...controls(s),turn:+(s>1574&&s<1615)-+(s>1720&&s<1762)}
 const a=test('reto-'+code,'today',driver,code)
 const b=test('revancha-'+code,'today',driver,code)
 assert.equal(a.win.earned,a.f.trial.line)
 assert.deepEqual(a.frames,b.frames)
 const raw=exportFlight(a.f,a.inputs,a.f.trial.version)
 assert.throws(()=>importFlight(raw,'ice','exp3-today-20000101'))
}
for(const bad of ['','','-9012793','000','<admin/>','000000000'])assert.throws(()=>challenge('today',bad))
for(const [name,k] of [['sin-picar',0],['picada-corta',10],['picada-larga',20]]){
 const run=nav(name,'ice',s=>({...controls(s),dive:+(s>1860&&s<1860+k)}))
 curves[name]=run.trace.filter(a=>a[1]>=1835&&a[1]<=2080)
}
assert(table['sin-picar'].best>1&&table['picada-corta'].best<.6&&table['picada-larga'].crashes)
for(const [name,a,b] of [['breve',1450,1464],['sostenido',1450,1490],['tardio',1510,1550]]){
 const r=nav('viraje-'+name,'ice',s=>({turn:+(s>a&&s<b)}))
 curves[name]=r.trace.filter(v=>v[1]>1430&&v[1]<1630)
 const rel=r.pos(b)
 assert(r.pos(b+7).x>rel.x)
}
assert(curves.breve.at(-1)[2]<curves.sostenido.at(-1)[2])
for(const [name,time,turn,auto] of [['centrado',1,0,false],['lateral',1,.12,false],['freno',1,0,false],['tarde',3,0,false],['asistido',3,0,true]]){
 const f=start('landing',challenge('landing'))
 while(!f.done&&f.t<30){
  if(f.t>=time&&!f.opened)launchCanopy(f)
  approachStep(f,{turn,brake:name==='freno'&&f.t>2?1:0},auto)
 }
 assert(f.done)
 table['isla-'+name]={seconds:f.t,open:f.opened?.t,landing:f.landing,rescue:f.rescued}
}
assert(table['isla-centrado'].landing.distance<1)
assert(table['isla-lateral'].landing.distance>target.radius)
assert(table['isla-freno'].landing.distance>target.radius)
assert(table['isla-tarde'].rescue&&table['isla-asistido'].landing)
assert.deepEqual([1.99,2,2.01,1.999,.5999,.6].map(meters),['1,99 m','2,00 m','2,01 m','1,99 m','0,59 m','0,60 m'])
const duel=team([{name:'Sol',dye:0},{name:'Luz',dye:1}],'cup','Exterior')
duel.submit(normal.f,200);duel.advance();duel.submit(normal.f,45)
assert.equal(duel.title(),'Sin insignia · revancha')
for(const assist of [false,true])for(const gain of [.75,1,1.25]){
 const g=new Wings();g.gain=gain
 let time=0
 const feed=a=>{time+=1000/30;g.feed({angle:a,left:assist?null:1,right:assist?null:1,wrist:a,head:null},time,assist);return g.take(time)}
 for(const [a,n] of [[0,30],[-.23,16],[.24,16],[0,15]])for(let k=0;k<n;k++)feed(a)
 assert.equal(g.stage,3)
 let peak=0,ok=0
 for(let i=0;i<30*60;i++)peak=Math.max(peak,Math.abs(feed(.017*Math.sin(i*51)+.013*Math.cos(i*.27)).turn))
 assert(peak<.02)
 for(let j=0;j<50;j++){
  const dir=j%2?1:-1
  feed(dir*.21)
  if(feed(dir*.21).turn*dir>.36)ok++
  for(let k=0;k<6;k++)feed(dir*.21)
 }
 assert.equal(ok,50);assert(g.take(time+340).lost)
 hardware[(assist?'hombros-':'brazos-')+gain]={peak,correctInTwoSamples:ok,turns:50}
}
save('simulacion',{table,synthetic:hardware,curves:{columns:['sec','station','x','height','y','fall','speed','roll','tuck','gap','turn'],data:curves}})
console.table(Object.entries(table).map(([k,a])=>({test:k,seconds:a.seconds.toFixed(3),min:a.best?.toFixed(3),hits:a.crashes,medal:a.award,impact:a.impact?.part})))
console.log('Variantes, vuelo y seis configuraciones de entrada sintética verificadas')
