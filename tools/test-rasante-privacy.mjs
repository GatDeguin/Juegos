// Synthetic video track and deterministic landmark packets. No camera, no mic.
// The independent vision suite runs the actual detector on local generated poses.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {controls} from './rasante-flight.mjs'
const out=process.env.RASANTE_FRAMES||'qa/rasante/privacy'
fs.mkdirSync(out,{recursive:true})
const report=[]
const server=createServer((req,res)=>{
 if(new URL(req.url,'http://localhost').pathname==='/Rasante.html'){
  res.setHeader('Content-Type','text/html;charset=utf-8')
  fs.createReadStream('docs/Rasante.html').pipe(res)
 }else res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=d3d11']})
try{
for(const web of [false,true]){
 const product=web?'web':'offline',errors=[],requests=[]
 const p=await b.newPage({viewport:{width:1152,height:648}})
 p.setDefaultTimeout(35000)
 p.on('pageerror',e=>errors.push(e.message))
 const url=(web?'http://127.0.0.1:'+server.address().port+'/Rasante.html':pathToFileURL('Rasante-Offline.html').href)+'?qa=1'
 await p.route('**/*',route=>{
  const req=route.request(),u=req.url()
  if(u.startsWith('data:')||u.startsWith('blob:'))return route.continue()
  requests.push({method:req.method(),u:u.split('/').at(-1),size:req.postDataBuffer()?.length||0})
  return u===url&&req.method()==='GET'?route.continue():route.abort()
 })
 await p.addInitScript(()=>{
  const log=window.audit={inputs:[],streams:[],blocked:false,angle:0,count:1,off:false,mode:'deny',writes:[]}
  const set=Storage.prototype.setItem
  Storage.prototype.setItem=function(k,v){log.writes.push([k,String(v).length,/camera|webcam|video|image|microphone|landmark|audio|data:/i.test(v)]);return set.call(this,k,v)}
  if(location.protocol==='file:')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Prueba sin persistencia','SecurityError')}})
  navigator.mediaDevices.getUserMedia=async opts=>{
   log.inputs.push(opts)
   if(log.mode==='deny')throw new DOMException('Permiso de prueba','NotAllowedError')
   const el=document.createElement('canvas');el.width=640;el.height=360
   const ctx=el.getContext('2d')
   const track=el.captureStream(30)
   log.streams.push(track)
   const pulse=setInterval(()=>{
    if(!track.active)return clearInterval(pulse)
    ctx.fillStyle='#183655';ctx.fillRect(0,0,640,360)
    ctx.fillStyle='#bfe9f3';ctx.fillRect(0,0,performance.now()%640,10)
   },30)
   return track
  }
  window.Worker=class{
   postMessage({image,time}){
    if(!image){setTimeout(()=>this.onmessage({data:{ready:true}}),20);return}
    image.close()
    const points=Array.from({length:21},()=>({x:0,y:0,visibility:0}))
    for(const sign of [1,-1])for(const [i,l] of [[11,.5],[13,1.1],[15,1.65]]){
     const a=log.angle,shift=log.off?.31:0
     points[i+(sign<0?1:0)]={x:.5+shift+sign*Math.cos(a)*.18*l,y:.51-sign*Math.sin(a)*.32*l,visibility:1}
    }
    setTimeout(()=>this.onmessage({data:{points:log.count?points:null,time,count:log.count,inference:4}}),4)
   }
   terminate(){}
  }
 })
 await p.goto(url);await p.evaluate(()=>document.fonts.ready)
 const click=k=>p.locator('[data-do="'+k+'"]').first().click(),state=k=>p.waitForFunction(k=>__flight.current.state===k,k)
 const stopped=()=>p.evaluate(()=>!document.querySelector('video').srcObject&&audit.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended')))
 const snap=name=>p.screenshot({path:path.join(out,product+'-'+name+'.png')})
 const action=(...ks)=>p.evaluate(ks=>ks.forEach(k=>__flight.act(k)),ks)
 const stage=i=>p.waitForFunction(i=>__flight.current.pose.stage===i,i)
 const set=x=>p.evaluate(x=>Object.assign(audit,x)&&true,x)
 const calibrate=async()=>{
  await set({angle:0,count:1,off:false})
  await stage(1);await set({angle:-.24});await stage(2);await set({angle:.24});await stage(3);await set({angle:0})
  await state('flight')
 }
 assert.equal(await p.evaluate(()=>audit.inputs.length),0)
 await click('duel');await click('camera');await state('ready')
 assert(await p.evaluate(()=>!__flight.current.web&&__flight.current.match.index===0&&__flight.current.id==='ice'))
 await snap('denegada')
 await p.keyboard.press('Space');await state('flight')
 await p.keyboard.press('p');await state('paused');await click('home')
 await set({mode:'local'});await click('camera');await state('calibrate');await stage(1)
 await set({count:2});await p.waitForFunction(()=>__flight.current.blocked)
 await snap('otra-persona')
 await set({count:1});await click('recalibrate');await calibrate()
 await set({count:2});await state('lost')
 const t=await p.evaluate(()=>__flight.current.f.t)
 await set({count:1,angle:.24});await p.waitForTimeout(450)
 assert(await p.evaluate(t=>__flight.current.blocked&&__flight.current.f.t===t&&__flight.current.f.penalty===0,t))
 await snap('bloqueada');await set({angle:0})
 await click('recalibrate');await calibrate()
 await p.keyboard.press('p')
 const dialogs=[]
 p.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss()})
 await click('personal');await state('paused')
 assert.equal(dialogs.length,1);assert(dialogs[0].includes('sin micrófono'))
 await click('resume')
 await p.evaluate(()=>audit.streams.at(-1).getVideoTracks()[0].dispatchEvent(new Event('ended')))
 await state('paused')
 assert(await stopped())
 await snap('desconexion')
 await click('resume');await state('flight');await p.keyboard.press('p');await click('home')
 await click('camera');await calibrate()
 const atEnd=await p.evaluate(source=>{
  const q=__flight,d=eval('('+source+')')
  while(!q.current.f.done&&q.current.f.t<22)q.tick(d(q.current.f.s))
  if(!q.current.f.done)throw new Error('El vuelo de control no llegó')
  q.finish()
  return {tick:q.current.f.ticks,chain:q.current.pass.best,web:q.current.web}
 },controls.toString())
 assert(await stopped())
 await click('restart')
 await p.waitForFunction(()=>__flight.current.web&&__flight.current.pose.stage===3)
 await state('flight')
 const recent=await p.evaluate(()=>__flight.current.f.t)
 assert(recent<.8)
 await p.keyboard.press('p');await click('assist');await click('resume');await state('flight')
 const cueDelay=await p.evaluate(()=>__flight.current.cueDelay)
 assert(cueDelay>0&&cueDelay<=160)
 assert(await p.evaluate(()=>__flight.current.assist&&!!document.querySelector('[data-do=fold]')))
 await p.keyboard.down('ArrowUp');assert.equal(await p.evaluate(()=>__flight.read().dive),1)
 await p.keyboard.up('ArrowUp');assert.equal(await p.evaluate(()=>__flight.read().dive),0)
 const hold=await p.locator('[data-do=fold]').boundingBox()
 await p.mouse.move(hold.x+hold.width/2,hold.y+hold.height/2);await p.mouse.down()
 assert.equal(await p.evaluate(()=>__flight.read().dive),1)
 await p.keyboard.press('p');await state('paused')
 assert.equal(await p.evaluate(()=>__flight.read().dive),0)
 await p.mouse.up();await click('resume')
 await set({off:true});await state('lost');await click('switch');assert(await stopped())
 await p.keyboard.press('p');await click('home')
 const stats=await p.evaluate(()=>({inputs:audit.inputs,writes:audit.writes,count:audit.streams.length,active:audit.streams.filter(s=>s.active).length,notice:document.body.innerText.includes('MARCAS SOLO EN ESTA SESIÓN')}))
 assert(stats.inputs.every(opts=>opts.audio===false&&!!opts.video))
 assert.equal(stats.active,0)
 assert.equal(stats.notice,!web)
 assert(stats.writes.every(([k,n,image])=>k.startsWith('rasante-')&&!image))
 assert(!requests.some(r=>r.method!=='GET'||r.size||!r.u.includes('Rasante')))
 assert.deepEqual(errors,[])
 const item={product,requests,...stats,atEnd,dialogs,errors,cueDelay,shoulders:'Tecla y botón comprobados. La pausa cancela la picada.'}
 report.push(item)
 console.log(product,'pedidos',stats.inputs.length,'flujos activos',stats.active,'red',requests,'turno, bloqueo, pausa, revocación, apagado y reinicio OK')
 await p.close()
}
}finally{fs.writeFileSync(path.join(out,'privacy.json'),JSON.stringify(report,null,2));await b.close();server.close()}
