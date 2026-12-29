// Repetir el cálculo con pasos de pantalla distintos usando el armado offline.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {testShortBalls} from './test-tenis-cortas.mjs'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:540},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,400)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-500))})
 page.setDefaultTimeout(120000)
 await page.addInitScript(()=>{
  let seed=19
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 })
 await page.goto(pathToFileURL(resolve(process.argv[2]||'Tenis-Offline.html')).href+'#qa')
 await page.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
 const result=await page.evaluate(async()=>{
  const t=__tenis,{S,ball}=t,dt=1/240
  t.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  Object.assign(S,{mode:'single',voice:false,replays:false,wind:'sin',input:'mouse',assist:false})
  t.startMatch()
  let max=0,n=0
  for(const surface of ['arcilla','duro','pasto']){
   S.surface=surface
   for(const side of [-1,1])for(const top of [-150,25,270])for(const tx of [-2.7,0,2.7]){
    const sol=t.solveShot(-1.1,1.18,side*11.5,tx,-side*9.4,19,top,52,.28)
    const b={x:-1.1,y:1.18,z:side*11.5,vx:sol.vx,vy:sol.vy,vz:sol.vz,wx:sol.w.x,wy:sol.w.y,wz:sol.w.z}
    let ev=0
    for(let i=0;i<1440&&!ev;i++)ev=t._t.stepB(b,dt)
    if(ev!==1)throw Error('Evento no esperado '+ev)
    max=Math.max(max,Math.hypot(b.x-tx,b.z+side*9.4));n++
   }
  }
  // Sin rival activo, seguir la misma pelota a través de un bote. Medir la
  // rotación relativa desde el principio de cada toma para excluir la pose inicial.
  const drops=[]
  for(const side of [-1,1])for(const depth of [2.2,3.6])for(const start of [6,9,12.22]){
   const s=t.solveShot(-2.9,.87,-start*side,1.72,side*depth,7.6,-230,12,.3,true)
   const b={x:-2.9,y:.87,z:-start*side,vx:s.vx,vy:s.vy,vz:s.vz,wx:s.w.x,wy:s.w.y,wz:s.w.z}
   let peak=b.y,ev=0,i=0
   while(!ev&&i++<720){ev=t._t.stepB(b,dt);peak=Math.max(peak,b.y)}
   drops.push({ev,start,depth,peak,error:Math.hypot(b.x-1.72,b.z-depth*side),flight:i*dt})
  }
  const frames=[]
  for(const fps of [30,60,90,120,144]){
   S.surface='arcilla';S.wind='sin';t.startMatch()
   Object.assign(S,{phase:'point',timer:5,gt:0})
   Object.assign(ball,{live:true,rolling:false,x:.3,y:1.16,z:2.3,vx:3,vy:-6,vz:16,wx:246,wy:-43,wz:28})
   const model=t.scene.children.find(o=>o.children.some(c=>c.isMesh&&c.geometry.parameters?.radius===.0335&&c.geometry.parameters.widthSegments===48))
   const rotation=()=>model.quaternion.clone().multiply(model.children[0].quaternion)
   const start=rotation(),before=t.predictPath(1.8).filter(p=>p.event===1)[0]
   t.tick(fps/2,1/fps)
   const q=rotation().multiply(start.invert())
   frames.push({fps,p:[ball.x,ball.y,ball.z],q:q.toArray(),first:[before.t,before.x,before.z]})
  }
  return {n,max,frames,drops}
 })
 console.log('Objetivos',result.n,'error máximo en metros',result.max)
 assert.equal(result.n,54);assert.ok(result.max<.035)
 for(const d of result.drops)assert.ok(d.ev===1&&d.error<.035&&d.peak<4.5&&d.flight<2,JSON.stringify(d))
 console.log('Dejadas',result.drops.length,'altura máxima',Math.max(...result.drops.map(q=>q.peak)))
 const reference=result.frames[0]
 for(const f of result.frames){
  assert.deepEqual(f.p,reference.p)
  assert.deepEqual(f.first,reference.first)
  const dot=Math.abs(reference.q.reduce((sum,n,i)=>sum+n*f.q[i],0))
  assert.ok(Math.abs(1-dot)<1e-10,JSON.stringify(f))
 }
 console.log('Giro y posición a 30/60/90/120/144 Hz OK',reference.p)
 await testShortBalls(page)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
