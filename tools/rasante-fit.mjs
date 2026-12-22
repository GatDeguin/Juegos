// Tune the optics against art direction, never treating concept art as film.
// Run after --baseline. Parameter search sees only the training regions.
// The held-out camera and flight segment are opened after the choice is fixed.
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {run} from './rasante-flight.mjs'
import {createHash} from 'node:crypto'
import {describeIce} from './rasante-ice-photo.mjs'
import {describeRock} from './rasante-photometry.mjs'

const [name,action]=process.argv.slice(2)
assert(/^[a-z0-9_-]{1,48}$/i.test(name||''))
const rock=process.env.RASANTE_SUBJECT==='rock'
const daylight=process.env.RASANTE_SUBJECT==='daylight'
const firn=daylight||process.env.RASANTE_SUBJECT==='firn'
const measured=rock||firn
const subject=daylight?'daylight':rock?'rock':firn?'firn':'ice'
const dir='qa/rasante/'+name+'/',cfg=daylight?'src/rasante/skylight.json':rock?'src/rasante/crag.json':'src/rasante/glacier.json',build='Rasante-Offline.html'
const input=JSON.parse(fs.readFileSync(cfg)),keys=daylight?['bleach','sky','contrast','sun']:rock?['exposure','slope','joint','grain']:['transmission','depth','reflection','frost']
const read=f=>fs.readFileSync(f)
const digest=f=>createHash('sha256').update(read(f)).digest('hex')
const result=dir+'fit.json',base=dir+'base.html'
assert(fs.existsSync(base),'Primero guardá una referencia')
if(action==='--accept'){
 const r=JSON.parse(read(result))
 assert((r.subject||'ice')===subject&&r.pass&&digest(base)===r.base&&digest(build)===r.build&&digest(cfg)===r.original,
  'La búsqueda no pasó los controles o cambió la versión')
 fs.writeFileSync(cfg,JSON.stringify(r.winner)+'\n')
 console.log('Óptica elegida',r.winner)
 process.exit(0)
}
assert(!action||action==='--check')
const initial=keys.map(k=>input[k])
const {frames}=run('valley')
const references=['06-ojo-de-hielo','07-ojo-de-hielo-pov','05-grieta']
const reference=measured?[]:references.map(k=>'data:image/jpeg;base64,'+read('propuestas/rasante/capturas/'+k+'.jpg').toString('base64'))
const crop06=[.222,.215,.377,.548],crop07=[.205,.242,.36,.58],crop05=[.71,.163,.855,.48]
function sample(s,mode,ref,region,guide){
 return {s,mode,f:frames.find(q=>q.s>=s),ref,region,guide}
}
const training=firn?[
 sample(1050,'chase',0,[.078,.294,.221,.586]),
 sample(1645,'chase',0,[.315,.24,.401,.51]),
 sample(1652,'chase',0,[.262,.251,.383,.555]),
 sample(1658,'chase',0,[.198,.227,.337,.578])
]:rock?[
 sample(310,'chase',0,[.772,.385,.925,.657]),
 sample(760,'chase',0,[.102,.34,.243,.599]),
 sample(1652,'chase',0,[.846,.262,.975,.55]),
 sample(3100,'chase',0,[.742,.18,.887,.45])
]:[sample(1645,'chase',0,[.315,.24,.401,.51],crop06),
 sample(1652,'chase',0,[.262,.251,.383,.555],crop06),
 sample(1658,'chase',0,[.198,.227,.337,.578],crop06)]
const validation=firn?[
 sample(1647,'pov',1,[.26,.28,.373,.56]),
 sample(1654,'pov',1,[.208,.255,.33,.577]),
 sample(1495,'pov',1,[.75,.175,.92,.5])
]:rock?[
 sample(210,'pov',1,[.118,.313,.272,.601]),
 sample(478,'pov',1,[.134,.284,.29,.539]),
 sample(1634,'pov',1,[.812,.254,.969,.548]),
 sample(2618,'pov',1,[.056,.307,.206,.594])
]:[sample(1647,'pov',1,[.26,.28,.373,.56],crop07),
 sample(1654,'pov',1,[.208,.255,.33,.577],crop07),
 sample(1495,'pov',2,[.75,.175,.92,.5],crop05)]
// The original film is now a training reference. Hold out other camera
// positions in the game. A second film is checked only after installation.
if(daylight){
 training.push(sample(1350,'chase',0,[.78,.27,.934,.55]),sample(1115,'chase',0,[.044,.33,.194,.64]))
 validation.push(sample(1460,'pov',1,[.058,.29,.24,.551]),sample(1660,'pov',1,[.162,.267,.32,.519]))
}
const profiles=daylight?'tools/rasante-film.json':firn?'tools/rasante-ice-photo.json':'tools/rasante-photometry.json'
function targets(holdout){
 const records=JSON.parse(read(profiles)).records.filter(r=>daylight?true:firn?(r.source===2)===holdout:(holdout?[1,2]:[0,3]).includes(r.source))
 assert(records.length>1)
 return records[0].stats.map((_,i)=>records.reduce((sum,r)=>sum+r.stats[i],0)/records.length)
}
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
async function setup(file){
 const p=await browser.newPage({viewport:{width:960,height:540}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-500))})
 await p.goto(pathToFileURL(file).href+'?qa=1')
 if(measured)await p.addScriptTag({content:'window.describeSurface='+(firn?describeIce:describeRock).toString()})
 await p.evaluate(async ({refs,rock,firn,daylight})=>{
  __flight.act('ice');await __flight.prepare(false);__flight.act('home')
  const {view}=__flight.current
  view.resize('high')
  const meshes=view.cam.parent.children
  const dial=daylight?meshes.find(m=>m.userData.light)?.userData.light:rock?meshes.find(m=>m.material?.userData?.crag)?.material.userData.crag:meshes.find(m=>m.userData.ice)?.userData.ice
  const canvas=document.querySelector('#world'),c=document.createElement('canvas')
  c.width=112;c.height=144
  const ctx=c.getContext('2d',{willReadFrequently:true})
  const imgs=await Promise.all(refs.map(async src=>{
   const img=new Image();img.src=src;await img.decode();return img
  }))
  // Compare distributions, not aligned pixels. Most samples are from the
  // face of the ice. No overlay, pilot or camera preview in these crops.
  function describe(img,[x0,y0,x1,y1]){
   ctx.drawImage(img,x0*img.width,y0*img.height,(x1-x0)*img.width,(y1-y0)*img.height,0,0,c.width,c.height)
   const d=ctx.getImageData(0,0,c.width,c.height).data,levels=[],cyan=[],blue=[]
   if(rock||firn)return window.describeSurface(d)
   let clipped=0,fine=0,coarse=0
   for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2],l=.2126*r+.7152*g+.0722*b
    if(l>249||l<6)clipped++
    levels.push(l);cyan.push(g-r);blue.push(b-g)
    if(i/4%c.width>8){
     fine+=Math.abs(g-d[i-3])
     coarse+=Math.abs(g-d[i-31])
    }
   }
   function quant(a,...levels){
    a.sort((x,y)=>x-y)
    return levels.map(p=>a[Math.floor(p*a.length)])
   }
   return {clip:clipped/levels.length,stats:[...quant(levels,.07,.29,.57,.81,.96),...quant(cyan,.2,.6,.9),
    ...quant(blue,.25,.75),fine/levels.length,coarse/levels.length]}
  }
  window.measureMaterial=(cases,params,profiles)=>{
   if(params){
    if(!dial)throw Error('No hay uniformes ajustables')
    dial.fromArray(params)
   }
   return cases.map(({s,f,mode,ref,region,guide})=>{
    view.render(f,mode)
    const actual=describe(canvas,region),target=rock||firn?{stats:profiles[ref]}:describe(imgs[ref],guide)
    const diff=actual.stats.map((x,i)=>Math.abs(x-target.stats[i])*(firn?1:i===10?4:i===11?2:1))
    return {s,mode,loss:diff.reduce((a,b)=>a+b)/diff.length,...actual,target:target.stats}
   })
  }
 },{refs:reference,rock,firn,daylight})
 return p
}
function score(rows){
 return rows.reduce((sum,r)=>sum+r.loss+Math.max(0,r.clip-.012)*500,0)/rows.length
}
const train=measured?targets(false):null
const measure=(p,list,params)=>p.evaluate(([cases,values,refs])=>window.measureMaterial(cases,values,refs),
 [list,params,measured?[train,list.some(r=>r.ref===1)?targets(true):null]:null])
const bounds=daylight?[[.18,.8],[.74,1.48],[.38,1.34],[.16,1.08]]:rock?[[.81,2.38],[.56,2.1],[.29,1],[.25,1.79]]:[[.42,2.45],[.52,1.92],[.32,1.67],[.58,1.14]]
const fix=a=>a.map((v,k)=>+Math.max(bounds[k][0],Math.min(bounds[k][1],v)).toFixed(3))
function passes(a,b,A,B){
 return b.train<a.train*.95&&b.holdout<a.holdout*.97&&
  B.every((r,i)=>r.clip<.025&&r.loss<=A[i].loss*1.05)
}
function radical(n,base){
 let x=0,scale=1
 while(n>0){scale/=base;x+=(n%base)*scale;n=Math.floor(n/base)}
 return x
}
try{
 const p=await setup(build),trials=[]
 if(action==='--check'){
  const fit=JSON.parse(read(result))
  assert.equal(fit.subject||'ice',subject)
  if(measured)assert.equal(fit.reference,digest(profiles))
  assert.deepEqual(input,fit.winner)
  assert(fit.pass&&fit.base===digest(base))
  // Measure the installed defaults without injecting shader parameters.
  const actual=await measure(p,[...training,...validation],null)
  const a=fit.a,b={train:score(actual.slice(0,training.length)),holdout:score(actual.slice(training.length))}
  const drift=Math.max(...actual.map((r,i)=>Math.abs(r.loss-fit.B[i].loss)))
  assert.deepEqual(errors,[])
  assert(drift<.35&&passes(a,b,fit.A,actual),
   'La compilación no reproduce la óptica seleccionada')
  fs.writeFileSync(dir+'installed.json',JSON.stringify({build:digest(build),fit:digest(result),b,drift},null,2))
  console.log('Óptica instalada',b,'desvío máximo',drift)
 }else{
  let best
  async function test(values){
   const params=fix(values)
   if(trials.some(t=>t.params.every((x,i)=>x===params[i])))return
   const rows=await measure(p,training,params)
   const trial={params,score:score(rows),clip:Math.max(...rows.map(r=>r.clip))}
   trials.push(trial)
   if(trial.clip<.025&&(!best||trial.score<best.score))best=trial
  }
  await test(initial)
  for(let k=1;k<=16;k++)await test(bounds.map(([a,b],i)=>a+(b-a)*radical(k,[2,3,5,7][i])))
  assert(best,'Ninguna variante cumple exposición')
  for(const fraction of [.15,.055]){
   for(let i=0;i<4;i++){
    const before=best.params
    for(const sign of [-1,1])await test(before.map((v,j)=>i===j?v+sign*fraction*(bounds[i][1]-bounds[i][0]):v))
   }
  }
  const pick=best.params
  const B=await measure(p,[...training,...validation],pick)
  await p.close()
  const control=await setup(base)
  const A=await measure(control,[...training,...validation],null)
  await control.close()
  const summary=rows=>({train:score(rows.slice(0,training.length)),holdout:score(rows.slice(training.length))})
  const a=summary(A),b=summary(B)
  const winner=Object.fromEntries(keys.map((k,i)=>[k,pick[i]]))
  // Reject a fit that buys similarity with clipping or a regression on a
  // different glacier wall. No retuning on validation rows.
  const pass=passes(a,b,A,B)
  assert.deepEqual(errors,[])
  fs.writeFileSync(result,JSON.stringify({subject,reference:measured?digest(profiles):undefined,base:digest(base),build:digest(build),original:digest(cfg),
   winner,trials,A,B,a,b,pass},null,2))
  console.log({trials:trials.length,initial:trials[0].score,winner,a,b,pass})
  console.table(B.map((r,i)=>({s:r.s,mode:r.mode,A:A[i].loss.toFixed(2),B:r.loss.toFixed(2),clip:r.clip})))
  if(!pass)process.exitCode=1
 }
}finally{await browser.close()}
