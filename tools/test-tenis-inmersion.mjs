// Chrome aislado. Opcionalmente pasar un armado portátil como primer argumento.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540},offline:true,reducedMotion:'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,300)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 p.setDefaultTimeout(120000)
 await p.addInitScript(()=>{
  let seed=147
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  navigator.mediaDevices.getUserMedia=()=>Promise.reject(new Error('Sin webcam'))
 })
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Tenis-Offline.html')).href+'#qa')
 await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
 await p.evaluate(async()=>{
  __tenis.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 })
 const trail=async n=>p.evaluate(n=>document.querySelector('.seg[data-k="trail"] button[data-v="'+n+'"]').click(),n)
 await trail(0)
 assert.equal(await p.evaluate(()=>__tenis.S.trail),false)
 await trail(1)
 const hit=await p.evaluate(()=>{
  const t=__tenis,{S,ball}=t
  S.voice=false;S.wind='sin';t.startMatch();t.tick(90)
  S.wantHit=0;t.tick(124,1/240)
  S.wantHit=0;t.tick(1,0);t.tick(14,1/240)
  const expected=Math.round(Math.hypot(ball.vx,ball.vy,ball.vz)*3.6)
  return [S.input,S.phase,S.radarSpeed,document.querySelector('#radV').textContent,expected]
 })
 console.log('Saque',hit)
 assert.equal(hit[0],'mouse')
 assert.equal(hit[1],'rally')
 assert.ok(+hit[2]>40&&hit[2]===hit[3]&&Math.abs(+hit[2]-hit[4])<=1)
 const trace=await p.evaluate(()=>{
  const t=__tenis,h=t._t.humans[0],r=h.trail
  for(let i=0;i<9;i++){
   t.mouse.x=320+35*i
   t.tick(1)
   h.vxNow=9
   t._t.drawPlayer(h,1/60)
  }
  const {pos:a}=r
  return [r.o.visible,r.hist.length,Math.hypot(a[0]-a[3],a[1]-a[4],a[2]-a[5]),Math.max(...r.al)]
 })
 console.log('Estela',trace)
 assert.ok(trace[0]&&trace[1]<=5&&trace[2]<.035&&trace[3]<.161)
 await trail(0)
 const edge=async(x,y,z)=>p.evaluate(([x,y,z])=>{
  const t=__tenis,h=t._t.humans[0]
  Object.assign(t.ball,{x:h.x+x,y,z:h.z-z,live:true,lastSide:-h.side,netHit:false,bounces:1,vz:15})
  t.S.snap=2;t.S.paused=true;t.frame(performance.now());t.S.paused=false
  const e=document.querySelector('.ballEdge')
  return [!e.classList.contains('hide'),parseFloat(e.style.left),parseFloat(e.style.top),h.trail.o.visible]
 },[x,y,z])
 const center=await edge(0,1.3,5),left=await edge(-3.5,1.2,.4),right=await edge(3.5,1.2,.4)
 console.log('Devolución simulada',center,left,right)
 assert.ok(!center[0]&&!center[3]&&left[0]&&left[1]<40&&right[0]&&right[1]>920)
 if(process.env.TENIS_CAPTURE)await p.screenshot({path:process.env.TENIS_CAPTURE})
 const back=await edge(0,1.7,-2)
 assert.ok(back[0]&&back[2]>270)
 await p.evaluate(()=>__tenis.S.assist=false)
 assert.equal((await edge(-3.5,1.2,.4))[0],false)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
