// node tools/desnivel-rsi.mjs ronda-1 [--aplicar]
// Ajuste de postura y exposición. El informe nunca certifica fotorrealismo.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash,randomInt} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {applyProfiles} from './desnivel-perfiles.mjs'
import {observations} from './desnivel-observaciones.mjs'
import {scenes,reserved,score,decision,search,settings,checkPerformance,unseen,focus} from './desnivel-obturador.mjs'

const [name,...args]=process.argv.slice(2)
assert.match(name||'',/^[\w-]+$/,'Indicá un nombre nuevo de ronda')
const opinions=args.find(k=>k.startsWith('--observaciones='))?.slice('--observaciones='.length)
const seedArg=args.find(k=>k.startsWith('--semilla='))
const baseline=args.find(k=>k.startsWith('--base='))
if(baseline)assert.match(baseline,/^--base=[\w-]+\/[\w-]+$/)
if(seedArg)assert.match(seedArg,/^--semilla=\d{1,10}$/)
assert.ok(args.every(k=>k==='--aplicar'||k===seedArg||k===baseline||opinions&&k==='--observaciones='+opinions),'Opción desconocida')
const folder='qa/desnivel/rsi/'+name
assert.ok(!fs.existsSync(folder),'Hay otra ronda con ese nombre')
fs.mkdirSync(folder,{recursive:true})
const config='src/desnivel/obturador.json',original=fs.readFileSync(config,'utf8')
const body='src/desnivel/postura.json',previousPose=fs.readFileSync(body,'utf8')
const base=JSON.parse(original)
for(const [key,[lo,hi]] of Object.entries(settings))assert.ok(base[key]>=lo&&base[key]<=hi,key)
const signature=()=>{
  const sha=createHash('sha256')
  for(const path of fs.readdirSync('src/desnivel').sort()){
    if(!['obturador.json','postura.json'].includes(path))sha.update(path).update(fs.readFileSync('src/desnivel/'+path))
  }
  return sha.digest('hex')
}
const record={scene:signature(),base,tests:[],rounds:[],applied:false,realFootage:'sin evaluar'}
const control=baseline?'qa/desnivel/rsi/'+baseline.slice(7)+'/Desnivel-Offline.html':folder+'/anterior.html'
if(baseline)record.control={file:control,sha256:createHash('sha256').update(fs.readFileSync(control)).digest('hex')}
if(opinions){
  record.feedback=observations(opinions,'docs/Desnivel.html')
  if(record.feedback.film.trials)record.realFootage='respuestas con videos aportados, procedencia sin verificar'
  console.log('Observaciones de la versión actual',record.feedback)
}
const save=()=>fs.writeFileSync(folder+'/resultado.json',JSON.stringify(record,null,2)+'\n')
function task(tool,...options){
  const env={...process.env,DESNIVEL_QA:folder+'/',DESNIVEL_BASE:control}
  if(tool==='desnivel-capturas'){
    env.DESNIVEL_HTML='qa/desnivel/rsi/'+options[0]+'/Desnivel.html'
    delete env.BRIDGE
  }
  const p=spawnSync(process.execPath,['tools/'+tool+'.mjs',...options],{env,encoding:'utf8',timeout:tool==='desnivel-rendimiento'?600000:240000})
  fs.appendFileSync(folder+'/'+tool+'.log',p.stdout+'\n'+p.stderr)
  if(p.error)throw p.error
  assert.equal(p.status,0,tool+' falló, consultar el registro de la ronda')
  record.tests.push(tool)
}
for(const test of ['perfiles','relieve','obturador','contacto','encuadre','gestos','rsi','salto','praga','camara','audio'])task('test-desnivel-'+test)
task('desnivel-postura')
const pose=record.posture=JSON.parse(fs.readFileSync(folder+'/postura.json','utf8'))
const poseText=pose.accept?JSON.stringify(pose.profile,null,2)+'\n':previousPose
task('test-desnivel','--physics')
save()
// Probar la nueva postura sin alterar el proyecto ni el juego activo.
const bundle=(await build({entryPoints:['tools/desnivel-laboratorio.js'],write:false,bundle:true,
  plugins:[{name:'pose',setup(api){
    api.onLoad({filter:/[\\/]desnivel[\\/]postura\.json$/},()=>({loader:'json',contents:poseText}))
  }}],target:'es2022',loader:{'.bin':'binary','.webp':'dataurl','.hdr':'dataurl'}})).outputFiles[0].text
const font=fs.readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2').toString('base64')
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const errors=[]
  async function sensor(width,height,field){
    const p=await browser.newPage({viewport:{width,height}})
    await p.context().setOffline(true)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
    await p.setContent('<style>@font-face{font-family:Race;src:url(data:font/woff2;base64,'+font+');font-weight:900;font-style:italic}body{margin:0}</style><canvas width='+width+' height='+height+'></canvas>')
    await p.evaluate(async()=>{await document.fonts.load('italic 900 20px Race')})
    await p.addScriptTag({content:bundle})
    record[field]=await p.evaluate(()=>lab.init())
    record[field].browser=browser.version()
    assert.deepEqual(errors,[])
    return p
  }
  let p=await sensor(768,432,'setup')
  console.log(record.setup)
  const evaluate=async(config,group,label)=>{
    const rows=[]
    for(const scene of group){
      const {image,...row}=await p.evaluate(args=>lab.run(args),{config,scene,preview:!!label})
      if(image)fs.writeFileSync(folder+'/'+scene[1]+'-'+scene[2]+'-'+label+'.jpg',Buffer.from(image,'base64'))
      rows.push(row)
      assert.deepEqual(errors,[])
    }
    score(rows)
    return rows
  }
  let best=base
  const group=[...scenes,...focus(record.feedback)]
  let rows=record.training=await evaluate(base,group,'inicio')
  console.log('Ajuste inicial',score(rows))
  const loop=search(base),tested=new Set([JSON.stringify(base)])
  let round=loop.next()
  while(!round.done){
    const {candidate,key}=round.value
    const id=JSON.stringify(candidate)
    if(tested.has(id)){round=loop.next(false);continue}
    tested.add(id)
    const next=await evaluate(candidate,group)
    const vote=decision(rows,next)
    record.rounds.push({from:best,key,candidate,rows:next,...vote})
    if(vote.accept){best=candidate;rows=next}
    console.log(key,candidate[key],vote.b.toFixed(3),vote.accept?'aceptado':vote.reasons.join(', '))
    save()
    round=loop.next(vote.accept)
  }
  record.proposal=best
  const verify=await evaluate(best,group,'final')
  assert.ok(Math.abs(score(verify)-score(rows))<.01,'El perfil no se reproduce')
  await p.evaluate(()=>lab.reset())
  // No consultar la reserva hasta haber congelado el perfil.
  const a=await evaluate(base,reserved,'inicio')
  const b=await evaluate(best,reserved,'final')
  const verdict=decision(a,b)
  record.validation={before:a,after:b,...verdict}
  record.stability=await p.evaluate(best=>lab.stability(best),best)
  assert.deepEqual(errors,[])
  assert.ok(record.stability.seek<.01&&record.stability.idle<.01,'Quedó historial entre tomas')
  await p.close()
  record.seed=seedArg?Number(seedArg.slice(10)):randomInt(2**32)
  const fresh=unseen(record.seed,group)
  save()
  p=await sensor(960,540,'secondSetup')
  assert.equal(record.setup.gpu,record.secondSetup.gpu)
  const left=await evaluate(base,fresh,'inicio')
  const right=await evaluate(best,fresh,'final')
  record.challenge={before:left,after:right,...decision(left,right)}
  console.log('Segunda resolución',record.seed,decision(left,right))
  record.optics=verdict.accept&&record.challenge.accept&&decision(record.training,rows).accept
  record.accept=record.optics||pose.accept
  console.log('Validación',verdict,record.stability,best)
  save()
  if(record.accept&&args.includes('--aplicar')){
    await p.close()
    task('desnivel')
    fs.copyFileSync('Desnivel-Offline.html',folder+'/anterior.html')
    fs.copyFileSync('docs/Desnivel.html',folder+'/anterior-web.html')
    assert.equal(signature(),record.scene,'La escena cambió durante el ajuste')
    assert.equal(fs.readFileSync(config,'utf8'),original,'El perfil ya cambió')
    const candidate=record.optics?JSON.stringify(best,null,2)+'\n':original
    try{
      applyProfiles([{path:config,original,next:candidate},{path:body,original:previousPose,next:poseText}],validate,()=>task('desnivel'))
      record.applied=true
    }catch(e){
      record.failure=e.message
      throw e
    }
    function validate(){
      task('test-desnivel-encuadre')
      task('desnivel')
      task('test-desnivel-practica')
      task('test-desnivel-tactil')
      task('test-desnivel')
      if(baseline)assert.equal(createHash('sha256').update(fs.readFileSync(control)).digest('hex'),record.control.sha256)
      task('desnivel-rendimiento')
      record.performance=checkPerformance(JSON.parse(fs.readFileSync(folder+'/rendimiento.json','utf8')))
      task('desnivel-tiempo-real')
      const live=JSON.parse(fs.readFileSync(folder+'/realtime.json','utf8'))
      assert.ok(live.done&&live.progress===1280&&!live.falls,'La vuelta en tiempo real falló')
      record.live={frames:live.frames,p95:live.p95,time:live.time}
      for(const [id,html] of [['a',folder+'/anterior-web.html'],['b','docs/Desnivel.html']]){
        const dest=folder+'/'+id
        fs.mkdirSync(dest)
        fs.copyFileSync(html,dest+'/Desnivel.html')
        task('desnivel-capturas',name+'/'+id,'144p','310t','750p','750t','1260p')
      }
      task('desnivel-secuencias',name,'a','b')
      record.review=folder+'/b/secuencias/index.html'
      assert.equal(signature(),record.scene)
    }
  }
}finally{
  save()
  await browser.close()
}
