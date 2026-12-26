// Run the packaged game offline. Record the untouched three-dimensional
// viewport with its own sound bus. Separately capture the visible HUD.
import {returnToEarth} from './apogeo-story.mjs'
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [file='Apogeo.html',out='.work/apogeo/ciclo1/test']=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text().slice(0,380))})
p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
p.setDefaultTimeout(60000)
const shot=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:95})
const wait=ms=>p.waitForTimeout(ms)
const click=el=>p.locator(el).click()
const until=t=>p.waitForFunction(t=>document.querySelector('#task').textContent.includes(t),t)
async function aim(steps=1){
 const r=await p.locator('#target').boundingBox()
 assert.ok(r)
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps})
}
async function capture(){await p.evaluate(()=>{
 let canvas=document.querySelector('#world canvas')
 const stream=canvas.captureStream(25)
 if(window.bus)stream.addTrack(bus.stream.getAudioTracks()[0].clone())
 const chunks=[]
 const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:4400000})
 window.done=new Promise(resolve=>{
  recorder.ondataavailable=e=>chunks.push(e.data)
  recorder.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop())
   window.bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
   resolve(bytes.length)
  }
 })
 window.endClip=()=>recorder.stop()
 recorder.start(500)
})}
async function stop(name){
 const n=await p.evaluate(()=>{endClip();return window.done})
 const fd=fs.openSync(out+'/'+name+'.webm','w')
 try{
  for(let i=0;i<n;i+=384000){
   const data=await p.evaluate(i=>{let s='';for(let j=i;j<Math.min(i+384000,bytes.length);j+=16000)s+=String.fromCharCode(...bytes.subarray(j,j+16000));return btoa(s)},i)
   fs.writeSync(fd,Buffer.from(data,'base64'))
  }
 }finally{fs.closeSync(fd)}
 console.log(name,n)
}
try{
 await p.addInitScript(()=>{
  window.cadence={}
  let last=0,prior
  const meter=now=>{
   const el=document.getElementById('play')
   const key=el&&!el.hidden&&!document.querySelector('#world[aria-busy]')&&document.getElementById('modal').hidden&&(el.dataset.segment||'EVA')
   if(key&&prior===key)(window.cadence[key]??=[]).push(now-last)
   last=now;prior=key;requestAnimationFrame(meter)
  }
  requestAnimationFrame(meter)
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(dest===this.context.destination){
    window.bus??=this.context.createMediaStreamDestination()
    connect.call(this,window.bus)
   }
   return connect.call(this,dest,...args)
  }
 })
 await p.goto(pathToFileURL(file).href)
 await shot('portada')
 await click('#startManual')
 await p.locator('#play[data-segment="eclipse"]').waitFor()
 await capture();await wait(2600);await shot('inicio');await wait(3700);await shot('aviso')
 await until('Avanzá');await stop('inicio')
 for(let i=0;i<4;i++){
  await until('Avanzá');await wait(720)
  if(!i){await shot('salida');await capture()}
  await aim();await p.mouse.down();await wait(2910);await shot('vuelo'+i)
  await until(['Rearmá','Regulá','Conectá','Sellá'][i])
  await p.mouse.up();await wait(1160)
  await shot('panel'+i)
  if(i>0)await capture()
  for(let j=0;j<[3,2,3,2][i];j++){
   await aim(6);await wait(160);await p.mouse.down()
   await wait(270)
   if(i===1||i===2){await aim(19);await wait(65)}
   if(i===3&&!j){
    for(let k=0;k<100;k++){
     if((await p.locator('#task').textContent()).includes('Paso'))break
     await aim();await wait(80)
     if(k===13)await shot('contacto3')
    }
   }else if(j===0)await shot('contacto'+i)
   await until(j===[2,1,2,1][i]?'Sistema':'Paso')
   await p.mouse.up();await wait(280)
  }
  await shot('ok'+i)
  if(i<3){
   await p.locator('#play[data-segment]').waitFor()
   await wait(3300);await shot('traslado'+i)
  }
  await stop(['energia','valvulas','cables','soldadura'][i])
 }
 await capture()
 let clip='esclusa'
 await returnToEarth(p,shot,async key=>{
  if(['cupola','undock','chute','escape','retrieve'].includes(key)){
   await stop(clip);clip=key
   await capture()
  }
 })
 await stop(clip)
 const series=await p.evaluate(()=>window.cadence)
 const metrics={}
 for(const [k,values] of Object.entries(series)){
  const a=values.slice(3).sort((x,y)=>x-y),n=a.length
  metrics[k]={frames:n,median:a[Math.floor(n/2)],p95:a[Math.floor(.95*n)],fps:Math.round(n*1000/a.reduce((s,x)=>s+x,0))}
 }
 fs.writeFileSync(out+'/cadencia.json',JSON.stringify(metrics,null,2))
 await shot('final')
 await click('#options button:first-child')
 const views=await p.locator('#scenes button').count(),hasEclipse=views>=6
 for(let i of [2,3,1,0,4,...views>=7?[6]:[],...hasEclipse?[5]:[]]){
  await click('#scenes button:nth-child('+(i+1)+')')
  await p.locator('#world[aria-busy]').waitFor({state:'detached'})
  await wait(2400);await shot('paseo'+i)
 }
 if(hasEclipse){
  await click('#hideUI');await wait(1800);await shot('eclipse')
  await p.keyboard.press('KeyH')
 }
 await click('#homeBtn')
 assert.deepEqual(errors,[])
 console.log('Evidencia completa')
}catch(e){console.log(errors,await p.locator('body').innerText());await shot('error');throw e}
finally{await b.close()}
