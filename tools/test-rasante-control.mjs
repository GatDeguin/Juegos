import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {measure,Wings} from '../src/rasante/pose.mjs'
import {dt} from '../src/rasante/flight.mjs'
import {steer,newCanopy,finalTick,gliding,sailSample,underCanopy} from '../src/rasante/parachute.mjs'
import {run} from './rasante-flight.mjs'

// Synthetic MediaPipe pose coordinates. No image of a person enters the test.
function points(tilt=0,look=0,arm=0){
 const a=Array.from({length:21},()=>({x:.5,y:.5,visibility:0}))
 const at=(x,y)=>({x,y,visibility:.98})
 for(const j of [-1,1]){
  const k=j>0?1:0
  a[11+k]=at(.5-.12*j,.5+.21*tilt*j)
  a[13+k]=at(.5-.22*j,.51+.28*tilt*j)
  a[15+k]=at(.5-.32*j,.5+.34*tilt*j)
  if(arm===j)a[15+k]=at(.5-.12*j,.495+.21*tilt*j)
  a[k?5:2]=at(.5-.021*j-look*.049,.29)
 }
 a[0]=at(.5-look*.067,.34)
 return a
}
const wings=new Wings()
let time=0
function hold(p,n=33){
 for(let i=0;i<n;i++)wings.feed(measure(p),time+=33)
 return wings.take(time)
}
for(const x of [0,-.22,.22,0])hold(points(x))
assert(wings.stage===3)
for(const sign of [-1,1]){
 const p=hold(points(0,sign))
 assert(Math.abs(p.turn)<.001&&p.dive===0&&p.gaze.x*sign>.53&&p.gaze.yaw*sign>.51)
 assert.equal(Math.abs(wings.take(time+400).gaze.yaw),0)
 const wrist=points(0,0,sign)
 assert.equal(hold(wrist,1).pull,0)
 assert.equal(hold(wrist,6).pull,1)
 assert.equal(wings.take(time+220).pull,0)
 wrist[sign>0?16:15].visibility=.01
 assert.equal(hold(wrist).pull,0)
 const cross=points()
 cross[sign>0?16:15]={...cross[sign>0?11:12]}
 assert.equal(hold(cross).pull,1)
 assert.equal(hold(points()).pull,0)
}
const dropped=points()
dropped[0].visibility=0
assert.equal(measure(dropped).head,null)
assert.equal(hold(dropped).pull,0)
const {frames,f}=run('valley')
assert.equal(gliding,7)
assert.equal(finalTick,972)
const path=[]
for(const a of [-1,0,1]){
 const c=newCanopy(),states=[{...c}]
 for(let i=0;i<finalTick;i++){steer(c,a);states.push({...c})}
 const frozen={...c};steer(c,1);assert.deepEqual(c,frozen)
 const finish=underCanopy(f,finalTick*dt,c)
 assert(Math.sign(c.heading)===a&&Math.sign(c.bank)===a)
 assert.equal(sailSample(states,100.5).x,(states[100].x+states[101].x)/2)
 path.push(finish.x)
}
assert(path[0]<path[1]-8&&path[2]>path[1]+8)
console.log('Gesto bilateral, pérdida, mirada sin giro y trayectoria de la vela',path)
if(process.argv.includes('--unit'))process.exit(0)
const dir=process.env.RASANTE_FRAMES||'qa/rasante/pilotage/'
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const phase=s=>p.waitForFunction(s=>__flight.current.state===s,s,{timeout:22000})
 const clearScreen=async()=>assert(await p.evaluate(()=>
  document.body.dataset.state==='canopy'&&!document.querySelector('main').childElementCount&&
  document.querySelector('#ui').hidden&&document.querySelector('aside').hidden&&
  getComputedStyle(document.querySelector('#toast')).display==='none'&&
  getComputedStyle(document.querySelector('#light')).opacity==='0'))
 const shot=name=>p.screenshot({path:dir+name+'.jpg',quality:94})
 await p.addInitScript(poses=>{
  const c=document.createElement('canvas');c.width=640;c.height=360
  const g=c.getContext('2d');g.fillStyle='#1a2d42'
  navigator.mediaDevices.getUserMedia=async()=>{
   const stream=c.captureStream(30);window.testFeed=stream
   const timer=setInterval(()=>stream.active?g.fillRect(0,0,640,360):clearInterval(timer),33)
   return stream
  }
  window.sim='straight'
  window.Worker=class {
   postMessage({image,time}){
    if(!image){queueMicrotask(()=>this.onmessage({data:{ready:true}}));return}
    image.close()
    const stage=window.__flight.current.pose.stage
    const points=poses[stage===1?'left':stage===2?'right':window.sim]
    setTimeout(()=>this.onmessage({data:{points,time}}),3)
   }
   terminate(){}
  }
 },{straight:points(),left:points(-.22),right:points(.22),look:points(0,1),pull:points(0,0,-1)})
 await p.goto(pathToFileURL('Rasante-Offline.html').href+'?qa=1')
 await p.click('[data-do=ice]');await p.click('[data-do=camera]')
 await phase('flight')
 await p.evaluate(()=>window.sim='look')
 await p.waitForFunction(()=>__flight.read().gaze.x>.56)
 assert(await p.evaluate(()=>Math.abs(__flight.current.f.x)<.001))
 await p.keyboard.press('p');await phase('paused')
 await p.click('[data-do=look]');assert(!await p.evaluate(()=>__flight.current.tracking))
 await p.click('[data-do=look]')
 // Use one physical state for both views. Changing the ray origin differentiates
 // real parallax from a pan or a FOV change. Camera movement cannot turn the suit.
 const evidence=await p.evaluate(f=>{
  const {view}=__flight.current,gaze=__flight.read().gaze,info=[]
  const saved=JSON.stringify(f)
  for(const m of ['chase','pov']){
   view.render(f,m)
   const origin=view.cam.position.clone(),q=view.cam.quaternion.clone(),lens=view.cam.fov
   view.render(f,m,false,0,{gaze})
   info.push({camera:m,travel:view.cam.position.distanceTo(origin),rotation:view.cam.quaternion.angleTo(q),fixed:lens===view.cam.fov})
   if(JSON.stringify(f)!==saved)throw Error('La mirada alteró el vuelo')
  }
  return info
 },frames.find(v=>v.s>=1652))
 console.table(evidence)
 assert(evidence.every(v=>v.travel>.07&&v.rotation>.07&&v.fixed))
 // Jump only over the middle of the race. Approach the line with controls held neutral.
 await p.evaluate(tail=>{
  window.sim='straight'
  const g=__flight,{f,history,inputs}=g.current
  Object.assign(f,tail.f)
  history.length=0
  for(const p of tail.frames)history.push(p)
  inputs.length=0
  g.fly()
 },run('ice'))
 await phase('pull')
 await p.waitForTimeout(550)
 assert.equal(await p.evaluate(()=>__flight.current.state),'pull')
 await shot('pull-cam')
 await p.evaluate(()=>window.sim='pull')
 await phase('canopy')
 await p.evaluate(()=>window.sim='right')
 await p.waitForFunction(()=>__flight.current.sail.ticks>146)
 await p.keyboard.press('p');await phase('paused')
 const tick=await p.evaluate(()=>__flight.current.sail.ticks)
 await p.waitForTimeout(210);assert.equal(tick,await p.evaluate(()=>__flight.current.sail.ticks))
 await p.click('[data-do=resume]');await phase('canopy')
 await p.keyboard.press('Space')
 assert.equal(await p.evaluate(()=>__flight.current.state),'canopy')
 await p.waitForFunction(()=>__flight.current.sail.ticks>262)
 await clearScreen()
 await shot('canopy-cam')
 await p.waitForFunction(()=>__flight.current.sail.ticks>780)
 await clearScreen()
 await shot('canopy-cam-late')
 await phase('finish')
 const stats=await p.evaluate(()=>({sail:__flight.current.sail,n:__flight.current.canopyFrames.length,ended:!testFeed.active}))
 assert(stats.sail.x>5&&stats.n===finalTick+1&&stats.ended)
 await p.click('[data-do=replay]')
 await p.locator('#seek').fill(await p.locator('#seek').getAttribute('max'))
 await p.waitForFunction(()=>document.querySelector('#where').textContent.includes('Paracaídas'))
 await shot('canopy-replay')
 await p.evaluate(async()=>{__flight.act('home');await __flight.prepare(false)})
 await phase('ready')
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(tail=>{
  const g=__flight
  Object.assign(g.current.f,tail);g.fly()
 },run('ice').f)
 await phase('pull');await shot('pull-mobile')
 await p.click('[data-do=openChute]');await phase('canopy')
 await p.mouse.move(215,405);await p.mouse.down();await p.mouse.move(70,408)
 await p.waitForFunction(()=>__flight.current.sail.ticks>225)
 await clearScreen()
 await shot('canopy-mobile')
 await p.mouse.up()
 assert.equal(await p.evaluate(()=>__flight.current.state),'canopy')
 await p.mouse.click(130,502);await phase('paused')
 await p.click('[data-do=resume]');await phase('canopy')
 await p.waitForFunction(()=>__flight.current.sail.ticks>792)
 await clearScreen()
 await shot('canopy-mobile-late')
 await phase('finish')
 assert(await p.evaluate(()=>__flight.current.sail.x< -3))
 assert.deepEqual(errors,[])
 fs.writeFileSync(dir+'controls.json',JSON.stringify({evidence,stats,path,build:createHash('sha256').update(fs.readFileSync('Rasante-Offline.html')).digest('hex')},null,2))
 console.log('Webcam simulada, mirada, apertura, pausa, repetición y arrastre móvil OK')
}finally{await b.close()}
