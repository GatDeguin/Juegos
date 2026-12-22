// Local Chrome. Pass the reference commit, a fresh label and optionally --profile.
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:http'
import {appendFileSync,readFileSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const reference=process.argv[2]||'2033f30293ea249cc64c373a69d425e66fe6c553'
assert.match(reference,/^[0-9a-f]{7,40}$/)
const label=process.argv[3]||'bench'
assert.match(label,/^[a-zA-Z0-9_-]+$/)
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
const resultFile=resolve(folder,label+'.jsonl')
assert.ok(!existsSync(resultFile),'Elegí otra etiqueta para no mezclar pasadas')
const original=execFileSync('git',['show',reference+':docs/Pulso.html'],{windowsHide:true,maxBuffer:16*1024*1024})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(req.url.includes('?prueba=baseline')?original:readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]
try{
 for (const variant of ["baseline","actual","actual","baseline","baseline","actual"]){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))})
  const file=base+'Pulso.html'
  await p.goto(file+'?prueba='+variant+'-'+Date.now()+'#qa')
  await p.waitForFunction(()=>window.storyTest)

  p.setDefaultTimeout(11500)

 await p.evaluate(()=>storyTest.practice())
 await p.waitForFunction(()=>pulso.fight?.state==='fight')
 await p.evaluate(()=>{
   const f=pulso.fight
   f.rng=7331;f.opts.fixedMove=0;f.ready(46)
   storyTest.story.options.pov=0
 })
  const rows=JSON.parse(readFileSync(resolve(folder,'8477582.json')))
  const result=await p.evaluate(async ({rows,profile})=>{
   const c=pulso.view.renderer?.getContext?.()||pulso.view.gl?.getContext?.()||document.querySelector('canvas')?.getContext('webgl2')
   const ext=c?.getExtension('WEBGL_debug_renderer_info')
   const info=ext?c.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
   const f=pulso.fight,step=f.step.bind(f);let i=0
   const stage=storyTest.story.stage,orig=stage.fighters
   const cpu=[]
   if(profile)stage.fighters=function(...args){
     const before=performance.now()
     const r=orig.apply(this,args)
     cpu.push(performance.now()-before)
     return r
   }
   const b=storyTest.story.cam.box
   b.reset()
   let sample
   f.step=()=>{
     const index=Math.floor(i*25/60)%300
     if(index!==Math.floor((i-1)*25/60)%300){
       const row=rows[index],time=1000+Math.floor(i*25/60)*40
       b.ingest({...row,time},16/9)
       sample=b.snapshot(time)
     }
     step(0,sample)
     i++
   }
   await new Promise(r=>setTimeout(r,3600))
   cpu.length=0; const start=performance.now(),times=[]
   let last=start
   await new Promise(r=>{
     function draw(){
       let now=performance.now()
       if(last>start)times.push(now-last)
       last=now
       if(now-start>20000)r()
       else requestAnimationFrame(draw)
     }
     requestAnimationFrame(draw)
   })
   const sorted=times.slice().sort((a,b)=>a-b),p=x=>sorted[Math.floor(x*times.length)]
   cpu.sort((a,b)=>a-b)
   const ctime=x=>cpu[Math.floor(x*cpu.length)]
   const timing=profile?{fightersCpuMs:[ctime(.5),ctime(.95),ctime(.99)],steps:i,missed:times.filter(t=>t>25).length}:{}
   return {info,...timing,ms:last-start,hits:f.stats.landed,fps:times.length*1000/times.reduce((a,b)=>a+b),p50:p(.5),p95:p(.95),p99:p(.99),max:p(.99999),low:1000/p(.99)}
 },{rows,profile:process.argv.includes('--profile')})
 assert.ok(Number.isFinite(result.hits))
 appendFileSync(resultFile,JSON.stringify({variant,...result})+'\n')
 console.log(JSON.stringify({variant,...result}))
 await p.close()
}
assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
