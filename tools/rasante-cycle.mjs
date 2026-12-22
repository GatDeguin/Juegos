// Keep each search in its own copy. A failed test or an interrupted process
// must leave the real game's settings, build and control shots untouched.
import fs from 'node:fs'
import {reviewPage} from './rasante-panel.mjs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const offline='Rasante-Offline.html',web='docs/Rasante.html'
const configFile=subject=>subject==='daylight'?'src/rasante/skylight.json':subject==='rock'?'src/rasante/crag.json':'src/rasante/glacier.json'
const read=f=>fs.readFileSync(f)
const json=f=>JSON.parse(read(f))
const hash=f=>createHash('sha256').update(read(f)).digest('hex')
const save=(f,v)=>fs.writeFileSync(f,JSON.stringify(v,null,2)+'\n')
function copy(src,dest){
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.cpSync(src,dest,{recursive:true})
}
export function gate({fit,installed,perf,visual,version,room,motion,config}){
 assert(fit.pass&&fit.base===version.base&&fit.trials.length>=16,'Falta un ajuste verificable')
 assert.deepEqual(config,fit.winner)
 assert(installed.build===version.build&&installed.drift<.35)
 assert(installed.b.train<fit.a.train*.95&&installed.b.holdout<fit.a.holdout*.97)
 assert.deepEqual(perf.version,version)
 assert.deepEqual(visual.version,version)
 assert.deepEqual(perf.flags,[],'Regresión de fluidez o postura')
 for(const side of ['A','B'])for(const tracking of [false,true]){
  const rows=perf.rows.filter(r=>r.tag.startsWith(side)&&r.tracking===tracking)
  assert.equal(new Set(rows.map(r=>r.tag)).size,4)
  assert(rows.every(r=>r.fps>0&&r.frame95>0&&(!tracking||r.hz>0&&r.delay50>0)))
 }
 assert.deepEqual(motion.images,[version.base,version.build])
 assert(room.hash===motion.hash&&room.mobile&&room.desktop)
 return {state:'pendiente de comparación a ciegas',version,settings:fit.winner,
  scores:{before:fit.a,after:installed.b},realFootageVerified:false}
}
export function judge(decision,report){
 assert(report.id===decision.id&&report.base===decision.version.base&&report.build===decision.version.build,'Respuestas de otra versión')
 assert.equal(report.test,'preferencia entre versiones','La identificación de una filmación se analiza por separado')
 assert.equal(report.votes.length,3)
 assert.equal(new Set(report.votes.map(v=>v.scene)).size,3)
 let balance=0
 for(const {firstSource,choice} of report.votes){
  assert(['A','B'].includes(firstSource)&&['A','B','='].includes(choice))
  if(choice!=='=')balance+=choice===firstSource?-1:1
 }
 const review=report.votes.filter(v=>v.choice===v.firstSource).map(({scene,cue})=>({scene,cue}))
 return {...decision,balance,review,state:balance>0?'preferencia por la candidata':balance<0?'conservar la referencia':'empate, conservar la referencia'}
}
// A round is one unit of preference. Keep the positions in frame
// coordinates, then resolve them against the immutable simulation trace.
function locate(vote,trace){
 const pin=vote.pin
 if(pin==null)return null
 const {frame,x,y,side}=pin
 assert(Number.isInteger(frame)&&frame>=0&&frame<48)
 assert(Number.isInteger(x)&&x>=0&&x<640&&Number.isInteger(y)&&y>=0&&y<360)
 assert(['A','B'].includes(side))
 assert(Number.isFinite(trace?.stations[frame]))
 return {camera:trace.camera,station:trace.stations[frame],frame,x,y,side,cue:vote.cue||''}
}
export function panel(decision,motion,reports){
 assert(reports.length>0&&motion.scenes.length===3)
 assert.deepEqual(motion.images,[decision.version.base,decision.version.build])
 const seen=new Set(),rounds={current:0,previous:0,tied:0}
 const scenes=motion.scenes.map(({label})=>({label,current:0,previous:0,tied:0,marks:[]}))
 for(const report of reports){
  assert(/^[a-f0-9]{32}$/.test(report.batchId)&&!seen.has(report.batchId),'Ronda duplicada o sin identificar')
  seen.add(report.batchId)
  const {balance}=judge(decision,report)
  rounds[balance===0?'tied':balance>0?'current':'previous']++
  for(const v of report.votes){
   const index=scenes.findIndex(r=>r.label===v.scene)
   assert(index>=0,'Escena de otra prueba')
   const row=scenes[index]
   row[v.choice==='='?'tied':v.choice===v.firstSource?'previous':'current']++
   const mark=locate(v,motion.scenes[index])
   if(mark)row.marks.push({...mark,source:mark.side===v.firstSource?'previous':'current'})
  }
 }
 const decisive=rounds.current+rounds.previous
 return {id:decision.id,version:decision.version,rounds,realFootageVerified:false,
  wilson95:decisive?uncertainty(rounds.current,decisive):null,
  scenes:scenes.sort((a,b)=>b.previous-a.previous)}
}
// Approximate Wilson interval for a single scene across independent viewers.
// Never pool three correlated decisions made by the same viewer.
export function uncertainty(success,n){
 assert(Number.isInteger(n)&&n>0&&Number.isInteger(success)&&success>=0&&success<=n)
 const p=success/n,z=1.95996398454,k=z*z/n
 const center=(p+k*.5)/(1+k)
 const radius=z*Math.sqrt((p*(1-p)+k*.25)/n)/(1+k)
 return [Math.max(0,center-radius),Math.min(1,center+radius)]
}
// Keep local video identification distinct from A/B preferences. Responses
// from one person can be correlated. Report raw counts without a realism score.
export function diagnose(decision,reports,motion){
 assert(reports.length>0,'Faltan respuestas con video')
 const scenes=new Map(),seen=new Set()
 for(const r of reports){
  if(r.batchId!==undefined){
   assert(/^[a-f0-9]{32}$/.test(r.batchId)&&!seen.has(r.batchId),'Sesión duplicada o no válida')
   seen.add(r.batchId)
  }
  assert(r.id===decision.id&&r.build===decision.version.build&&r.test==='identificación con video local')
  assert(r.votes.length>0&&r.votes.length<=3&&new Set(r.votes.map(v=>v.scene)).size===r.votes.length)
  for(const vote of r.votes){
   const {scene,firstSource,choice,cue}=vote
   assert(typeof scene==='string'&&['A','B'].includes(choice)&&['A','B'].includes(firstSource))
   const row=scenes.get(scene)??{scene,shown:0,correct:0,cues:[]}
   if(vote.pin&&motion){
    const mark=locate(vote,motion.scenes.find(t=>t.label===scene))
    ;(row.marks??=[]).push({...mark,source:mark.side===firstSource?'film':'current'})
   }
   row.shown++
   if(choice===firstSource){
    row.correct++
    if(cue)row.cues.push(cue)
   }
   scenes.set(scene,row)
  }
 }
 // Rank by the lower bound instead of sending a lone positive vote to
 // the front of the queue. No threshold for claiming perceptual equivalence.
 for(const r of scenes.values()){
  r.wilson95=uncertainty(r.correct,r.shown)
  const counts=new Map()
  for(const cue of r.cues)counts.set(cue,1+(counts.get(cue)||0))
  r.cueCounts=Array.from(counts,([cue,n])=>({cue,n})).sort((a,b)=>b.n-a.n)
 }
 return {id:decision.id,build:decision.version.build,reports:reports.length,realFootageVerified:false,
  withoutSessionId:reports.length-seen.size,
  scenes:[...scenes.values()].sort((a,b)=>b.wilson95[0]-a.wilson95[0])}
}
// Keep the second recording outside the optimiser. Rank the local failures
// too, so that a global gain cannot hide a colour shift or a bad station.
export function compareFootage({scores,probes}){
 const {A,B}=scores
 assert.equal(probes.length,6)
 const keys=['color','light','detail','total']
 for(const side of [A,B]){
  assert.equal(side.rows.length,6)
  for(const k of keys){
   const sum=side.rows.reduce((sum,r,i)=>{
    assert(probes[i][0]===r.s&&Number.isFinite(r[k])&&r[k]>=0)
    return sum+r[k]
   },0)
   assert(Math.abs(side.average[k]-sum/6)<1e-6)
  }
 }
 const changes=A.rows.map((r,i)=>({s:r.s,delta:B.rows[i].total-r.total}))
 const better=changes.filter(r=>r.delta<0).length
 const worse=changes.filter(r=>r.delta>0).sort((a,b)=>b.delta-a.delta)
 return {before:A.average,after:B.average,better,worse,
  regressions:keys.filter(k=>B.average[k]>A.average[k]),
  passed:B.average.total<A.average.total&&better>changes.length/2}
}
function finish(name){
 const dir='qa/rasante/'+name+'/',id=name.toUpperCase(),out='informes/rasante/'
 const load=key=>json(dir+key+'.json')
 const visual=load('visual'),installed=load('installed'),motion=load('motion')
 const version={base:hash(dir+'base.html'),build:hash(offline),web:hash(web)}
 assert.equal(visual.temporal,hash(dir+'temporal.json'))
 assert.equal(visual.optics,hash(dir+'optics.json'))
 assert.equal(installed.fit,hash(dir+'fit.json'))
 assert.equal(motion.hash,hash(out+'Prueba-'+id+'.html'))
 const fit=load('fit')
 const daylight=fit.subject==='daylight',firn=daylight||fit.subject==='firn'
 if(firn){
  assert.equal(fit.reference,hash(daylight?'tools/rasante-film.json':'tools/rasante-ice-photo.json'))
  const film=load('film')
  assert.deepEqual(film.builds,[version.base,version.build])
  assert.equal(film.profile,hash('tools/rasante-film.json'))
  const control=load('controls')
  assert.equal(control.build,version.build)
  assert(control.evidence.length===2&&control.evidence.every(v=>v.travel>.07&&v.rotation>.07&&v.fixed))
  assert(control.stats.ended&&control.stats.sail.x>5)
  const floor=load('floor')
  for(const side of ['A','B'])assert.equal(floor[side].image,hash(dir+side+'-1050-chase.jpg'))
  assert(floor.B.areas.length===2&&floor.B.areas.every(q=>q.median<.6&&q.strong<14))
 }
 if(fit.subject==='rock'||firn){
  if(fit.subject==='rock')assert.equal(fit.reference,hash('tools/rasante-photometry.json'))
  const audit=load('rock-audit')
  assert.deepEqual(audit.builds,[version.base,version.build])
  assert.equal(audit.reference,hash('tools/rasante-photometry.json'))
  for(const tag of ['A','B'])assert.equal(audit.shots[tag].streak.hash,hash(dir+tag+'-1652-chase.jpg'))
  assert(audit.passed&&audit.shots.B.streak.areas.length===2&&audit.shots.B.streak.areas.every(r=>r.fraction<=.15))
 }
 const decision=gate({fit,installed,perf:load('performance'),visual,
  version,room:load('room'),motion,config:json(configFile(fit.subject))})
 const clip=load('clip')
 assert.equal(clip.build,version.build)
 assert.equal(clip.hash,hash(dir+'Rasante.mp4'))
 const result={id,subject:fit.subject||'ice',...decision,clip:clip.hash,comparison:hash(out+'Comparar-'+id+'.html')}
 if(fit.subject==='rock'||firn)result.audit=hash(dir+'rock-audit.json')
 if(daylight){
  const spire=load('spire-view'),audit=load('calving')
  assert.deepEqual(spire.map(r=>r.mode),['pov','chase'])
  for(const r of spire){
   assert.deepEqual(r.images,['A','B'].map(tag=>hash(dir+tag+'-1652-'+r.mode+'.jpg')))
   assert(r.visible>600&&r.same/r.visible>=.96)
  }
  const temporal=load('temporal')
  for(const s of [1390,1830])for(const camera of ['chase','pov'])
   assert(temporal.some(r=>r.s===s&&r.camera===camera&&r.frames===120))
  const rows=load('performance').rows.filter(r=>r.tag[0]==='B'&&r.tracking)
  assert(rows.every(r=>Number.isFinite(r.maxAge)&&r.maxAge<=650&&r.lostFrames===0))
  assert.equal(audit.profile,hash('tools/rasante-calving.json'))
  assert.notEqual(audit.profile,fit.reference)
  assert.deepEqual(audit.builds,[version.base,version.build])
  const stations=new Set(fit.A.map(r=>r.s))
  assert(audit.probes.every(([s])=>!stations.has(s)))
  const evidence=compareFootage(audit)
  assert(evidence.passed,'La segunda filmación no confirma la mejora global y en la mayoría de las vistas')
  result.external={...evidence,file:hash(dir+'calving.json')}
  result.spire=hash(dir+'spire-view.json')
  console.log('Revisar con la segunda filmación',evidence.regressions,evidence.worse)
 }
 if(firn){
  result.look=hash(out+'Mirada-'+id+'.html')
  result.floor=hash(dir+'floor.json')
  result.film=hash(dir+'film.json')
  result.controls=hash(dir+'controls.json')
 }
 save(dir+'decision.json',result)
 console.log(result.state,dir+'decision.json')
 return result
}
export function prepare(stage,dir){
 for(const f of ['src/rasante','tools/rasante-pose','docs/vision/tasks.js',
  'docs/vision/wasm/vision_wasm_internal.js','docs/vision/wasm/vision_wasm_internal.wasm','docs/models/pose.task',
  'docs/archivo-latin-standard-normal.woff2','docs/barlow-condensed-latin-800-italic.woff2',
  'informes/rasante/teclas.json','informes/rasante/vuelo-rsi5.json','propuestas/rasante/capturas',
  'package.json','tools/rasante-photometry.json','tools/rasante-ice-photo.json','tools/rasante-film.json','tools/rasante-calving.json',dir+'base.html',dir+'states.json'])copy(f,path.join(stage,f))
 for(const f of fs.readdirSync('tools').filter(f=>/rasante.*\.(mjs|html)$/.test(f)))copy('tools/'+f,path.join(stage,'tools',f))
 for(const f of fs.readdirSync(dir).filter(f=>/^A-.*\.jpg$/.test(f)))copy(dir+f,path.join(stage,dir,f))
}
function main(){
 const [name,mode,ballot]=process.argv.slice(2)
 assert(/^[a-z0-9_-]{1,48}$/i.test(name||''),'Indicá el nombre del ciclo')
 const dir='qa/rasante/'+name+'/',stage=path.resolve(dir,'candidate'),id=name.toUpperCase()
 assert(fs.existsSync(dir+'base.html'),'Primero ejecutá rasante-rsi.mjs --baseline')
 if(mode==='--finish')return finish(name)
 if(mode==='--panel'){
  const reports=process.argv.slice(4).map(json)
  if(fs.existsSync(path.join(stage,dir,'decision.json')))process.chdir(stage)
  const evidence=panel(finish(name),json(dir+'motion.json'),reports)
  const room=fs.readFileSync('informes/rasante/Prueba-'+id+'.html','utf8')
  fs.writeFileSync(dir+'panel.html',reviewPage(room,evidence))
  save(dir+'panel.json',evidence)
  console.log('Rondas completas',evidence.rounds)
  console.table(evidence.scenes.map(({marks,...r})=>({...r,marks:marks.length})))
  return
 }
 if(mode==='--diagnose'){
  const reports=process.argv.slice(4).map(json)
  if(fs.existsSync(path.join(stage,dir,'decision.json')))process.chdir(stage)
  const findings=diagnose(finish(name),reports,json(dir+'motion.json'))
  save(dir+'observations.json',findings)
  console.table(findings.scenes)
  return
 }
 if(mode==='--review'||mode==='--adopt'){
  const staged=fs.existsSync(path.join(stage,dir,'decision.json'))
  const root=process.cwd(),report=json(ballot)
  let result,fit
  try{
   if(staged)process.chdir(stage)
   result=judge(finish(name),report)
   fit=json(dir+'fit.json')
   save(dir+'review.json',result)
  }finally{process.chdir(root)}
  console.log(result.state)
  if(mode==='--review')return
  assert(staged&&result.balance>0,'Solo se puede adoptar una candidata aislada con preferencia favorable')
  const cfg=configFile(fit.subject)
  assert(hash(dir+'base.html')===result.version.base&&hash(cfg)===fit.original,'La rama de trabajo cambió')
  // Verify that the staged sources still correspond to this working copy.
  // Only copy the tested settings and their exact, verified builds.
  for(const f of fs.readdirSync('src/rasante')){
   const source='src/rasante/'+f
   assert(source===cfg||hash(source)===hash(path.join(stage,source)),'Cambió '+source)
  }
  for(const f of [offline,web]){
   assert(hash(f)===json(path.join(stage,'entry.json'))[f],'Se editó '+f+' durante la prueba')
  }
  for(const f of [cfg,offline,web])copy(path.join(stage,f),f)
  console.log('Óptica aplicada en local. Usá un nombre nuevo para la próxima referencia.')
  return
 }
 const daylight=mode==='--daylight',firn=daylight||mode==='--firn'
 assert(!mode||mode==='--rock'||firn,'Modo inválido')
 assert(!fs.existsSync(stage),'La candidata existe. Usá un nombre de ciclo nuevo.')
 const modules=path.resolve(process.env.GAMES_DEPS||'node_modules')
 const call=(tool,args=[],env={})=>execFileSync(process.execPath,['tools/'+tool+'.mjs',...args],
  {cwd:stage,windowsHide:true,stdio:'inherit',env:{...process.env,GAMES_DEPS:modules,RASANTE_SUBJECT:daylight?'daylight':mode==='--rock'?'rock':mode==='--firn'?'firn':'ice',...env}})
 prepare(stage,dir)
 save(path.join(stage,'entry.json'),{[offline]:hash(offline),[web]:hash(web)})
 let step='búsqueda'
 try{
  call('rasante')
  call('rasante-fit',[name])
  call('rasante-fit',[name,'--accept'])
  call('rasante')
  call('rasante-fit',[name,'--check'])
  step='rendimiento'
  call('rasante-rsi',['--performance',name])
  step='vuelo y cámara'
  call('rasante-rsi',['--visual',name])
  if(mode==='--rock'||firn){
   step='paredes del arco'
   call('test-rasante-rock',[name])
  }
  if(firn){
   step='suelo del glaciar'
   call('test-rasante-firn',[name])
   step='contraste con filmación'
   call('rasante-film',[name])
   if(daylight){
    step='visibilidad de la aguja'
    call('test-rasante-daylight',[name])
    step='filmación de validación'
    call('rasante-film',[name,'--audit'])
    const check=compareFootage(json(path.join(stage,dir,'calving.json')))
    assert(check.passed,'La segunda filmación no confirma la mejora')
   }
  }
  step='apertura y mirada'
  call('test-rasante-control',[],{RASANTE_FRAMES:dir})
  step='video'
  call('rasante-clip',['--tour','--sound'],{RASANTE_CLIP_DIR:dir})
  call('rasante-motion',[name])
  call('rasante-mirada',[name])
  call('test-rasante-motion',[name],{RASANTE_TEST_CLIP:dir+'Rasante.mp4'})
  call('rasante-cycle',[name,'--finish'])
  console.log('Candidata aislada en',stage,'· evaluá informes/rasante/Prueba-'+id+'.html')
 }catch(e){
  save(path.join(stage,'rejection.json'),{id,step,state:'conservar la referencia',reason:e.message.slice(0,450)})
  throw e
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url))main()
