import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {seed,dt,step,start,frame,sweep,envelope,path,eye,grade,routes,retry} from '../src/rasante/flight.mjs'
import {measure,Wings} from '../src/rasante/pose.mjs'
import {run,controls} from './rasante-flight.mjs'

const out='qa/rasante/'
fs.mkdirSync(out,{recursive:true})
function landmarks(deg,reach=1,other=reach){
 const a=deg*Math.PI/180,points=[]
 for(const [i,r] of [[11,-1],[12,1],[15,-1-2*reach],[16,1+2*other]]){
  points[i]={x:.5-.106*r*Math.cos(a),y:.5+.106*r*Math.sin(a)*16/9,visibility:1}
 }
 return points
}
const pose=new Wings()
let t=0
function hold(a,r=1,r2=r,n=34){
 for(let i=0;i<n;i++)pose.feed(measure(landmarks(a,r,r2)),t+=33)
 return pose.take(t)
}
hold(0);hold(-20);hold(18)
assert.equal(pose.stage,3)
assert(hold(0).ready)
for(const a of [-25,25,-25]){
 const p=hold(a,.83)
 assert(p.dive<1e-6);assert(Math.sign(p.turn)===Math.sign(a))
 assert(hold(a,.14).dive>.96)
 assert(hold(a,.03,1).dive<.01)
}
const occult=landmarks(17);occult[15].visibility=.1
for(let j=0;j<3;j++)pose.feed(measure(occult),t+=33)
assert(pose.take(t).turn>0);assert(pose.take(t).dive<1e-6)
assert(pose.take(t+700).lost);assert(hold(0).ready)
assert.equal(measure([]),null)
assert.equal(hold(0,1,1).turn<.001,true)
assert(Math.abs(measure(landmarks(18)).angle*180/Math.PI-18)<.001)
// Simulate small shoulder movements with no hands visible.
const easy=new Wings()
for(const angle of [0,-8,8,0]){
 const pts=landmarks(angle)
 pts[15]=pts[16]=null
 for(let j=0;j<31;j++)easy.feed(measure(pts),t+=33,true)
}
assert(easy.take(t).ready)
for(const angle of [9,-9]){
 const tilt=measure(landmarks(angle))
 for(let j=0;j<8;j++)easy.feed(tilt,t+=33,true)
 assert.equal(Math.sign(easy.turn),Math.sign(angle));assert.equal(easy.dive,0)
}
const edge=(x,y,s)=>Math.abs(s-.498)
assert(sweep([[0,0,0,.077]],[[0,0,1,.077]],edge)<0)
assert(Math.abs(sweep([[0,0,0,.077]],[[0,0,1,.077]],()=>.277)-.2)<1e-6)
const flat=start('ice')
const rightWing=envelope(flat).at(-1)
assert(rightWing[0]>.9)
const contact=(x,y,s)=>rightWing[0]+.05-x
assert(sweep(envelope(flat),envelope(flat),contact)<0)
let f=start('ice')
for(let n=0;n<1600&&!f.reset;n++)step(f,{})
assert.equal(f.crashes,1)
assert(f.bestAt<f.ticks-55)
assert.equal(f.checkpoint,1470)
for(let i=0;i<75;i++)step(f,{})
assert.equal(f.s,1470);assert.equal(f.penalty,2)
for(let i=0;i<1700&&!f.done;i++)step(f,controls(f.s))
assert(f.done&&f.crashes===1)
for(const id of Object.keys(routes)){
 for(const outside of [true,false]){
  const {f,frames,inputs}=run(id,outside)
  assert(f.done&&f.crashes===0&&f.arc===(outside?'Exterior':'Arco'))
  assert(f.best>.15&&f.best<.33)
  const copy=start(id)
  for(const [k,input] of inputs.entries()){
   step(copy,input)
   if(!(k%47))assert.deepEqual(frame(copy),frames[k+1])
  }
  assert.deepEqual(copy,f)
  console.log(id,f.arc,f.t.toFixed(2)+' s',f.best.toFixed(3)+' m',f.crashes+' choques')
 }
}
for(const [id,r] of Object.entries(routes))for(const checkpoint of r.steps){
 const x=start(id);x.checkpoint=checkpoint;retry(x)
 for(let k=0;k<54;k++)step(x,{})
 assert(!x.reset,'Punto de control inseguro '+checkpoint)
}
const logPath='informes/rasante/teclas.json'
if(fs.existsSync(logPath)){
 const log=JSON.parse(fs.readFileSync(logPath))
 const expected=JSON.parse(fs.readFileSync('informes/rasante/vuelo-rsi5.json'))
 assert.equal(log.seed,seed);assert.equal(log.dt,dt)
 const f=start(log.initial.id)
 assert.deepEqual(JSON.parse(JSON.stringify(f)),expected.initial)
 assert.deepEqual({...expected.initial,gap:log.initial.gap},log.initial)
 assert(Math.abs(f.gap-log.initial.gap)<.005)
 for(const [turn,dive] of log.inputs)step(f,{turn,dive})
 assert.equal(f.crashes,0);assert(f.done)
 assert.equal(f.ticks+1,expected.frames)
 assert.equal(f.arc,log.f.arc)
 assert(Math.abs(f.t-log.f.t)<.05&&Math.abs(f.best-log.f.best)<.05)
 for(const metric of ['x','y','s','speed','t','best','roll','pitch','yaw'])assert(Math.abs(f[metric]-expected.f[metric])<1e-7,metric)
 console.log('Clip · '+log.inputs.length+' entradas reproducidas')
}
if(process.argv.includes('--physics'))process.exit()
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const failures=[]
try{
 for(const [i,file] of ['docs/Rasante.html','Rasante-Offline.html'].entries()){
  if(!fs.existsSync(file))continue
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>failures.push(e.message))
  p.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,260))})
  p.on('request',req=>{if(/^https?:/.test(req.url()))failures.push(req.url())})
  await p.context().setOffline(true)
  await p.addInitScript(()=>{window.requested=0;navigator.mediaDevices.getUserMedia=async()=>{window.requested++;throw new DOMException('denied','NotAllowedError')}})
  const click=k=>p.click('[data-do="'+k+'"]',{timeout:6000})
  const phase=s=>p.waitForFunction(s=>__flight.current.state===s,s,{timeout:s==='finish'?20000:10000})
  const shot=async name=>p.screenshot({path:out+name+'.jpg',quality:94})
  await p.goto(pathToFileURL(file).href+'?qa=1')
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.evaluate(()=>requested),0)
  await click('camera');await phase('home')
  assert.equal(await p.evaluate(()=>requested),1)
  await click('sound');await click('ice');await click('keys');await phase('ready')
  await p.keyboard.press('Space');await phase('flight')
  await p.keyboard.press('e')
  await p.waitForSelector('#rec:visible');await p.waitForTimeout(560)
  await p.keyboard.down('ArrowRight');await p.waitForFunction(()=>__flight.current.f.x>.14,null,{timeout:9000});await p.keyboard.up('ArrowRight')
  await p.keyboard.press('p');await phase('paused')
  await p.waitForSelector('.download')
  assert(await p.evaluate(async()=>(await (await fetch(document.querySelector('.download').href)).blob()).size>1000))
  const frozen=await p.evaluate(()=>__flight.current.f)
  assert(frozen.x>0)
  await click('mode');await p.waitForTimeout(100)
  assert.deepEqual(await p.evaluate(()=>__flight.current.f),frozen)
  await click('resume');await p.keyboard.press('h')
  assert(await p.isHidden('#ui'));await p.keyboard.press('h')
  await p.keyboard.press('r');await p.keyboard.press('p')
  assert.equal(await p.evaluate(()=>__flight.current.f.penalty),2)
  await click('home');await click('valley');await click('keys');await phase('ready')
  const delta=await p.evaluate(()=>{
   const {current:{view},start,step}=__flight
   const f=start('ice')
   while(f.s<1652)step(f,{turn:f.s>1574&&f.s<1622?1:0})
   const before=JSON.stringify(f),pts=[]
   for(const mode of ['chase','pov','chase']){
    view.render(f,mode)
    const p=view.cam.position.clone().set(620,f.y+1200,-9000).project(view.cam)
    pts.push([p.x,p.y])
   }
   if(JSON.stringify(f)!==before)throw Error('C altera la trayectoria')
   return Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1])
  })
  assert(delta<.004);console.log(file,'desplazamiento normalizado',delta)
  await p.keyboard.press('Space')
  await p.waitForTimeout(320)
  await p.keyboard.press('p')
  await p.evaluate(()=>{
   const g=__flight,f=g.current.f
   while(f.s<3996&&f.t<95){
    const s=f.s
    g.step(f,{turn:+(s>1574&&s<1622)-(s>1720&&s<1762)+(s>3040&&s<3086)-(s>3210&&s<3259),dive:+(s>1860&&s<1870)})
    g.current.history.push(g.frame(f))
   }
   if(f.s<3996||f.crashes)throw Error('No completó la bajada')
   g.fly()
  })
  await phase('pull');await click('openChute');await phase('canopy');await phase('finish')
  if(!i){
   await p.evaluate(()=>Promise.all(document.querySelector('main').getAnimations().map(a=>a.finished)))
   await shot('resultado')
  }
  await click('replay');await phase('replay')
  await click('play');await click('rate');await click('mode')
  await p.locator('#seek').fill('1200')
  await p.waitForFunction(()=>document.querySelector('#seek').value==='1200')
  assert.equal(await p.innerText('[data-do="rate"]'),'0,5×')
  await click('end');await click('home')
  await p.setViewportSize({width:390,height:844})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.close()
 }
 assert.deepEqual(failures,[])
 console.log('OK · pose, rutas, colisión, permiso, teclado, cámaras, repetición y menú')
}finally{await browser.close()}
