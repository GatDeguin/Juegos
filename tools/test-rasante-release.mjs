import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {controls,run} from './rasante-flight.mjs'
import {ghosts} from '../src/rasante/ghost.mjs'
import {sessionBook} from '../src/rasante/league.mjs'
const target=process.argv.includes('--web')?'docs/Rasante.html':'Rasante-Offline.html'
const out=path.resolve(process.env.RASANTE_FRAMES||'qa/rasante/release')
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--mute-audio']})
const p=await b.newPage({viewport:{width:1152,height:648},acceptDownloads:true})
p.setDefaultTimeout(32000)
const errors=[]
const result={target,sha256:createHash('sha256').update(fs.readFileSync(target)).digest('hex'),errors}
const shot=async k=>p.screenshot({animations:'disabled',path:path.join(out,k+'.png')})
const go=async(...ks)=>p.evaluate(ks=>ks.forEach(k=>__flight.act(k)),ks)
const click=k=>p.locator('[data-do="'+k+'"]').first().click()
const wait=k=>p.waitForFunction(k=>__flight.current.state===k,k)
const get=()=>p.evaluate(()=>{const {state,id,goal,f,lines,match,recap,pass}=__flight.current;return {state,id,goal,t:f?.t,results:match?.results,title:document.querySelector('h2')?.textContent,award:recap?.verdict.earned,best:pass?.best,feedback:recap?.feedback,side:lines?.wallMeters,failures:lines?.failures}})
const preload=async key=>{await click(key);await wait('ready')}
async function perform(name='arch',finish=true){
 const report=await p.evaluate(({src,name,finish})=>{
  const q=__flight,{f}=q.current,driver=eval('('+src+')')
  // Apply the same 120 Hz inputs through the game's event, line and history path.
  while(!f.done&&f.t<112){
   const s=f.s
   let u=driver(s)
   if(name==='fast')u.dive=+(s>1375&&s<1495)
   if(name==='high')u.dive=0
   if(name==='outside')u={turn:s>1560&&s<1620?-1:s>1838&&s<1894?1:0,dive:0}
   if(name==='crash'&&!f.crashes)u={turn:0,dive:0}
   if(name==='needle')u={turn:s>392&&s<442?-1:s>538&&s<584?1:0,dive:0}
   if(name==='treesLeft')u.turn*=-1
   if(name==='lake')u={turn:s>4155&&s<4175?1:s>4200&&s<4220?-1:0,dive:0}
   if(name==='landing'&&f.t>=1&&!f.opened){q.fly();q.act('release')}
   if(name==='lives')u={turn:0,dive:0}
   q.tick(u)
  }
  if(!f.done)throw Error('No llegó '+f.id+' '+f.s+' '+f.t)
  if(finish)q.finish()
  return {id:f.id,ticks:f.ticks,pass:f.pass,x:f.x,t:f.t,crashes:f.crashes,land:f.landing,exhausted:f.exhausted,penalty:f.penalty,signals:q.current.history.filter(a=>a.signal).map(a=>a.signal)}
 },{src:controls.toString(),name,finish})
 return report
}
const file=async (key,filename)=>{
 const task=p.waitForEvent('download')
 if(key==='download')await p.locator('a.download').first().click()
 else await click(key)
 const d=await task
 await d.saveAs(path.join(out,filename))
 return (await fs.promises.stat(path.join(out,filename))).size
}
p.on('pageerror',e=>{errors.push(e.message);console.log('Error',e.message)})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,440));console.log(errors.at(-1))}})
try{
 const previous=run('valley'),temp=sessionBook()
 ghosts(temp).save(previous.f,previous.frames)
 const legacyPath=process.env.RASANTE_ANTERIOR
 const vintage=legacyPath?fs.readFileSync(legacyPath,'utf8'):temp.getItem('rasante-ghost-1-valley')
 result.legacy={archived:!!legacyPath,sha256:createHash('sha256').update(vintage).digest('hex')}
 await p.addInitScript(v=>{
  navigator.mediaDevices.getUserMedia=()=>{window.cameraRequests=(window.cameraRequests||0)+1;throw Error('Cámara inesperada')}
  localStorage.setItem('rasante-ghost-1-valley',v)
  localStorage.setItem('rasante-1-valley','76.12')
  localStorage.setItem('rasante-distance-valley','220.77')
  localStorage.setItem('rasante-gap-valley','.19')
  localStorage.setItem('rasante-mastery-valley','3')
 },vintage)
 await p.goto(pathToFileURL(target).href+'?qa=1')
 await p.evaluate(()=>document.fonts.ready)
 assert.equal((await get()).id,'ice')
 const back=await p.locator('a.brand').first().getAttribute('href')
 result.back=back
 assert(back.endsWith('#rasante')&&fs.existsSync(path.resolve(path.dirname(target),back.split('#')[0])))
 await shot('inicio')
 await click('valley')
 assert(await p.evaluate(()=>__flight.current.opponent?.time>78))
 await shot('marcas-previas')
 await click('ice')
 await preload('keys')
 assert.equal((await get()).goal.text,'Cruzá sin chocar')
 await p.keyboard.press('Space');await wait('flight')
 await p.waitForTimeout(130)
 await p.keyboard.press('p');await wait('paused')
 await shot('pausa')
 await click('comfort');await click('wide')
 await p.keyboard.press('p');await wait('flight')
 await p.keyboard.press('p');await click('restart');await wait('ready')
 result.first=await perform('high',false)
 await p.evaluate(()=>__flight.fly());await wait('pull')
 await shot('meta')
 await p.waitForTimeout(840)
 assert.equal(await p.evaluate(()=>__flight.current.sail),null)
 await click('openChute');await wait('canopy')
 await p.keyboard.press('Space')
 await p.keyboard.down('ArrowRight')
 await p.waitForTimeout(1600)
 await p.keyboard.up('ArrowRight')
 await p.keyboard.down('ArrowDown');await p.waitForTimeout(1100);await p.keyboard.up('ArrowDown')
 await shot('vela')
 await wait('finish')
 const first=await get()
 assert.equal(first.t,result.first.t)
 assert.equal(first.award,'')
 assert(first.best>=180)
 result.maneuver=await p.evaluate(()=>{const {canopyFrames:a}=__flight.current;return {n:a.length,bank:Math.max(...a.map(f=>f.bank)),brake:Math.max(...a.map(f=>f.brake))}})
 assert(result.maneuver.bank>.09&&result.maneuver.brake>.5)
 await shot('primera')
 await click('restart');await wait('flight')
 assert.equal((await get()).goal.target,80)
 result.second=await perform('arch')
 assert(result.second.signals.includes('eighty')&&result.second.signals.includes('century'))
 assert.equal((await get()).award,'Arco')
 await shot('enlace')
 await click('moment');await wait('replay')
 await p.waitForFunction(()=>!__flight.current.replay.running)
 result.moment=await p.evaluate(()=>({...__flight.current.replay,ghost:undefined}))
 await shot('instante')
 await click('end')
 await click('otherSide');await wait('flight')
 assert.equal((await get()).goal.line,'Exterior')
 result.third=await perform('outside')
 assert.equal((await get()).award,'Exterior')
 assert(await p.evaluate(()=>__flight.current.recap.book.both))
 await shot('doble')
 const exported=await file('export','rival.json')
 assert(exported>40&&exported<950000)
 await click('orbitPhoto');await wait('replay')
 await click('nextFrame')
 assert(await file('photo','orbita.png')>15000)
 await click('end');await click('home')
 const records=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().filter(k=>!k.startsWith('rasante-local')).map(k=>[k,localStorage.getItem(k)])))
 const ref=await records()
 assert.equal(ref['rasante-ghost-1-valley'],vintage)
 assert.equal(ref['rasante-1-valley'],'76.12')
 assert.equal(ref['rasante-copa-2'],undefined)
 await click('explore');await click('rivals')
 await p.locator('#traceFile').setInputFiles({name:'rival.json',mimeType:'application/json',buffer:Buffer.from('{"format":"rasante/2","id":"ice","trace":[[999999999,1,1]],"config":"classic"}')})
 await p.waitForFunction(()=>document.getElementById('toast').textContent.includes('incompatible'))
 assert.deepEqual(await records(),ref)
 await p.locator('#traceFile').setInputFiles(path.join(out,'rival.json'));await wait('home')
 assert(await p.evaluate(()=>__flight.current.opponent?.guest&&__flight.current.category==='guest'))
 assert.deepEqual(await records(),ref)
 await shot('rival')
 await click('duel');await click('family')
 await click('addSeat');await click('addSeat');await click('kind')
 for(const [i,v] of ['Mar','Sol','Luz','Paz'].entries())await p.locator('[data-seat="'+i+'"]').fill(v)
 await click('dye3');await shot('cuatro')
 await click('startFamily')
 for(let i=0;i<4;i++){
  await preload(i%2?'touch':'keys')
  assert.equal(await p.evaluate(()=>__flight.current.touchMode),!!(i%2))
  await perform(i%2?'arch':'outside')
  if(i<3)await click('advance')
 }
 result.coop=await get()
 assert.equal(result.coop.title,'¡Meta en equipo!')
 assert.equal(result.coop.results.length,4)
 assert.deepEqual(await records(),ref)
 await shot('equipo')
 await click('advance')
 assert.equal((await get()).results.length,0)
 await click('home')
 console.log('Reintento, tres metas, rival, cámara, vela y cuatro perfiles OK')
 await click('explore');await click('cup')
 for(const id of ['needle','ice','trees','trees','valley']){
  await click('stage'+id);await preload('keys')
  const slot=await p.evaluate(()=>__flight.current.id)
  assert.equal(slot,id)
  const mode=id==='trees'&&result.tree?'treesLeft':id
  await perform(mode)
  if(id==='trees')result.tree=true
  await click('cup')
 }
 result.cup=await p.evaluate(()=>JSON.parse(localStorage.getItem('rasante-copa-2')))
 assert(result.cup.final>0&&result.cup.secrets.every(Boolean))
 assert.equal((await records())['rasante-1-valley'],'76.12')
 assert.equal((await records())['rasante-distance-valley'],'220.77')
 assert.equal((await records())['rasante-ghost-1-valley'],vintage)
 await shot('copa')
 await click('pilots');await click('suitView');await click('suitBack')
 await shot('vestuario')
 await click('trim1');await click('suitPose');await click('home')
 await click('explore');await click('lab');await click('exp-lives')
 await preload('keys')
 result.lives=await perform('lives')
 assert(result.lives.exhausted&&result.lives.crashes===3)
 await shot('vidas')
 await go('home','explore','lab','exp-landing')
 await preload('keys')
 result.landing=await perform('landing',false);await wait('touchdown');await shot('contacto-isla')
 await wait('finish')
 assert(result.landing.land.distance<1)
 await shot('isla')
 await go('home','ice')
 await preload('keys')
 result.failure=await perform('crash')
 assert.equal(result.failure.penalty,2)
 assert.equal((await get()).failures.length,1)
 await shot('choque')
 await click('moment');await wait('replay')
 await p.waitForFunction(()=>!__flight.current.replay.running)
 await click('end')
 await click('create');await click('pickcrash');await click('portrait')
 await shot('creador')
 await click('exportVideo');await wait('replay')
 await p.waitForTimeout(1100)
 await shot('vertical')
 await wait('finish')
 const bytes=await file('download','vertical.webm')
 assert(bytes>200000)
 result.clip=await p.evaluate(async()=>{
  const v=document.createElement('video')
  v.src=document.querySelector('.download').href;v.muted=true;document.body.appendChild(v)
  await v.play()
  const data={width:v.videoWidth,height:v.videoHeight,playing:!v.paused}
  v.pause();v.remove();return data
 })
 assert.equal(result.clip.width,720);assert.equal(result.clip.height,1280)
 assert(!await p.evaluate(()=>window.cameraRequests))
 assert.deepEqual(errors,[])
 result.ok=true
 console.log('Copa, resistencia, isla, foto y WebM reproducido',bytes,result.clip)
}finally{
 if(!result.ok){await shot('fallo').catch(()=>{});console.log(await get().catch(()=>{}))}
 fs.writeFileSync(path.join(out,'release.json'),JSON.stringify(result,null,2))
 await b.close()
}
