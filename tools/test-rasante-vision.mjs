import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const out=process.env.RASANTE_FRAMES||'qa/rasante/'
fs.mkdirSync(out,{recursive:true})
// Generated fixtures, never a recording of the player.
const pics=['neutral','left','cam'].map(k=>'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/'+k+'.jpg','base64'))
const web=process.argv.includes('--web')
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 const types={'/Rasante.html':'text/html','/vision/wasm/vision_wasm_internal.js':'application/javascript','/vision/wasm/vision_wasm_internal.wasm':'application/wasm','/models/pose.task':'application/octet-stream'}
 if(!types[path]){res.writeHead(404).end();return}
 res.setHeader('Content-Type',types[path]);fs.createReadStream('docs'+path).pipe(res)
})
if(web)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
const requests=[],timings=[]
p.on('request',r=>{if(/^(https?|file):/.test(r.url()))requests.push({method:r.method(),file:r.url().split('/').at(-1),external:!['127.0.0.1',''].includes(new URL(r.url()).hostname),size:r.postDataBuffer()?.length||0})})
p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,230))})
const bitmap=process.argv.includes('--bitmap')
await p.addInitScript(fallback=>{
 if(fallback)Object.defineProperty(window,'VideoFrame',{value:undefined})
 window.transport={direct:0,bitmap:0}
 const post=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,...rest){
  if(data?.image)window.transport[data.direct?'direct':'bitmap']++
  return post.call(this,data,...rest)
 }
},bitmap)
await p.addInitScript(images=>{
 const c=document.createElement('canvas');c.width=640;c.height=360
 const ctx=c.getContext('2d'),pics=images.map(s=>Object.assign(new Image(),{src:s}))
 window.gesture=0
 navigator.mediaDevices.getUserMedia=async opts=>{
  if(opts.audio!==false)throw Error('Se pidió micrófono')
  await Promise.all(pics.map(im=>im.decode()))
  function paint(){
   ctx.setTransform(-1,0,0,1,640,0)
   if(pics[window.gesture])ctx.drawImage(pics[window.gesture],0,0,640,360)
   else{ctx.fillStyle='black';ctx.fillRect(0,0,640,360)}
  }
  paint()
  setInterval(paint,33)
  return window.feed=c.captureStream(30)
 }
},pics)
await p.goto((web?'http://127.0.0.1:'+server.address().port+'/Rasante.html':pathToFileURL('Rasante-Offline.html').href)+'?qa=1')
await p.click('[data-do=ice]');await p.click('[data-do=camera]')
async function calibrate(){
for(let i=0;i<3;i++){
 await p.waitForFunction(i=>__flight.current.pose.stage===i+1,i,{timeout:26000})
 console.log('Calibración',i+1)
 if(i===0)await p.screenshot({path:out+'calibracion-simulada.jpg'})
 await p.evaluate(g=>window.gesture=g,[1,2,0][i])
}
await p.waitForSelector('main.flight',{state:'attached',timeout:12000})
}
await calibrate()
const advance=await p.evaluate(()=>__flight.current.cueDelay)
assert(advance>0&&advance<=160,'Camera cues must use the calibrated median')
await p.evaluate(()=>window.gesture=2)
await p.waitForFunction(()=>__flight.current.f.roll>.24)
await p.screenshot({path:out+'cuerpo-simulado.jpg'})
const [roll,tuck]=await p.evaluate(()=>[__flight.current.f.roll,__flight.current.f.tuck])
console.log('derecha',roll,tuck);assert(roll>0&&tuck<.05)
timings.push(...await p.evaluate(()=>__flight.current.latency))
await p.evaluate(()=>window.gesture=3)
await p.waitForSelector('main.lost',{timeout:8000})
const tick=await p.evaluate(()=>__flight.current.f.t)
await p.waitForTimeout(300)
assert.equal(await p.evaluate(()=>__flight.current.f.t),tick)
await p.evaluate(()=>window.gesture=0)
await p.waitForSelector('main.flight',{state:'attached',timeout:10000})
await p.keyboard.press('p')
const stop=await p.evaluate(()=>__flight.current.f.t)
await p.click('[data-do=recalibrate]')
await p.waitForSelector('main.calibrate')
await p.waitForTimeout(350)
assert.equal(await p.evaluate(()=>__flight.current.f.t),stop)
await calibrate()
await p.keyboard.press('p')
assert(await p.evaluate(t=>__flight.current.f.t>=t,stop))
await p.click('[data-do=preview]');await p.click('[data-do=resume]')
await p.waitForTimeout(1000)
assert(await p.evaluate(()=>__flight.current.state==='flight'&&performance.now()-__flight.current.pose.time<220))
timings.push(...await p.evaluate(()=>__flight.current.latency))
await p.keyboard.press('p');await p.click('[data-do=switch]')
assert(await p.evaluate(()=>!__flight.current.web&&window.feed.getTracks().every(t=>t.readyState==='ended')))
const transport=await p.evaluate(()=>window.transport)
console.log('Cuadros enviados',transport)
if(bitmap)assert(transport.bitmap>30&&!transport.direct)
else assert(transport.direct>30||transport.bitmap>30)
const metrics=f=>{
 const a=[...new Map(timings.map(row=>[row.camera,row])).values()].map(f).filter(x=>Number.isFinite(x)&&x>=0).sort((a,b)=>a-b)
 return {n:a.length,median:a[Math.floor(a.length/2)],p95:a[Math.floor(a.length*.95)]}
}
const stats={web,bitmap,transport,requests,advance,inference:metrics(a=>a.inference),message:metrics(a=>a.processed-a.camera),submitted:metrics(a=>a.rendered-a.camera)}
fs.writeFileSync(out+'vision-'+(web?'web':'offline')+(bitmap?'-bitmap':'')+'.json',JSON.stringify(stats,null,2))
assert(requests.every(r=>!r.external&&!r.size&&r.method==='GET'))
console.log(stats)
console.log('OK · 3 imágenes generadas en un stream local, inferencia MediaPipe y pérdida de seguimiento')
}finally{if(web)server.close();await b.close()}
