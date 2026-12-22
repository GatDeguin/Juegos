// Three continuous passes. Per measured segment, run for at least 20 s
// after warming the same camera, construction and shaders.
import {run} from './rasante-flight.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const pov=process.argv.includes('--pov')
const root=process.env.RASANTE_FRAMES||(pov?'qa/rasante/guantes/':'qa/rasante/rsi13/')
const tag=process.argv.includes('--before')?'A':'B'
const file=tag==='A'?root+'base.html':'Rasante-Offline.html'
const {frames}=run('valley')
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-430))})
 await p.goto(pathToFileURL(file).href+'?qa=1')
 const info=await p.evaluate(async frames=>{
  const start=performance.now()
  __flight.act('valley');await __flight.prepare(false);__flight.act('home')
  const {view}=__flight.current
  view.resize('high')
  window.leg=frames
  const gl=view.engine.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {load:performance.now()-start,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
 },frames)
 const data={info,pov,browser:browser.version(),hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),rows:[]}
 for(let r=1;r<=(pov?1:3);r++)for(const start of (pov?[1200]:[240,1170,2980])){
  const cdp=await p.context().newCDPSession(p)
  await cdp.send('Performance.enable')
  const read=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(q=>[q.name,q.value]))
  const a=await read()
  const row=await p.evaluate(async ({start,pov})=>{
   const {view}=__flight.current
   const list=leg.slice(leg.findIndex(f=>f.s>=start))
   const draw=i=>{
    const f=list[Math.min(i,list.length-1)]
    view.render(f,pov||f.s>=1615&&f.s<1770||f.s>=3270&&f.s<3460?'pov':'chase',false,Math.max(0,i-list.length+1)/120)
   }
   for(let i=0;i<76;i++){await new Promise(requestAnimationFrame);draw(i*32)}
   const initial=await new Promise(requestAnimationFrame),frames=[]
   let now=initial
   do{
    draw(Math.round((now-initial)*.12))
    const t=await new Promise(requestAnimationFrame)
    frames.push(t-now);now=t
   }while(now-initial<20000)
   const elapsed=now-initial,n=frames.length,sorted=frames.slice().sort((a,b)=>a-b)
   const worst=sorted.slice(-Math.ceil(.01*n))
   const q=p=>sorted[Math.ceil(p*n)-1]
   return {elapsed,frames,fps:n*1000/elapsed,p50:q(.50),p95:q(.95),p99:q(.99),peak:q(1),low:1000*worst.length/worst.reduce((s,x)=>s+x),miss:frames.reduce((s,t)=>s+Math.max(0,Math.round(t*.06)-1),0),heap:performance.memory?.usedJSHeapSize}
  },{start,pov})
  const b=await read();await cdp.detach()
  row.mainThread=(b.TaskDuration-a.TaskDuration)/(b.Timestamp-a.Timestamp)
  console.log(tag,start,r,row.fps.toFixed(1),row.p95.toFixed(1),row.peak.toFixed(1))
  data.rows.push({start,r,...row})
  if(errors.length)throw Error(errors[0])
  fs.writeFileSync(root+tag+'-performance.json',JSON.stringify(data))
 }
}finally{await browser.close()}
