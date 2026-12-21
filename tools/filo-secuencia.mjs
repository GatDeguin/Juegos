// Reproduce the same physical states from the public game renderer in both cameras.
import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const [out,tracks='curva,indy,hielo',file='FILO-Offline.html',which='regular']=process.argv.slice(2)
assert.ok(out)
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(stance=>localStorage.setItem('filo.options',JSON.stringify({stance,quality:'alta',cam:0})),which)
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.click('#begin')
 for(const name of tracks.split(',')){
  const route=({curva:0,indy:2,hielo:3,aurora:4,practica:5,bosque:1,meta:4,lengas:1})[name]
  await p.locator('#routes button').nth(route).click()
  for(const id of ['next','ready','manual'])await p.click('#'+id)
  await p.waitForFunction(()=>filoTest.state.page==='hud')
  await p.evaluate(()=>filoTest.freeze(true))
  const data=await p.evaluate(({name,which})=>{
    const q=filoTest,{s}=q.state
    const start=({curva:114,indy:132,hielo:84,aurora:76,practica:26,bosque:110,lengas:20,meta:1190})[name]
    while(s.d<start&&!q.state.fall)q.advance(1/120)
    const sign=which==='regular'?1:-1
    const steps=Array.from({length:106},(_,i)=>{
     let turn=(i>=10&&i<38?.94:i>=48&&i<78?-.91:0)*sign
     if(['indy','meta','lengas'].includes(name))turn=0
     if(name==='hielo')turn*=.61
     if(name==='practica')turn*=.58
     return {turn,grab:name==='indy'&&i>=36&&i<82,tuck:name==='bosque'&&i>20?1:0}
    })
    return {start:{...s},steps}
  },{name,which})
  const frames=await p.evaluate(async({steps,name,clip})=>{
   const q=filoTest,frames=[],cv=document.querySelector('#world')
   const next=()=>new Promise(r=>requestAnimationFrame(r))
   // Let the renderer finish the seek before the recorder starts its clock.
   if(clip){await next();await next();await next()}
   const rec=clip?new MediaRecorder(cv.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:8500000}):null
   const chunks=[]
   if(rec){rec.ondataavailable=e=>chunks.push(e.data);rec.start()}
   const start=performance.now()
   for(const [i,input] of steps.entries()){
    const mode=name==='aurora'||name==='bosque'||(name==='curva'&&i>=34&&i<75)?1:0
    if(mode!==q.state.mode)document.querySelector('#angle').click()
    q.advance(4/120,input)
    if(q.state.fall)throw Error(q.state.fall)
    const f={i,mode,...q.state.s}
    const peak=name==='indy'?55:name==='hielo'?36:name==='meta'?59:name==='lengas'?67:29
    if(!clip&&[0,12,peak-1,peak,peak+1,47,65,82,98].includes(i)){
     const save=()=>cv.toDataURL('image/jpeg',.93).split(',')[1]
     await next()
     f[mode?'pov':'follow']=save()
     if([0,peak-1,peak,peak+1,65].includes(i)){
      document.querySelector('#angle').click();await next()
      f[mode?'follow':'pov']=save()
      if(JSON.stringify(q.state.s)!==JSON.stringify(Object.fromEntries(Object.keys(q.state.s).map(k=>[k,f[k]]))))throw Error('V cambió la física')
      document.querySelector('#angle').click()
     }
    }
    frames.push(f)
    if(clip){do{await next()}while(performance.now()<start+1000*(i+1)/30)}
   }
   if(rec){
    await new Promise(r=>{rec.onstop=r;rec.stop()})
    const blob=new Blob(chunks)
    const file=await new Promise(r=>{const reader=new FileReader();reader.onload=()=>r(reader.result);reader.readAsDataURL(blob)})
    return {frames,file:file.split(',')[1],duration:performance.now()-start}
   }
   return {frames}
  },{steps:data.steps,name,clip:!!process.env.FILO_CLIP})
  for(const f of frames.frames){
   for(const k of ['pov','follow'])if(f[k]){
    fs.writeFileSync(out+'/'+name+'-'+f.i+'-'+k+'.jpg',Buffer.from(f[k],'base64'));delete f[k]
   }
  }
  if(frames.file){
   fs.writeFileSync(out+'/'+name+'.webm',Buffer.from(frames.file,'base64'));delete frames.file
  }
  fs.writeFileSync(out+'/'+name+'.json',JSON.stringify({...data,...frames},null,2))
  console.log(name,frames.duration||frames.frames.length)
  await p.keyboard.press('Escape')
  await p.click('#quit')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
