import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import assert from 'node:assert/strict'

// Exercise the real detector entirely offline. Camera frames are generated from
// the same local test figure used in test-torrente. Never request a device.
const [file, dir, count='3']=process.argv.slice(2)
const src='data:image/webp;base64,'+readFileSync('tools/brava-fixture.webp').toString('base64')
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const results=[]
try{
 for(let n=0;n<Number(count);n++){
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(src=>{
   localStorage.setItem('torrente-eco','true')
   window.latencies=[]
   const WorkerBase=Worker
   window.Worker=class extends WorkerBase{
    constructor(...args){
     super(...args)
     this.addEventListener('message',({data})=>{
      if(data.time&&window.collecting)latencies.push([performance.now()-data.time,!!data.points])
     })
    }
   }
   navigator.mediaDevices.getUserMedia=async opts=>{
    if(opts.audio!==false)throw Error('Audio input requested')
    const img=new Image(),canvas=document.createElement('canvas')
    img.src=src
    await img.decode()
    canvas.width=640;canvas.height=480
    const ctx=canvas.getContext('2d')
    const draw=()=>{
     ctx.fillStyle='#d7d1c5'
     ctx.fillRect(0,0,640,480)
     const side=window.intent||0
     ctx.save()
     ctx.translate(320,240);ctx.rotate(-.23*side);ctx.scale(-1,1)
     ctx.drawImage(img,0,0,img.width/3,img.width/3,-240,-240,480,480)
     ctx.restore()
    }
    draw()
    window.timer=setInterval(draw,40)
    return canvas.captureStream(25)
   }
  },src)
  await p.goto(pathToFileURL(file).href+'#qa')
  await p.click('#webcam')
  await p.waitForFunction(()=>torrente.mode==='ride',null,{timeout:45000})
  const cdp=await p.context().newCDPSession(p)
  await cdp.send('Performance.enable')
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  await p.waitForTimeout(1000)
  const initial=await metrics(), gpu=[]
  const poll=setInterval(()=>execFile('nvidia-smi',['--query-gpu=utilization.gpu,memory.used','--format=csv,noheader,nounits'],{windowsHide:true,timeout:1600},(err,s)=>{
   if(!err)gpu.push(s.trim().split('\n')[0].split(',').map(Number))
  }),1800)
  let trace
  try{
   trace=await p.evaluate(()=>new Promise(resolve=>{
    const start=performance.now(),responses=[],frames=[]
    let last=start,pulse=-1,pending=0
    window.collecting=true
    const frame=()=>{
     const now=performance.now(),dt=now-start
     frames.push(now-last)
     last=now
     const pattern=Math.floor(dt/1000)
     if(pattern!==pulse&&pattern<20){
      if(pending)responses.push(null)
      pulse=pattern
      window.intent=pulse%2===0?1:-1
      pending=now
     }
     if(pending&&torrente.state.turn*intent>.4){
      responses.push(now-pending)
      pending=0
     }
     if(dt<20200&&torrente.mode==='ride')requestAnimationFrame(frame)
     else{
      window.collecting=false;clearInterval(timer)
      resolve({responses,frames,latencies,elapsed:dt,mode:torrente.mode})
     }
    }
    requestAnimationFrame(frame)
   }))
  }finally{clearInterval(poll)}
  const end=await metrics()
  await p.close()
  const summary=a=>{
   const s=a.filter(Number.isFinite).sort((a,b)=>a-b)
   return {n:s.length,median:s[Math.floor(s.length*.5)],p95:s[Math.floor(s.length*.95)],peak:s.at(-1)}
  }
  const sample={seconds:trace.elapsed*.001,fps:trace.frames.length*1000/trace.elapsed,frameMs:summary(trace.frames),
   trackingHz:trace.latencies.length*1000/trace.elapsed,trackingMs:summary(trace.latencies.map(x=>x[0])),
   withPose:trace.latencies.filter(x=>x[1]).length,responseMs:summary(trace.responses),mainBusyPct:100*(end.TaskDuration-initial.TaskDuration)/(end.Timestamp-initial.Timestamp),
   heapMB:end.JSHeapUsedSize/1e6,globalGpuPct:summary(gpu.map(x=>x[0])),globalVramMiB:summary(gpu.map(x=>x[1])),errors}
  results.push(sample)
  console.log(n,sample.trackingHz,sample.trackingMs,sample.responseMs,sample.fps)
  writeFileSync(dir+'/camara-eco-'+n+'.json',JSON.stringify({trace,gpu}))
  writeFileSync(dir+'/camara-eco.json',JSON.stringify(results,null,2))
  assert.equal(trace.mode,'ride');assert.ok(trace.elapsed>=20000&&sample.trackingHz>1)
  assert.deepEqual(errors,[])
 }
}finally{await b.close()}
