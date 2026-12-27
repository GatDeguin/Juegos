import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {resolve,sep,extname} from 'node:path'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {course,initial,simulate,dt} from '../src/filo/mountain.js'
import {Coach} from '../src/filo/pose.js'
const idle={brake:0,jump:false,turn:0,skid:0,tuck:0,spin:0,assist:true,grab:false}
for(let route=0;route<6;route++){
 const c=course(route),s=initial(),events=[]
 for(let j=0;j<120*700&&s.d<c.length;j++){
  const n=c.features[s.next]
  const u={...idle,tuck:n?.kind==='log'&&n.d-s.d<24?1:0,grab:true}
  simulate(c,s,u,dt,(_,e)=>events.push(e))
 }
 assert.equal(s.d,c.length)
 assert.equal(events.includes('fall'),false)
 if(route===2)assert.ok(events.includes('rail')&&events.includes('land'))
 console.log(c.name,Math.round(s.t),'s',s.score)
}
const model=Array.from({length:33},()=>({x:.5,y:.4,z:0,v:1}))
for(const [i,x,y] of [[11,.62,.25],[12,.38,.25],[23,.57,.5],[24,.43,.5],[25,.58,.74],[26,.42,.74]])Object.assign(model[i],{x,y})
for(const seated of [true,false]){
 let t=0
 const a=new Coach(seated)
 function lean(dx,n=15){
  for(let i=0;i<n;i++){
   a.feed(model.map((p,j)=>({...p,x:p.x+dx,y:p.y+(j===11?.29:j===12?-.29:0)*dx})),t+=50)
  }
 }
 lean(0,29);lean(.14);lean(-.14)
 assert.equal(a.step,3)
 lean(.14);assert.ok(a.read(t).turn>.6)
 lean(-.14);assert.ok(a.read(t).turn<-.6)
 assert.equal(a.read(t+600).brake,1)
}
if(process.argv.includes('--unit'))process.exit()
const offline=!!process.env.OFFLINE,web=resolve('docs')
const server=createServer((req,res)=>{
 const file=resolve(web,'.'+new URL(req.url,'http://localhost').pathname)
 if(!file.startsWith(web+sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 const types={'.wasm':'application/wasm','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2','.png':'image/png'}
 res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
if(!process.env.MEMORIA)fs.mkdirSync('qa',{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.setDefaultTimeout(22000)
 if(offline)await p.context().setOffline(true)
 p.on('pageerror',e=>{console.error(String(e).slice(0,320));errors.push(e)})
 p.on('console',m=>{if(m.type()==='error'&&!/^INFO: Created TensorFlow Lite XNNPACK delegate for CPU\./.test(m.text())){console.log(m.text().slice(0,510));errors.push(m.text().slice(0,145))}})
 p.on('requestfailed',r=>errors.push(r.url().slice(0,150)))
 const url=offline?pathToFileURL('FILO-Offline.html').href:(process.env.TEST_URL||'http://127.0.0.1:'+server.address().port+'/')+'FILO.html'
 const fixture=process.env.CAM_FIXTURE
 await p.addInitScript(src=>{
  window.camCount=0
  navigator.mediaDevices.getUserMedia=async()=>{
   window.camCount++
   if(!src)throw new Error('denied')
   const img=new Image();img.src=src;await img.decode()
   const c=document.createElement('canvas');c.width=960;c.height=540
   window.lean=0;let shift=0
   const paint=()=>{
    const ctx=c.getContext('2d')
    ctx.fillStyle='#14243f';ctx.fillRect(0,0,960,540)
    shift+=Math.max(-12,Math.min(12,window.lean-shift))
    if(window.lean!==null)ctx.drawImage(img,-shift,0,c.width,c.height)
   }
   paint();setInterval(paint,50)
   const stream=c.captureStream(20);window.videoTrack=stream.getTracks()[0];return stream
  }
 },fixture?'data:image/'+(fixture.endsWith('png')?'png':'jpeg')+';base64,'+fs.readFileSync(fixture).toString('base64'):null)
 await p.goto(url+'#qa')
 const click=id=>p.click('#'+id)
 const snap=async label=>{
  await p.waitForTimeout(330)
  if(!process.env.MEMORIA)await p.screenshot({path:'qa/filo-'+(offline?'offline-':'')+label+'.jpg',quality:93})
 }
 const check=async page=>p.waitForFunction(name=>window.filoTest?.state.page===name,page)
 const advance=(t,u)=>p.evaluate(([t,u])=>filoTest.advance(t,u),[t,u])
 await snap('01');await click('begin');await snap('02')
 await click('next');await p.waitForTimeout(1500);await snap('03')
 await click('stance');await click('stance')
 await click('ready');await check('controls')
 assert.equal(await p.evaluate(()=>camCount),0)
 if(fixture&&process.env.SEATED)await click('seated')
 await click('webcam')
 if(fixture){
   await p.waitForFunction(()=>window.filoTest.state.step>=1)
   await snap('04')
   await p.evaluate(()=>window.lean=131)
   await p.waitForFunction(()=>filoTest.state.step===2)
   await p.evaluate(()=>window.lean=-129)
   await p.waitForFunction(()=>filoTest.state.step===3)
   await p.evaluate(()=>window.lean=0)
   await check('hud')
   await p.waitForFunction(()=>filoTest.state.s.t>.05)
   await p.evaluate(()=>window.lean=145)
   await p.waitForFunction(()=>filoTest.state.s.lean>.25)
   await p.evaluate(()=>window.lean=null)
   await check('pausePage')
   await p.evaluate(()=>window.lean=0)
   await p.waitForTimeout(1200)
   await click('resume')
   await check('hud')
   await p.waitForTimeout(720)
   await p.keyboard.press('Escape');await click('swap')
   console.log('MediaPipe, calibración, viraje y pérdida de postura OK')
   assert.equal(await p.evaluate(()=>videoTrack.readyState),'ended')
 }else await check('controls')
 await click('manual');await check('hud')
 if(fixture){
  assert.ok(await p.evaluate(()=>filoTest.state.s.t>0))
  await p.keyboard.press('Escape');await click('restart')
 }
 await p.keyboard.press('v');await p.waitForFunction(()=>filoTest.state.mode===1)
 await snap('06')
 await p.keyboard.press('v')
 await p.evaluate(()=>{
  filoTest.freeze(true)
  const {s}=filoTest.state
  while(s.d<114&&!filoTest.state.fall)filoTest.advance(1/120)
  filoTest.advance(40/120);filoTest.advance(80/120,{turn:.94})
 })
 const turn=await p.evaluate(()=>({...filoTest.state.s}))
 assert.ok(turn.lean>.8)
 await snap('07')
 await p.keyboard.press('v');await snap('08')
 assert.deepEqual(await p.evaluate(()=>filoTest.state.s),turn,'V cambió la física')
 await p.evaluate(()=>filoTest.freeze(false))
 await p.keyboard.down('ArrowLeft')
 await p.waitForFunction(()=>filoTest.state.s.lean<0)
 await p.keyboard.up('ArrowLeft')
 await p.keyboard.press('Escape');await check('pausePage')
 await click('rewind');await check('hud')
 await p.keyboard.press('Escape');await click('quit')
 console.log('Navegación, cámara y rebobinado OK')
 async function open(id){
  await p.locator('#routes button').nth(id).click();await click('next');await click('ready');await click('manual');await check('hud')
 }
 for(const [id,t,label] of [[3,7.9,'14'],[1,6,'09'],[2,4.6,'11'],[4,7,'17'],[5,3,'05']]){
  await open(id)
  if(id===4)await click('angle')
  if(id===3)await p.evaluate(()=>filoTest.freeze(true))
  await advance(t)
  if(id===3)await advance(.39,{turn:-.71})
  await snap(label)
  if(id===3){
   const s=await p.evaluate(()=>filoTest.state.s)
   await click('angle');await snap('15')
   assert.deepEqual(await p.evaluate(()=>filoTest.state.s),s)
   await p.evaluate(()=>filoTest.freeze(false))
  }
  if(id===1){
   await advance(19);await check('pausePage')
   assert.ok(await p.evaluate(()=>filoTest.state.fall))
  }else if(id!==5)await p.keyboard.press('Escape')
  if(id!==5)await click('quit')
 }
 await advance(.72,{turn:.89});await advance(.97,{turn:-.95});await advance(.75,{turn:.91})
 await advance(60);await check('end');await snap('20')
 await click('watch');await check('replay')
 await p.locator('#seek').evaluate(e=>{e.value=+e.max*.45;e.dispatchEvent(new Event('input'))})
 await click('bestTurn')
 assert.ok(await p.evaluate(()=>+document.getElementById('seek').value>0&&filoTest.state.replayMode===2))
 assert.equal(await p.locator('#rate').innerText(),'0,25×')
 await snap('19')
 for(let i=0;i<4;i++)await click('orbit')
 const dl=p.waitForEvent('download');await click('photo')
 const d=await dl;assert.match(d.suggestedFilename(),/\.png$/)
 assert.ok(fs.statSync(await d.path()).size>40000)
 await click('return');await click('menu')
 // Drive a full run, keeping normal rendering and the player's real trajectory at each landmark.
 await open(0)
 await p.evaluate(()=>filoTest.freeze(true))
 const point=async (d,label,pov=false)=>{
  const current=await p.evaluate(d=>{
   const {c,s}=filoTest.state
   for(let n=0;s.d<d&&n<30000&&!filoTest.state.fall;n++){
    const next=c.features[s.next]
    filoTest.advance(.025,{tuck:+(next?.kind==='log'&&next.d-s.d<25),grab:true})
   }
   return {d:s.d,mode:filoTest.state.mode,rail:s.rail,grip:s.grip,air:s.air}
  },d)
  assert.ok(current.d>=d,'Recorrido interrumpido antes de '+d)
  if(label==='11')assert.ok(current.rail)
  if(label==='13')assert.ok(current.grip>.75&&current.air>1)
  if(current.mode!==Number(pov))await click('angle')
  await snap(label)
 }
 await point(915,'10',true)
 await point(1573,'11')
 await point(1672,'12',true)
 await point(1685,'13')
 await point(3429,'16')
 await point(4785,'18')
 await advance(9)
 await p.evaluate(()=>filoTest.freeze(false))
 await check('end');await snap('20')
 await p.evaluate(()=>Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true}))
 const summary=p.waitForEvent('download')
 await click('share')
 const image=await summary
 assert.equal(image.suggestedFilename(),'FILO-mi-bajada.png')
 assert.ok(fs.statSync(await image.path()).size>40000)
 await click('watch');await click('rate')
 assert.equal(await p.locator('#rate').innerText(),'0,25×')
 await p.locator('#seek').evaluate(e=>{e.value=+e.max*.165;e.dispatchEvent(new Event('input'))})
 assert.ok(await p.evaluate(()=>+document.getElementById('seek').value>0))
 await click('return');await click('menu')
 await p.setViewportSize({width:390,height:844})
 await snap('mobile-map');await click('next');await snap('mobile-shop');await click('ready')
 await p.setViewportSize({width:844,height:390})
 await click('manual');await check('hud');await snap('mobile-ride')
 await p.goto(url+'?normal')
 await p.waitForSelector('#begin')
 assert.equal(await p.evaluate(()=>typeof window.filoTest),'undefined')
 await click('begin');await click('next');await click('ready');await click('manual')
 await p.waitForFunction(()=>Number(document.querySelector('#speed').firstElementChild.textContent)>0)
 await p.keyboard.press('Escape')
 assert.equal(await p.locator('#pausePage').isVisible(),true)
 assert.deepEqual(errors,[])
 console.log('FILO OK',offline?'offline':'web')
}finally{await b.close();server.close()}
