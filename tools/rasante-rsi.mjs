// Save an immutable control before editing, then compare on the same GPU.
// node tools/rasante-rsi.mjs --baseline ciclo7
// node tools/rasante-rsi.mjs --compare ciclo7
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const [action,name]=process.argv.slice(2)
assert(['--baseline','--compare','--performance','--visual','--resume-visual'].includes(action)&&/^[a-z0-9_-]{1,48}$/i.test(name||''),
 'Usá --baseline o --compare y un nombre corto de ciclo')
const out='qa/rasante/'+name+'/',base=out+'base.html',current='Rasante-Offline.html'
fs.mkdirSync(out,{recursive:true})
function node(tool,args=[],env={}){
 execFileSync(process.execPath,['tools/'+tool+'.mjs',...args],{
  env:{...process.env,...env},stdio:'inherit',windowsHide:true})
}
if(action==='--baseline'){
 assert(!fs.existsSync(base),'La referencia ya existe. Elegí un ciclo nuevo.')
 node('rasante')
 fs.copyFileSync(current,base,fs.constants.COPYFILE_EXCL)
 node('test-rasante-horizon',['--before'],{RASANTE_FRAMES:out})
 process.exit(0)
}
assert(fs.existsSync(base),'Falta la referencia. Creala antes de modificar el juego con --baseline.')
node('rasante')
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const version={base:hash(base),build:hash(current),web:hash('docs/Rasante.html')}
function verify(){
 assert.deepEqual(version,{base:hash(base),build:hash(current),web:hash('docs/Rasante.html')},'El juego cambió durante la prueba')
}
function quantile(values,p=.5){
 const xs=[...values].sort((a,b)=>a-b)
 assert(xs.length>0&&xs.every(Number.isFinite),'Medición incompleta')
 if(p===.5&&xs.length%2===0)return +((xs[xs.length/2]+xs[xs.length/2-1])/2).toFixed(2)
 return +xs[Math.ceil(xs.length*p)-1].toFixed(2)
}
if(action!=='--visual'&&action!=='--resume-visual'){
 const rows=[]
 let setup
 // Paired crossover balances first-run effects without changing the thresholds.
 for(const tag of ['A1','B1','B2','A2','B3','A3','A4','B4']){
  const dest=out+tag+'.json'
  console.log('Medición',tag)
  node('bench-rasante',['--ghost','--pair'],{RASANTE_BUILD:tag[0]==='A'?base:current,RASANTE_BENCH_OUT:dest})
  const run=JSON.parse(fs.readFileSync(dest))
  setup??=run.info
  assert.deepEqual(run.info,setup)
  for(const {tracking,measures} of run.rows){
   const ms=measures.map(m=>m.delta),lat=measures.map(m=>m.lat).filter(x=>x!=null)
   const seconds=ms.reduce((s,x)=>s+x,0)/1000
   // A good median can still hide a pause. Measure age at every draw,
   // including repeated frames where there was no new landmark packet.
   const ages=tracking?measures.map(m=>m.age).filter(Number.isFinite):[]
   if(tracking)assert.equal(ages.length,ms.length)
   const lostFrames=ages.filter(age=>age>650).length
   rows.push({tag,tracking,maxAge:tracking?+Math.max(...ages).toFixed(1):null,lostFrames,fps:+(ms.length/seconds).toFixed(1),frame95:quantile(ms,.95),
    hz:+(lat.length/seconds).toFixed(1),delay50:tracking?quantile(lat):null,delay95:tracking?quantile(lat,.95):null})
  }
 }
 const median=(tag,metric)=>quantile(rows.filter(r=>r.tracking&&r.tag.startsWith(tag)).map(r=>r[metric]))
 const flags=rows.filter(r=>r.tracking&&r.tag.startsWith('B')&&r.lostFrames>0)
  .map(({tag,lostFrames,maxAge})=>({metric:'seguimiento interrumpido',tag,lostFrames,maxAge}))
 for(const [metric,limit] of [['fps',.95],['hz',.90],['frame95',1.12],['delay50',1.20]]){
  const a=median('A',metric),b=median('B',metric)
  if(limit>1?b>a*limit:b<a*limit)flags.push({metric,a,b})
 }
 verify()
 fs.writeFileSync(out+'performance.json',JSON.stringify({version,setup,rows,flags},null,2))
 console.table(rows)
 if(flags.length){
  console.warn('Revisar antes de conservar el cambio',flags)
  process.exitCode=1
 }
}
if(action!=='--performance'){
 const receipt=out+'scenery.json'
 const sceneVersion=()=>({version,temporal:hash(out+'temporal.json'),optics:hash(out+'optics.json'),
  compare:hash('informes/rasante/Comparar-'+name.toUpperCase()+'.html'),
  captures:['A','B'].map(t=>[1050,1652].map(s=>hash(out+t+'-'+s+'-chase.jpg')))})
 if(action==='--resume-visual'){
  assert.deepEqual(JSON.parse(fs.readFileSync(receipt)),sceneVersion(),'Cambió la compilación o la evidencia visual')
 }else{
 for(const tool of ['glide','turn','ghost','rsi','cadence','light','framing','icebridge','cycle'])node('test-rasante-'+tool)
 node('test-rasante')
 node('test-rasante-gear',[],{RASANTE_FRAMES:out})
 node('test-rasante-optics',[],{RASANTE_FRAMES:out})
 node('test-rasante-temporal',[],{RASANTE_FRAMES:out})
 node('test-rasante-horizon',[],{RASANTE_FRAMES:out})
 node('test-rasante-horizon',['--canopy'],{RASANTE_FRAMES:out})
 node('rasante-compare',[name])
 node('test-rasante-salto',[out+'salto'])
 verify()
 fs.writeFileSync(receipt,JSON.stringify(sceneVersion(),null,2))
 }
 node('test-rasante-vision',['--web'])
 node('test-rasante-vision',['--bitmap'])
 node('test-rasante-vuelo')
 node('test-rasante-rematch',['--video'])
 verify()
 assert.deepEqual(JSON.parse(fs.readFileSync(receipt)),sceneVersion())
 fs.writeFileSync(out+'visual.json',JSON.stringify({version,temporal:hash(out+'temporal.json'),optics:hash(out+'optics.json')},null,2))
 console.log('Revisión visual pendiente en',out,'· comprobar líneas de vuelo, reflejos, manos y salida en ambos modos.')
}
