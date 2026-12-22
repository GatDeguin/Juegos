// node tools/liza-loop.mjs vuelta01 [commit | --local] [--base=otraVuelta] [--aplicar]
// Prueba en copias aisladas. Ajusta contacto, materiales del rostro y óptica. Sólo se instala el conjunto validado con --aplicar.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {buildLiza} from './liza.mjs'
import {informe} from './liza-informe.mjs'
import {validarEntrega} from './liza-validar.mjs'

const args=process.argv.slice(2),[label,ref='325f6c9']=args.filter(k=>!k.startsWith('--'))
const local=args.includes('--local')||args.filter(k=>!k.startsWith('--')).length===1
assert.ok(!local||args.filter(k=>!k.startsWith('--')).length===1,'Elegí un commit o --local')
const keep=args.find(v=>v.startsWith('--conservar='))?.slice(12)
if(keep)assert.ok(local&&/^[\w-]+$/.test(keep))
const storedRoot=(process.env.LIZA_QA||'qa/liza-rsi')+'/'
const parent=keep?JSON.parse(fs.readFileSync(storedRoot+keep+'-ciclo/ciclo.json','utf8')):null
const installed=local?fs.readFileSync('docs/Liza.html'):null
const baseline=keep?fs.readFileSync(storedRoot+keep+'-ciclo/previa.html'):local?installed:execFileSync('git',['show',ref+':docs/Liza.html'],{maxBuffer:64<<20})
const base=args.find(k=>k.startsWith('--base='))?.slice(7)||label+'-base'
assert.ok(label&&[label,base].every(x=>/^[\w-]+$/.test(x))&&label!==base,'Elegí un nombre nuevo sin espacios')
const qa=(process.env.LIZA_QA||'qa/liza-rsi')+'/',dir=qa+label+'-ciclo/'
fs.mkdirSync(qa,{recursive:true});fs.mkdirSync(dir)
const src='src/liza/src/pose.js',original=fs.readFileSync(src,'utf8')
const pattern=/const ajusteContacto = \{ velocidad: ([\d.]+) \}/
const start=Number(original.match(pattern)[1])
const change=(s,x)=>s.replace(pattern,'const ajusteContacto = { velocidad: '+x+' }')
const modules=process.env.GAMES_DEPS||'node_modules',esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'liza-opt-')),preview=path.join(scratch,'Liza.html')
const priorFile=path.join(scratch,'previa.html')
fs.writeFileSync(priorFile,baseline)
const faceFile='src/liza/src/retrato.js',faceOriginal=fs.readFileSync(faceFile,'utf8')
const facePattern=/const realceRostro = (\{[^\n]+\})/
const withFace=(s,p)=>s.replace(facePattern,'const realceRostro = '+JSON.stringify(p))
const faceStart=JSON.parse(faceOriginal.match(facePattern)[1])
const opticsFile='src/liza/src/r-render.js',opticsOriginal=fs.readFileSync(opticsFile,'utf8')
const opticPattern=/const opticaLiza = (\{[^\n]+\})/
const withOptics=(s,p)=>s.replace(opticPattern,'const opticaLiza = '+JSON.stringify(p))
const initialOptics=JSON.parse(opticsOriginal.match(opticPattern)[1])
buildLiza({esbuild,modules,preview})
const template=fs.readFileSync(preview,'utf8')
assert.ok(template.includes(original))
const sha=x=>createHash('sha256').update(x).digest('hex')
const trace={ref:local?'local':ref,baseHash:sha(baseline),start,base,label,steps:[],checks:{},applied:false}
const save=()=>fs.writeFileSync(dir+'ciclo.json',JSON.stringify(trace,null,2)+'\n')
function test(tag,serie,reference=false){
  const file=qa+tag+'/medidas.json'
  const env={...process.env,PREVIA:reference&&local?priorFile:preview,SERIE:serie,SOLO_FISICA:serie==='normal'?'':'1',VELOCIDAD:'',SOLO_FOTOS:''}
  if(!(reference&&args.includes('--base='+base)&&fs.existsSync(file)))
    execFileSync(process.execPath,['tools/liza-rsi.mjs',tag,...(reference&&!local?[ref]:[])],{env,stdio:'inherit'})
  const r=JSON.parse(fs.readFileSync(file,'utf8'))
  assert.equal(r.serie,serie);assert.deepEqual(r.errors,[])
  if(serie==='optica'){
    assert.deepEqual(r.optica.current,initialOptics)
    assert.ok(r.optica.rows.length&&[r.optica.before,r.optica.after].every(x=>Number.isFinite(x.coste)&&x.coste>0))
  }else if(serie==='referencia'||serie==='retrato'){
    assert.ok(r.retrato.before.rows.length===3&&Number.isFinite(r.retrato.before.mean))
    if(serie==='retrato')assert.deepEqual(r.retrato.initial,faceStart)
  }else assert.ok(r.total.frames>0)
  assert.equal(r.sha256,sha(reference?baseline:fs.readFileSync(preview)))
  return r
}
const compare=(a,b)=>a.deep-b.deep||a.rms-b.rms||a.maxDepth-b.maxDepth||a.speed-b.speed
let best,initial,luz,run,face,opt
try {
  if(keep){
    // Tras una corrección geométrica se pueden congelar los parámetros anteriores.
    // Las tomas, los duelos y la validación de la compilación se repiten siempre.
    assert.ok(parent.applied&&parent.accepted&&parent.label===keep)
    assert.equal(sha(installed),parent.hash)
    assert.equal(sha(baseline),parent.baseHash)
    assert.equal(base,parent.base)
    assert.equal(start,parent.winner)
    assert.deepEqual(initialOptics,parent.optica.winner)
    assert.deepEqual(faceStart,parent.rostro.winner)
    trace.revision=keep
    trace.winner=start;best={speed:start}
    opt=trace.optica=parent.optica
    face=trace.rostro=parent.rostro
    luz=run=JSON.parse(fs.readFileSync(qa+keep+'/medidas.json','utf8'))
    assert.equal(run.sha256,parent.hash)
  }else{
  // Dos pasos de búsqueda local. La segunda terna depende sólo de la primera.
  for(const step of [1.6,.6]){
    const center=best?.speed??start
    for(const value of [center,center-step,center+step]){
      const speed=Number(value.toFixed(2))
      if(speed<2||speed>8||trace.steps.some(s=>s.speed===speed))continue
      fs.writeFileSync(preview,change(template,speed))
      const t=test(label+'-ajuste'+trace.steps.length,'ajuste').total
      initial??=t
      const eligible=t.hits>=initial.hits*.65&&t.near>=initial.near*.6&&t.drift<.001&&t.repeat<.001&&t.timing<.0001
      const row={speed,step,eligible,...t}
      if(eligible&&(!best||compare(row,best)<0))best=row
      trace.steps.push(row);trace.winner=best?.speed;save()
    }
    assert.ok(best,'Ninguna variante mantiene los contactos y las posiciones')
  }
  const chosen=change(template,best.speed)
  fs.writeFileSync(preview,chosen)
  luz=test(label+'-retrato','retrato')
  face=trace.rostro=luz.retrato
  const selfie=withFace(chosen,face.winner)
  fs.writeFileSync(preview,selfie)
  save()
  run=test(label+'-optica','optica')
  opt=trace.optica=run.optica
  save()
  fs.writeFileSync(preview,withOptics(selfie,opt.winner))
  }
  // La aceptación final usa un navegador limpio por versión y las mismas seis tomas.
  const refFace=test(base+'-referencia','referencia',true)
  const actualFace=test(label+'-referencia','referencia')
  const x=refFace.retrato,y=actualFace.retrato
  assert.deepEqual(x.train,y.train);assert.deepEqual(x.hold,y.hold)
  trace.rostroBase=x
  trace.rostroFinal=y
  trace.checks.retrato={
    mismaGPU:luz.gpu===refFace.gpu&&luz.gpu===actualFace.gpu,
    ajuste:y.before.mean<=x.before.mean*1.01,
    control:y.reserve.mean<=x.reserve.mean*1.01,
    porPlano:y.reserve.per.every((v,i)=>v<=x.reserve.per[i]*1.06)
  }
  save()
  const a=test(base,'normal',true),h=test(base+'-reserva','reserva',true)
  const b=test(label,'normal'),j=test(label+'-reserva','reserva')
  trace.hash=b.sha256
  for(const [name,old,newer] of [['normal',a,b],['reserva',h,j]]){
    const x=old.total,y=newer.total
    assert.deepEqual(newer.duels.map(d=>[d.seed,d.rival,d.hz]),old.duels.map(d=>[d.seed,d.rival,d.hz]))
    trace.checks[name]={
      choques:y.deep/y.frames<=Math.max(.001,x.deep/x.frames*.2)&&y.maxDepth<=Math.max(.03,x.maxDepth),
      postura:Math.max(y.repeat,y.drift,y.elbow,y.eye)<.001,
      actividad:y.frames>=x.frames*.7&&y.hits>=x.hits*.6&&y.taken>=x.taken*.3&&y.near>0,
      reloj:y.timing<.0001
    }
  }
  trace.checks.optica={mismaGPU:run.gpu===b.gpu,
    seleccion:opt.accepted?opt.after.valido&&opt.after.coste<opt.before.coste:
      JSON.stringify(opt.winner)===JSON.stringify(initialOptics),
    verificada:opt.before.medidas.length===3&&opt.after.medidas.length===3}
  trace.checks.imagen={completa:b.captures.length===9&&a.captures.length===9,
    gpu:a.gpu===b.gpu&&a.render.width===b.render.width&&a.render.height===b.render.height,
    llamadas:b.captures.every(c=>c.calls<=a.captures.find(p=>p.name===c.name).calls*1.1)}
  trace.accepted=Object.values(trace.checks).every(g=>Object.values(g).every(Boolean))
  trace.renderNotice=b.render.median>a.render.median*1.2?'Revisar coste en otra ejecución sin carga concurrente':''
  save()
  if(trace.accepted&&args.includes('--aplicar')){
    if(local)assert.equal(sha(fs.readFileSync('docs/Liza.html')),sha(installed),'Cambió la versión local')
    assert.equal(fs.readFileSync(src,'utf8'),original)
    assert.equal(fs.readFileSync(faceFile,'utf8'),faceOriginal)
    assert.equal(fs.readFileSync(opticsFile,'utf8'),opticsOriginal)
    const verify=path.join(scratch,'actual.html')
    buildLiza({esbuild,modules,preview:verify})
    assert.equal(sha(fs.readFileSync(verify)),sha(template),'Las fuentes cambiaron durante la prueba')
    const files=['docs/Liza.html','Liza-Offline.html']
    const backup=files.map(f=>fs.existsSync(f)?fs.readFileSync(f):null)
    const dest=files.map(f=>path.join(scratch,path.basename(f)))
    try{
      if(start!==best.speed)fs.writeFileSync(src,change(original,best.speed))
      if(face.accepted)fs.writeFileSync(faceFile,withFace(faceOriginal,face.winner))
      if(opt.accepted)fs.writeFileSync(opticsFile,withOptics(opticsOriginal,opt.winner))
      buildLiza({esbuild,modules,pack:{},preview:dest[0],offlineFile:dest[1]})
      const contents=dest.map(f=>fs.readFileSync(f))
      assert.equal(sha(contents[0]),trace.hash)
      assert.ok(contents[1].length>contents[0].length)
      const {bavail,bsize}=fs.statfsSync('.')
      assert.ok(bavail*bsize>2e6+contents.reduce((s,c,i)=>s+Math.max(0,c.length-(backup[i]?.length||0)),0),'Espacio insuficiente')
      for(let i=0;i<files.length;i++){
        fs.writeFileSync(files[i],contents[i])
        assert.equal(sha(fs.readFileSync(files[i])),sha(contents[i]))
      }
    }catch(error){
      for(let i=0;i<files.length;i++)if(backup[i]&&!backup[i].equals(fs.readFileSync(files[i])))fs.writeFileSync(files[i],backup[i])
      if(fs.readFileSync(src,'utf8')===change(original,best.speed))fs.writeFileSync(src,original)
      if(fs.readFileSync(faceFile,'utf8')===withFace(faceOriginal,face.winner))fs.writeFileSync(faceFile,faceOriginal)
      if(fs.readFileSync(opticsFile,'utf8')===withOptics(opticsOriginal,opt.winner))fs.writeFileSync(opticsFile,opticsOriginal)
      throw error
    }
    trace.applied=true;save()
  }
  informe(trace,a,b,h,j)
  if(trace.applied){
    // Conservar la web de partida para reanudar las pruebas sin repetir la búsqueda.
    const prev=dir+'previa.html'
    fs.writeFileSync(prev,baseline)
    validarEntrega(label,prev,args.find(v=>v.startsWith('--reusar='))?.slice(9))
  }
  console.log(trace.checks,'Ajuste',trace.winner,trace.accepted?'Pasa las pruebas automáticas':'Descartada')
  if(!trace.accepted)process.exitCode=1
}finally{
  save()
  for(const name of ['Liza.html','Liza-Offline.html','actual.html','previa.html'])if(fs.existsSync(path.join(scratch,name)))fs.unlinkSync(path.join(scratch,name))
  fs.rmdirSync(scratch)
}
