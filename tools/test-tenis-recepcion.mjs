// Chrome aislado. Pasar un armado de Tenis-Offline.html, opcionalmente --base o --reduce.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const base=process.argv.includes('--base'),reduced=process.argv.includes('--reduce')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540},offline:true,reducedMotion:reduced?'reduce':'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-250))})
 await p.addInitScript(()=>{
  let seed=147
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  navigator.mediaDevices.getUserMedia=()=>{throw Error('No se habilita la cámara')}
 })
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Tenis-Offline.html')).href+'#qa',{timeout:120000})
 await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'),null,{timeout:120000})
 await p.evaluate(async()=>{
  __tenis.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 })
 const capture=async(label)=>{if(process.env.TENIS_PREFIX)await p.screenshot({path:process.env.TENIS_PREFIX+'-'+label+'.jpg'})}
 const live=await p.evaluate(()=>{
  const t=__tenis,{S,ball}=t
  S.voice=false;S.wind='sin';t.startMatch()
  // El objetivo de esta primera jugada es devolver desde la línea de fondo.
  // La dejada no llega a ese plano. Ejercitarla aparte con la misma semilla.
  const opponent=t.players.find(q=>q.cpu)
  opponent.dc={...opponent.dc,drop:0}
  let seed=1
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  t.tick(90)
  const hits=[]
  window.sample=()=>[S.radarSpeed,document.querySelector('#radV').textContent,document.querySelector('#radar').classList.contains('hide')]
  for(let i=0;i<600;i++){
   if(i===0||i===125)S.wantHit=0
   const prev=S.rally
   t.tick(1,1/240)
   if(S.rally>prev)hits.push({at:S.gt,display:sample(),speed:Math.round(Math.hypot(ball.vx,ball.vy,ball.vz)*3.6)})
   if(S.rally===2||S.phase==='point')break
  }
  // tick avanzó el reloj del juego más rápido que el de pared.
  window.syncFrame=()=>{S.paused=true;t.frame(performance.now()+S.gt*1000+1000)}
  syncFrame()
  return hits
 })
 console.log('Lecturas al contacto',live)
 await capture('contacto')
 assert.equal(live.length,2)
 for(const hit of live){assert.ok(hit.speed>1);assert.deepEqual(hit.display,[String(hit.speed),String(hit.speed),false])}
 const aimed=await p.evaluate(base=>{
  const t=__tenis,{S,ball,mouse}=t
  const r=document.querySelector('#returnAim')
  if(!base&&(!r||r.classList.contains('hide')))return null
  const target=t.predictPath(3).find(q=>q.z>=t._t.humans[0].plane)
  mouse.x=base?innerWidth*(.5+target.x/8.23):parseFloat(r.style.left)
  mouse.y=base?innerHeight*(2.4-target.y)/2.2:parseFloat(r.style.top)
  const x=8.23*(mouse.x/innerWidth-.5),y=2.4-2.2*mouse.y/innerHeight
  const delta=Math.hypot(x-target.x,y-target.y)
  S.paused=false
  for(let i=0;i<160&&S.rally===2&&S.phase==='rally';i++)t.tick(1,1/60)
  syncFrame()
  return {delta,x,y,lead:target.t,returned:S.rally===3,hidden:r?.classList.contains('hide'),display:sample(),side:ball.lastSide}
 },base)
 console.log(base?'Devolución por predicción':'Devolución automática con puntero dirigido al aro',aimed)
 await capture('respuesta')
 const replay=await p.evaluate(()=>{
  const t=__tenis,{S}=t
  S.paused=false
  // Final de punto controlado para forzar la misma repetición en las dos versiones.
  t._t.endPoint(1,'dbl',{close:{x:0,z:0}})
  S.next()
  const frames=[sample()]
  for(let i=0;i<900&&S.phase==='replay';i++){
   t.tick(1)
   if(frames.at(-1)[0]!==S.radarSpeed)frames.push(sample())
   if(S.radarSpeed!=='0'&&frames.length>1)break
  }
  syncFrame()
  return frames
 })
 await capture('repeticion')
 const rest=await p.evaluate(()=>{
  const t=__tenis,{S}=t
  const result=[]
  for(let i=0;i<900&&S.phase==='replay';i++){
   t.tick(1)
   if(result.at(-1)?.[0]!==S.radarSpeed)result.push(sample())
  }
  return result
 })
 const timeline=replay.concat(rest).filter((v,i,arr)=>v[0]!==arr[i-1]?.[0])
 console.log('Repetición',timeline)
 if(!base){
  assert.ok(aimed&&aimed.delta<.12&&aimed.returned&&aimed.hidden&&aimed.side===1&&aimed.lead>.45)
  assert.deepEqual(timeline,[['0','—',true],...live.map(e=>e.display),aimed.display])
  const short=await p.evaluate(()=>{
   const t=__tenis,{S,ball}=t
   S.paused=false;t.startMatch()
   let seed=1
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   t.tick(90)
   for(let i=0;i<600&&S.rally<2;i++){
    if(i===0||i===125)S.wantHit=0
    t.tick(1,1/240)
   }
   const path=t.predictPath(4.8)
   const peak=Math.max(...path.map(q=>q.y))
   const events=path.filter(p=>p.event).map(p=>[p.event,p.t,p.z])
   return {type:ball.hitter.strike.type,peak,events}
  })
  console.log('Respuesta corta desde el fondo',short)
  assert.equal(short.type,'drop')
  assert.ok(short.peak<4.5&&short.events.length>=2)
  assert.ok(short.events.every(([event])=>event===1))
  assert.ok(short.events[0][1]<2&&short.events[0][2]>0&&short.events[0][2]<5)
 }
 const turn=await p.evaluate(()=>{
  const t=__tenis,{S,ball}=t
  t.startMatch();t.tick(90)
  const h=t._t.humans[0],cam=t.camP[0],prev=cam.quaternion.clone()
  // Se mide rotación por paso de simulación, no FPS. Se omite el dibujo.
  t.renderer.render=(_,c)=>c.updateMatrixWorld()
  Object.assign(S,{phase:'rally',paused:true,shake:0,gfx:'bajo'})
  let clock=performance.now(),maximum=0,n=0,off=0,prompts=0,masked=0
  for(const side of [-1,1])for(const speed of [18,29]){
   S.snap=2
   Object.assign(ball,{x:h.x+side*2,y:1.8,z:h.z-15,live:true,lastSide:-1,netHit:false,bounces:0,serve:false,vz:speed,vx:side*speed/10,vy:1,wx:0,wy:0,wz:0})
   ball.pstamp++
   for(let i=0;i<=15*60/speed;i++){
    prev.copy(cam.quaternion)
    const progress=i*speed/60
    ball.x=h.x+side*(2+progress/10);ball.y=1.8-progress*.04;ball.z=h.z-15+progress
    S.gt+=1/60;t.frame(clock+=1000/60)
    const e=document.querySelector('#returnAim')
    if(e&&!e.classList.contains('hide')){prompts++;if(e.style.maskImage)masked++}
    if(i>0){
     maximum=Math.max(maximum,cam.quaternion.angleTo(prev)*60*180/Math.PI)
     if(!document.querySelector('.ballEdge').classList.contains('hide'))off++
     n++
    }
   }
  }
  S.assist=false;t.frame(clock+=1000/60)
  return {maximum,n,off,prompts,masked,hidden:!document.querySelector('#returnAim:not(.hide),.ballEdge:not(.hide)')}
 })
 console.log('Giro máximo en grados/s y cuadros simulados',turn)
 if(!base){assert.ok(turn.maximum<=(reduced?37:81)&&turn.prompts>0&&turn.hidden)}
 assert.deepEqual(errors,[])
}finally{await browser.close()}
