import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {run} from './rasante-flight.mjs'
import {rating,rankRun,challenges} from '../src/rasante/precision.mjs'
import {eventPair} from '../src/rasante/turns.mjs'
import {newCanopy,steer,finalTick,underCanopy} from '../src/rasante/parachute.mjs'
import {dt} from '../src/rasante/flight.mjs'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/rsi13/'
const {f}=run('ice')
for(const [m,r] of [[0,1],[80,2],[130,3]])assert.equal(rating(f,m),r)
assert.equal(challenges(null).finish({...f,penalty:2},300).best,0)
assert.equal(rankRun({...f,penalty:2},90).score,60)
const pair=eventPair(2)
pair.submit(f,80);pair.advance();pair.submit(f,80);assert.equal(pair.title(),'Empate')
pair.submit({...f,t:f.t-.38},80);assert.equal(pair.title(),'Ganó Cóndor')
const runs=[]
for(const hz of [30,60,120]){
 const c=newCanopy()
 for(let t=0;c.ticks<finalTick;t++)for(let k=0;k<120/hz;k++)
  steer(c,t/hz<3?.55:-.12,+(t/hz>=2))
 runs.push(c)
}
assert.deepEqual(runs[0],runs[1]);assert.deepEqual(runs[1],runs[2])
const glide=newCanopy()
for(let i=0;i<finalTick;i++)steer(glide,0)
const final=c=>underCanopy(f,finalTick*dt,c)
assert(final(runs[0]).y>final(glide).y+5&&final(runs[0]).speed<7)
console.log('Frenado a 30/60/120 Hz',final(runs[0]).speed,final(glide).speed)
const b=await chromium.launch({channel:'chrome'})
try{
 const errors=[]
 for(const tag of ['A','B']){
  const p=await b.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'&&m.text()!=='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')errors.push(m.text().slice(-300))})
  await p.addInitScript(src=>{
   navigator.mediaDevices.getUserMedia=async()=>{
    const image=new Image();image.src=src;await image.decode()
    const c=document.createElement('canvas');c.width=640;c.height=360
    const g=c.getContext('2d');g.setTransform(-1,0,0,1,640,0)
    const feed=c.captureStream(30)
    window.stream=feed
    const i=setInterval(()=>feed.active?g.drawImage(image,0,0):clearInterval(i),33)
    return feed
   }
  },'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/neutral.jpg','base64'))
  const state=s=>p.waitForFunction(s=>__flight.current.state===s,s,{timeout:30000})
  const click=k=>p.click('[data-do="'+k+'"]')
  const shot=k=>p.screenshot({path:dir+tag+'-'+k+'.jpg',quality:94,animations:'disabled'})
  const fit=async name=>{
   for(const [width,height] of [[390,844],[844,390],[1280,720]]){
    await p.setViewportSize({width,height})
    await shot(name+'-'+width)
    const bad=await p.evaluate(()=>[...document.querySelectorAll('main button')].filter(b=>{
     const r=b.getBoundingClientRect()
     return r.x<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1
    }).map(x=>x.innerText))
    if(name!=='wardrobe')assert.deepEqual(bad,[],name+width+' '+bad)
   }
  }
  await p.goto(pathToFileURL(tag==='A'?dir+'base.html':'Rasante-Offline.html').href+'?qa=1')
  await p.evaluate(()=>document.fonts.ready)
  if(tag==='B')await fit('home')
  await shot('menu')
  await click('camera');await state('calibrate')
  await p.waitForFunction(()=>__flight.current.pose.hold>0||__flight.current.pose.stage===1)
  await shot('calibration')
  await p.keyboard.press('Escape');await state('home')
  assert(await p.evaluate(()=>!stream.active))
  await click('ice')
  if(tag==='B'){
   await click('pilots');await fit('wardrobe')
   await click('color1');await click('pair');await shot('duel')
  }
  for(let i=0;i<(tag==='A'?1:2);i++){
   await click('keys');await state('ready');await shot('start'+i)
   await p.keyboard.press('Space')
   await p.evaluate(reverse=>{
    let last=''
    const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
    function control(){
     const {state,f}=__flight.current
     if(state!=='flight')return
     const right=reverse?'ArrowLeft':'ArrowRight',left=reverse?'ArrowRight':'ArrowLeft'
     const code=f.s>1574&&f.s<1622?right:f.s>1720&&f.s<1762?left:''
     if(code!==last){if(last)key(last,false);if(code)key(code,true);last=code}
     requestAnimationFrame(control)
    }
    control()
   },!!i)
   await state('pull')
   const result=await p.evaluate(()=>__flight.current.f)
   assert.equal(result.crashes,0)
   console.log(tag,i,result.arc,result.t)
   await p.keyboard.press('Space');await state('canopy')
   if(tag==='B'){
    await p.keyboard.down('ArrowDown')
    await p.waitForFunction(()=>__flight.current.sail.brake>.93)
    await shot('brake'+i);await p.keyboard.up('ArrowDown')
   }
   await state('finish')
   await shot('finish'+i)
   await click('replay')
   await p.evaluate(()=>{const g=__flight.current;g.replay.running=false;g.replay.at=g.history.findIndex(f=>f.s>=1915)})
   await p.waitForTimeout(150);await shot('replay');await click('end')
   if(tag==='B'){
    assert.equal(await p.locator('.standings b').count(),i+1)
    assert(parseInt(await p.locator('.standings b').last().innerText())>100)
    await fit('result'+i)
    await click('advance')
   }
  }
  if(tag==='B'){
   assert.equal(await p.locator('.standings b').count(),0)
   const keys=await p.evaluate(()=>Object.keys(localStorage))
   for(const i of [1,2])assert(keys.some(k=>k.startsWith('rasante-local-'+i)))
   assert(!keys.some(k=>k.startsWith('rasante-1-')))
  }
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('OK · calibración, duelo, alternancia, trajes, freno, repetición, revancha y persistencia')
}finally{await b.close()}
