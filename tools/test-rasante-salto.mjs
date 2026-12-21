import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {run} from './rasante-flight.mjs'
import {exitFrame,launchPose,runIn} from '../src/rasante/exit.mjs'
import {dt} from '../src/rasante/flight.mjs'
const {frames}=run('valley')
const dir=process.argv[2]||'qa/rasante/salto'
fs.mkdirSync(dir,{recursive:true})
const list=[[-1.35],[-.87],[-.55],[-.31],[-.02],[.42],[.86],[1.44],[2.9],[-1.35,'pov'],[-.45,'pov'],[.68,'pov'],[-1.35,'front'],[-.24,'front'],[1.3,'front']]
for(let n=-runIn;n<0;n++){
 const a=exitFrame(frames[0],n),b=exitFrame(frames[0],n+1)
 assert.ok(a.s<=b.s&&Math.abs(a.y-b.y)<.04)
 assert.ok(Math.abs(launchPose(a).pitch-launchPose(b).pitch)<.031)
 if(n>=-65)assert.ok(Math.abs((b.y-a.y)/dt-(a.y-exitFrame(frames[0],n-1).y)/dt+9.81*dt)<1e-6)
}
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'){console.log(e.text().slice(-480));errors.push(e.text().slice(-120))}})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 const click=k=>p.locator('[data-do="'+k+'"]').first().click()
 const status=()=>p.evaluate(()=>{const {state,departure,f,inputs,history,mode}=__flight.current
  return [state,departure,f.t,inputs.length,history.length,f.penalty,mode]})
 await click('keys')
 await p.waitForFunction(()=>__flight.current.state==='ready')
 assert.deepEqual(await status(),['ready',-runIn,0,0,1,0,'chase'])
 await p.keyboard.press('Space')
 await p.waitForFunction(()=>__flight.current.departure>-133)
 await p.keyboard.press('r')
 await p.keyboard.press('p')
 const paused=await status()
 assert.ok(paused[1]<0)
 assert.deepEqual(paused.slice(2,6),[0,0,1,0])
 await p.waitForTimeout(190)
 assert.deepEqual(await status(),paused)
 await p.keyboard.press('c')
 assert.equal((await status())[6],'pov')
 await p.keyboard.press('p')
 await p.waitForFunction(()=>__flight.current.f.t>.26)
 const inAir=await status()
 assert.equal(inAir[1],0)
 assert.equal(inAir[2],inAir[3]*dt)
 assert.equal(inAir[3]+1,inAir[4])
 // Scrub the genuine recorded samples, including the unscored lead-in.
 await p.keyboard.press('p')
 await p.evaluate(()=>__flight.finish()) // end this isolated recording early
 await click('replay')
 await p.locator('#seek').fill(String(-runIn))
 await p.waitForFunction(()=>document.querySelector('#rtime').innerText.includes('SALTO'))
 await p.locator('#seek').blur()
 await p.keyboard.press('ArrowRight')
 assert.equal(await p.evaluate(()=>__flight.current.replay.at),-runIn+1)
 await click('orbit')
 for(const at of [-60,-1,0,1,22]){
  await p.locator('#seek').fill(String(at))
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  assert.ok(await p.evaluate(()=>__flight.current.view.cam.matrixWorld.elements.every(Number.isFinite)))
 }
 await p.evaluate(()=>__flight.act('home'))
 await p.setViewportSize({width:390,height:844})
 await click('ice');await click('keys')
 await p.waitForFunction(()=>__flight.current.state==='ready')
 assert.equal((await status())[1],0)
 await p.touchscreen.tap(188,341)
 await p.waitForFunction(()=>__flight.current.f.t>.15)
 await p.keyboard.press('p')
 await click('home');await click('valley');await click('keys')
 await p.waitForFunction(()=>__flight.current.state==='ready')
 await p.screenshot({path:dir+'/vertical.jpg'})
 await p.touchscreen.tap(188,341)
 await p.waitForFunction(n=>__flight.current.departure>-n+5,runIn)
 assert.equal((await status())[0],'flight')
 await p.evaluate(()=>__flight.act('home'))
 await p.setViewportSize({width:1280,height:720})
 await p.evaluate(()=>__flight.current.view.resize('high'))
 for(const [t,m='chase'] of list){
  const f=t<0?exitFrame(frames[0],t/dt):frames[Math.round(t/dt)]
  const data=await p.evaluate(({f,m})=>{
   const {view}=__flight.current
   view.render(f,m)
   if(document.querySelector('#world').width!==1280)throw Error('Ancho de captura')
   if(!view.cam.matrixWorld.elements.every(Number.isFinite))throw Error('Cámara')
   return document.querySelector('#world').toDataURL('image/jpeg',.94)
  },{f,m})
  fs.writeFileSync(dir+'/'+m+t+'.jpg',Buffer.from(data.split(',')[1],'base64'))
 }
 await p.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat(3,384px)}img{display:block;width:384px}</style>'+list.map(([t,m='chase'])=>'<img src="'+pathToFileURL(dir+'/'+m+t+'.jpg').href+'">').join(''))
 await p.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth))
 await p.setViewportSize({width:1152,height:1080})
 await p.screenshot({path:dir+'/salto.jpg',quality:94})
 assert.deepEqual(errors,[])
 console.log('Trayectoria balística y 15 vistas de despegue OK')
}finally{await b.close()}
