// node tools/desnivel-fidelidad.mjs base
// node tools/desnivel-fidelidad.mjs 01 [--contra base] [--completo]
// node tools/desnivel-fidelidad.mjs 01 --revisar
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {measure,reference,shots,titles} from './desnivel-percepcion.mjs'

const points='0p 61t 144p 180t 310t 399p 495p 607p 607t 696p 707t 720t 735p 735t 744p 744t 748p 748t 750p 750t 751p 751t 753t 755t 762p 768p 768t 772p 772t 774t 787p 787t 912t 950p 1098t 1234t 1260p'.split(' ')
const [name='base',...options]=process.argv.slice(2)
const trial=process.env.DESNIVEL_CICLO||'fidelidad'
const parent=options.includes('--contra')?options[options.indexOf('--contra')+1]:'base'
for(const id of [name,parent,trial])assert.match(id||'',/^[a-zA-Z0-9_-]+$/)
const root='qa/desnivel/rsi/'+trial+'/',out=root+name+'/',before=root+parent+'/'
const review=options.includes('--revisar')
const complete=options.includes('--completo')
assert.ok(name==='base'||parent!==name,'Elegí dos versiones distintas')
const env={...process.env,DESNIVEL_QA:out,DESNIVEL_BASE:before+'Desnivel-Offline.html'}
const run=(tool,...args)=>{
  console.log(tool,...args)
  const r=spawnSync(process.execPath,['tools/'+tool+'.mjs',...args],{env,stdio:'inherit'})
  if(r.error)throw r.error
  assert.equal(r.status,0,tool)
}
const json=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const save=(file,data)=>fs.writeFileSync(out+file,JSON.stringify(data,null,2))
if(name!=='base')assert.ok(fs.existsSync(before+'trace.json'),'Falta la línea de base. Capturala antes de editar.')
for(const [,n] of shots)reference(n)
if(!review){
  assert.ok(!fs.existsSync(out+'trace.json'),'Esa toma ya está guardada. Usá --revisar o elegí otro identificador.')
  fs.mkdirSync(out,{recursive:true})
  run('desnivel')
  for(const file of ['docs/Desnivel.html','Desnivel-Offline.html'])fs.copyFileSync(file,out+file.split('/').at(-1))
  fs.cpSync('src/desnivel',out+'src',{recursive:true})
  for(const task of ['desnivel','desnivel-rsi','desnivel-gestos','desnivel-salto','desnivel-camara','desnivel-praga','desnivel-audio']){
    run('test-'+task,...(task==='desnivel'?['--physics']:[]))
  }
  env.DESNIVEL_HTML=out+'Desnivel.html'
  run('desnivel-capturas',trial+'/'+name,...points)
  run('desnivel-repeticion',trial+'/'+name)
  if(complete&&name!=='base'){
    run('desnivel-rendimiento')
    run('desnivel-tiempo-real')
    run('test-desnivel-practica')
    run('test-desnivel-tactil')
    run('test-desnivel')
    run('test-menu')
    run('desnivel-clip')
  }
}
const trace=json(out+'trace.json')
assert.deepEqual(Object.keys(trace.shots),points)
assert.ok(Object.values(trace.shots).every(r=>r.falls===0))
if(name!=='base'){
  const baseline=json(before+'trace.json')
  for(const key of ['initial','seed','dt','keys','steps','shots'])assert.deepEqual(trace[key],baseline[key],'Cambió la simulación en '+key)
}
const rows=await measure(out)
assert.equal(rows.length,shots.length)
if(name==='base')process.exit(0)
const previous=await measure(before)
assert.equal(previous.length,rows.length)
const average=(data,key)=>+(data.reduce((s,r)=>s+r[key],0)/data.length).toFixed(2)
const summarize=data=>({tone:average(data,'tone'),spatial:average(data,'spatial'),upper:average(data,'upper')})
// Keep separate diagnostics. Do not trade a broken camera for better colours.
const compare=indexes=>{
  const a=summarize(indexes.map(i=>previous[i])),b=summarize(indexes.map(i=>rows[i]))
  return {a,b,improved:b.tone<a.tone&&b.spatial<a.spatial}
}
const metrics={steps:trace.steps.length,states:points.length,all:compare(rows.map((_,i)=>i)),pov:compare([7]),chase:compare([8]),
  landscape:compare([0,1,2,3,5,6,7,8,9,11]),
  other:compare(rows.map((_,i)=>i).filter(i=>![7,8,13].includes(i))),
  regressions:rows.filter((r,i)=>r.tone>previous[i].tone&&r.spatial>previous[i].spatial).map(r=>r.shot)}
if(fs.existsSync(out+'rendimiento.json')){
  const samples=json(out+'rendimiento.json')
  for(const webcam of [false,true])for(const version of ['A','B'])for(const pass of [1,2,3]){
    const row=samples.findLast(m=>m.web===webcam&&m.version===version&&m.pass===pass)
    assert.ok(row?.frames.n&&row.s>=791&&!row.falls,'Pasada incompleta '+[webcam,version,pass])
  }
  metrics.worstP95=Math.max(...samples.filter(r=>r.version==='B').map(m=>m.frames.p95))
}
if(fs.existsSync(out+'realtime.json')){
  const r=json(out+'realtime.json')
  assert.ok(r.done&&r.progress===1280&&!r.falls,'Revisar carrera en tiempo real')
  metrics.realTime=r.time
}
save('balance.json',metrics)
console.log(metrics)
const image=file=>'data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')
const datasets=shots.map(([key,n],i)=>({name:titles[i],key,n,ref:image(reference(n)),a:image(before+key+'.jpg'),b:image(out+key+'.jpg'),
  delta:[previous[i].tone,rows[i].tone,previous[i].spatial,rows[i].spatial]}))
const template=fs.readFileSync('tools/desnivel-comparacion.html','utf8')
fs.writeFileSync(out+'Comparar.html',template.replace('/*SHOTS*/ []',()=>JSON.stringify(datasets)))
console.log(out+'Comparar.html')
if(complete)run('desnivel-revision',out,before)
