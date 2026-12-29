// Chrome, sin cámara. Uso: node tools/partidas-graficas.mjs carpeta [es,pi,...] [web]
import {medirSonido} from './medir-sonido.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
const entries={
 es:['esgrima','Esgrima-Offline'],pi:['Pique','Pique-Offline'],fe:['Feria_Nocturna','Feria-Nocturna-Offline'],
 ve:['VectorZero-Webcam'],vu:['Vuelo-Salvaje-Webcam'],te:['Tenis','Tenis-Offline'],tl:['tiro-libre','Tiro-Libre-Offline'],
 gf:['Golf','Golf-Offline'],tt:['Tercer-Toque'],po:['Polvareda'],ur:['Ultima-Ronda','Ultima-Ronda-Offline'],
 ch:['Chuza'],pu:['Pulso'],fi:['FILO','FILO-Offline'],pe:['Peralte'],li:['Liza','Liza-Offline'],
 br:['Brava','Brava-Offline'],de:['Desnivel','Desnivel-Offline'],ra:['Rasante','Rasante-Offline'],
 to:['Torrente','Torrente-Offline'],na:['Nacar'],ap:['Apogeo']
}
const [dest,ids,variant]=process.argv.slice(2)
if(!dest)throw Error('Falta destino')
if(!process.env.MEMORIA)fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const root=path.resolve(process.env.ARCADE_ROOT||'.')
const webOrigin='https://arcade.test'
const faces=new Set(['pu','pi','ur','li','gf','tt','tl','te'])
// Solo en memoria, en la copia de prueba. Comprobar que la transferencia
// mueve vértices en las mallas reales y que todos sus datos sean finitos.
function inspectGNM(source,id){
 // La topología nativa de GNM conserva cinco canales con sus nombres.
 // Pulso empaqueta las dos rutas. En combate los boxeadores usan
 // gnmRetarget, aunque Inés no aparezca en el encuadre del asalto.
 if(id!=='pu'&&source.includes('.userData.gnm=')){
  const m=/([\w$]+)\.userData\.gnm=\{version:4,/.exec(source)
  if(!m)throw Error('Revisar el punto de medición de la malla GNM')
  return source.slice(0,m.index)+'window.__gnmTest('+m[1]+'),'+source.slice(m.index)
 }
 const i=source.indexOf('GNM requiere deltas relativos')
 if(i<0)throw Error('No se incluyó el módulo facial')
 const b=source.slice(i).search(/\}\}[\w$]+\.add\([\w$]+\)\}/)
 if(b<0)throw Error('Revisar el punto de medición de las expresiones')
 const end=source.indexOf('}',i+b+2)
 const geo=source.slice(i+b+2,end).split('(')[1].slice(0,-1)
 return source.slice(0,end)+';window.__gnmTest('+geo+')'+source.slice(end)
}
async function localWeb(p,id){
 await p.addInitScript(()=>{
  window.__faces=[]
  window.__gnmTest=g=>{
   const counts=g.morphAttributes.position.map(t=>{
    let n=0
    for(const d of t.array){
     if(!Number.isFinite(d))throw Error('Expresión con datos inválidos')
     if(Math.abs(d)>1e-5)n++
    }
    return n
   })
   window.__faces.push(counts)
  }
 })
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin!==webOrigin)return route.abort()
  const docs=path.resolve(root,'docs')
  const file=path.resolve(docs,'.'+decodeURIComponent(url.pathname))
  if(!file.startsWith(docs+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404})
  if(file.endsWith('.html')&&faces.has(id)){
   const body=inspectGNM(fs.readFileSync(file,'utf8'),id)
   return route.fulfill({contentType:'text/html; charset=utf-8',body})
  }
  return route.fulfill({path:file})
 })
}
const width=+(process.env.WIDTH||1280),height=+(process.env.HEIGHT||720)
for(const id of ids&&ids!=='all'?ids.split(',').filter(Boolean):Object.keys(entries)){
 const [web,local=web]=entries[id], errors=[]
 const file=variant==='web'?'docs/'+web:local
 const p=await browser.newPage({offline:true,viewport:{width,height}})
 p.setDefaultTimeout(110000)
 p.on('pageerror',e=>errors.push(String(e).slice(0,360)))
 p.on('console',m=>{if(m.type()==='error'&&/SHADER|GL_INVALID|linkProgram|VALIDATE_STATUS|WebGLProgram/.test(m.text()))errors.push(m.text().slice(0,600))})
 const click=s=>p.locator(s).first().click(),wait=t=>p.waitForTimeout(t),key=k=>p.keyboard.press(k)
 const shot=(tag='')=>process.env.MEMORIA?Promise.resolve():p.screenshot({path:path.join(dest,id+tag+'.jpg'),quality:94,timeout:15000})
 try{
  if(process.env.AUDIO)await p.addInitScript(medirSonido)
  if(id==='tt')await p.addInitScript(()=>{localStorage.setItem('tercer-toque-1',JSON.stringify({calidad:'Alto',tuto:true}))})
  if(variant==='web')await localWeb(p,id)
  const url=variant==='web'?webOrigin+'/'+web+'.html':pathToFileURL(path.resolve(root,file+'.html')).href
  await p.goto(url+(id==='ra'?'?qa=1':'#qa'),{timeout:120000})
  if(process.env.AUDIO&&['pu','ve','vu','pi','ur','tt'].includes(id))await key('Tab')
  if(['pu','ve','vu'].includes(id)){
   await p.waitForFunction(()=>!!window.storyTest)
   if(id==='vu')await p.waitForFunction(()=>!!window.qa?.world)
   await p.evaluate(()=>{storyTest.story.progress.seen[0]=true;storyTest.start(0)})
  }
  if(id==='te')await click('#play')
  if(id==='tl'){await click('#kbBtn');await p.waitForFunction(()=>document.querySelector('#shot').textContent.startsWith('Tiro'))}
  if(id==='gf'){await click('#bKey');await p.waitForSelector('#title',{state:'detached'});await key('Space');await p.waitForFunction(()=>GOLF.G.state==='address')}
  if(id==='fe'){await p.waitForFunction(()=>window.__live);await p.locator('#cards .card').nth(3).click();await p.waitForSelector('#hud.on')}
  if(id==='es'){await p.waitForFunction(()=>!document.querySelector('#start').disabled);await click('#start');await p.waitForSelector('#hud.on')}
  if(id==='fi')for(const k of ['begin','next','ready','manual'])await click('#'+k)
  if(id==='br'||id==='de'){await click('#keyboard');await click('#start')}
  if(id==='ra'){await click('[data-do=keys]');await wait(510);await key('Space')}
  if(id==='li'){await click('[data-modo="torneo"]');await click('[data-mode="mouse"]')}
  if(id==='pi'){
   await p.waitForFunction(()=>window.PIQUE?.listo)
   await p.evaluate(()=>{PIQUE.ctl='kb';PIQUE.inicia('club',()=>new PIQUE.Libres({N:9}))})
   await p.waitForFunction(()=>PIQUE.modo==='juego')
  }
  if(id==='ur'){await p.waitForFunction(()=>window.UR?.ready);await p.evaluate(()=>{UR.SV.tut=3;UR.startMatch({mode:'free',players:[{name:'A',kind:'hum',skin:'casa'}]})})}
  if(id==='ch'){await click('[data-a=practica]');await click('[data-b="0"]');await click('[data-c=mouse]')}
  if(id==='po'){await click('[data-v=circuito]');await click('[data-a=correr][data-v=carrera]');await p.keyboard.down('ArrowUp')}
  if(id==='tt'){
   await p.waitForFunction(()=>window.__listo)
   await click('[data-a="mouse"]')
   await click('[data-a="sede"][data-v="galpon"]')
  }
  if(id==='to')await click('#keys')
  if(id==='na'||id==='pe')await click('#manual')
  if(id==='ap'){
   await click('#startManual')
   await p.waitForSelector('#play',{state:'visible'})
   await p.waitForSelector('#modal',{state:'hidden'})
   await p.waitForFunction(()=>document.querySelector('#world canvas')?.width>0)
  }
  await wait(['br','de','fi','li','es','po','tt','to'].includes(id)?3900:2100)
  await p.mouse.move(width*.51,height*.47)
  if(id==='pi'){await p.keyboard.down('Space');await wait(435)}
  await shot()
  if(id==='pi')await p.keyboard.up('Space')
  else if(id==='pu'){await key('j');await wait(245);await key('k')}
  else if(['ve','vu','fe','es','li','ur','ap','tt'].includes(id)){await p.mouse.down();if(id==='es')await key('Space');await wait(180);await p.mouse.up()}
  else {const k=['te','ch','gf','tl','to'].includes(id)?'Space':'ArrowRight';await p.keyboard.down(k);await wait(430);await p.keyboard.up(k)}
  const metrics=await p.evaluate(()=>new Promise(resolve=>{
   const intervals=[]
   let first,prev
   requestAnimationFrame(function frame(t){
    if(prev)intervals.push(t-prev);else first=t
    prev=t
    if(t-first<1600)return requestAnimationFrame(frame)
    const gl=[...document.querySelectorAll('canvas')].map(c=>c.getContext('webgl2')).find(Boolean)
    const gpu=gl?.getExtension('WEBGL_debug_renderer_info')
    resolve({size:gl&&[gl.drawingBufferWidth,gl.drawingBufferHeight],gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
     fps:Math.round(intervals.length*1000/(t-first)),p95:Math.round(intervals.sort((a,b)=>a-b)[Math.floor(intervals.length*.95)])})
   })
  }))
  await shot('-2')
  if(process.env.AUDIO){
   metrics.audio=await p.evaluate(()=>window.__audioPrueba)
   if(!metrics.audio.data.some(d=>d.muestras>1))errors.push('Sin señal de audio registrada')
  }
  if(variant==='web'&&faces.has(id)){
   metrics.gnm=await p.evaluate(()=>window.__faces)
   if(!metrics.gnm.some(ch=>ch.length&&ch.every(x=>x>0)))errors.push('No se encontraron gestos activos')
  }
  if(!process.env.MEMORIA)fs.writeFileSync(path.join(dest,id+'.json'),JSON.stringify({id,file,width,height,metrics,errors},null,2))
  console.log(id,metrics.fps,metrics.p95,metrics.size,errors.length?'ERROR':'OK',metrics.gnm?.length??'',metrics.audio?.data.map(d=>d.pico)??'')
 }catch(e){errors.push(e.message.slice(0,340));await shot('-error').catch(()=>{})}
 finally{if(errors.length){console.error(id,errors.slice(0,3));process.exitCode=1}await p.close()}
}
await browser.close()
