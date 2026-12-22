// Use the same prerecorded 20 s of controls for both builds. Each pass includes
// the approach, barrel, reach, launch and landing, in both camera directions.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {drive} from './brava-cases.mjs'
import assert from 'node:assert/strict'

const [game,target,profile='auto']=process.argv.slice(2)
assert.ok(game&&target&&['auto','eco','high'].includes(profile))
const browser=await chromium.launch({channel:'chrome'})
const gpu=[]
let polling=false
const timer=setInterval(()=>{
 if(polling)return
 polling=true
 execFile('nvidia-smi',['--query-gpu=utilization.gpu','--format=csv,noheader,nounits'],{windowsHide:true},(err,out)=>{
   polling=false
   if(!err&&Number.isFinite(+out))gpu.push(+out)
 })
},1500)
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const cdp=await page.context().newCDPSession(page)
 const stats=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]))
 await cdp.send('Performance.enable')
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,240))})
 await page.addInitScript(p=>localStorage.setItem('brava.quality',JSON.stringify(p)),profile)
 await page.goto(pathToFileURL(game).href+'#qa')
 await page.waitForFunction(()=>window.brava)
 const system=await page.evaluate(fn=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   const start=performance.now(),control=eval('('+fn+')')
   document.querySelector('#keyboard').click()
   document.querySelector('#start').click()
   const firstDraw=performance.now()-start
   while(brava.mode==='ride')brava.advance(control(brava.state,'grab'))
   const ext=gl.getExtension('WEBGL_debug_renderer_info')
   return {loadMs:start,firstDraw,agent:navigator.userAgent,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
 },String(drive))
 system.profile=profile
 async function lap(ms){
   const cpu=await stats(),index=gpu.length
   const result=await page.evaluate(async ms=>{
     const next=()=>new Promise(requestAnimationFrame)
     const start=await next()
     let t=start,prev=start
     const times=[],submit=[]
     while(t-start<ms){
       const i=Math.floor((t-start)*.06)%1200
       const tick=290+i%600+(i%600>359?120:0)
       const begin=performance.now()
       brava.draw(brava.history[tick],(i<600)!==(i%600>257))
       submit.push(performance.now()-begin)
       prev=t;t=await next();times.push(t-prev)
     }
     const duration=t-start,frames=times.length
     const pct=(arr,p)=>arr[Math.ceil(p*arr.length)-1]
     times.sort((a,b)=>a-b);submit.sort((a,b)=>a-b)
     const worst=times.slice(-Math.ceil(frames/100))
     const round=n=>Math.round(n*100)/100
     return {durationMs:round(duration),frames,fps:round(frames*1000/duration),p50:round(pct(times,.5)),p95:round(pct(times,.95)),p99:round(pct(times,.99)),
       onePercentLow:round(1000*worst.length/worst.reduce((a,b)=>a+b,0)),maxMs:round(times.at(-1)),over25:times.filter(t=>t>25).length,
       missed60HzSlots:times.reduce((n,v)=>n+Math.max(0,Math.round(v*.06)-1),0),submission95:round(pct(submit,.95))}
   },ms)
   const end=await stats(),samples=gpu.slice(index)
   result.taskBusyPct=+((end.TaskDuration-cpu.TaskDuration)*100000/result.durationMs).toFixed(2)
   result.heapMiB=+(end.JSHeapUsedSize/1048576).toFixed(1)
   result.machineGpuPct=samples.length?Math.round(samples.reduce((a,b)=>a+b)/samples.length):null
   return result
 }
 await lap(3000)
 const passes=[]
 for(let i=0;i<3;i++){
   const data=await lap(20000);passes.push(data)
   console.log(i+1,data.fps,data.p95,data.p99,data.over25)
   writeFileSync(target,JSON.stringify({system,passes,issues},null,2))
 }
 assert.deepEqual(issues,[])
}finally{clearInterval(timer);await browser.close()}
