import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'
const [folder,file,mode,repeats='1']=process.argv.slice(2)
if(!file)throw Error('node tools/desnivel-luz.mjs <carpeta de resultados> docs/Desnivel.html [low]')
fs.mkdirSync(folder,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(let pass=1;pass<=+repeats;pass++){
 const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Performance.enable')
 const cpu=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
 const start=performance.now()
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.click('#keyboard');await p.click('#pov')
 if(mode==='low')await p.click('#quality')
 await p.click('#start');await p.waitForTimeout(850)
 await p.evaluate(()=>{window.raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=()=>1})
 await p.waitForTimeout(200)
 const loadMs=performance.now()-start-1050,log=[]
 for(let i=0;i<3;i++){
 const pre=await cpu()
 const row=await p.evaluate(async ({blocks,i})=>{
 const ride=r=>{
   const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20),goal=next?(next[1]<0?1:-1)*1.9:0
   return {turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:1,brake:0,jump:r.s>=733&&r.s<733.2&&!r.hold}
 }
 const gl=document.querySelector('#world').getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info')
 const chunks=[0,483,897],start=chunks[i]
 __dh.simulate(ride,start)
 const next=()=>new Promise(resolve=>raf(resolve))
 for(let j=0;j<44;j++){await next();__dh.simulate(ride,start+j*.1)}
 let t0=await next(),last=t0,ms=[],pauses=[]
 while(last-t0<20000){
   const t=(last-t0)/1000
   if(__dh.view!==(t>9?'chase':'pov'))document.querySelector('#swap').click()
   __dh.simulate(ride,start+5+t*17.8)
   const end=await next();if(end-last>34)pauses.push([+t.toFixed(2),Math.round(__dh.r.s),Math.round(end-last),__dh.view]);ms.push(end-last);last=end
 }
 ms.sort((a,b)=>a-b)
 const v=q=>+ms[Math.floor(q*ms.length)].toFixed(2)
 const tail=ms.slice(-Math.ceil(ms.length*.01))
 return {pauses,gpu:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),s:__dh.r.s,falls:__dh.r.falls,frames:ms.length,duration:last-t0,fps:+(ms.length*1000/(last-t0)).toFixed(2),p50:v(.5),p95:v(.95),p99:v(.99),max:ms.at(-1),long:ms.filter(x=>x>34).length,low:1000*tail.length/tail.reduce((a,b)=>a+b,0),missed:ms.reduce((n,x)=>n+Math.max(0,Math.round(x*.06)-1),0)}
 },{blocks,i})
 if(row.falls||row.frames<2)throw Error('Medición incompleta')
 const post=await cpu()
 Object.assign(row,{pass,i,loadMs,browser:b.version(),heapMiB:post.JSHeapUsedSize/1048576,taskFraction:(post.TaskDuration-pre.TaskDuration)/(post.Timestamp-pre.Timestamp)})
 log.push(row);console.log(i,row.fps,row.p95,row.p99);fs.writeFileSync(folder+'/perf'+(repeats==='1'?'':pass)+'.json',JSON.stringify(log,null,2))
 }
 await p.close()
 }
}finally{await b.close()}
