// Local Chrome. Requires the original Pulso gym commit in the checkout.
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const ring=process.argv.includes('--ring')
const reference=ring?'4eb6e14b5f2ee664972e3eb1788a01ef9cccadc9':'80e0be315084876bfb903b4fb3f61e4420a268ef'
const original=execFileSync('git',['show',reference+':docs/Pulso.html'],{maxBuffer:8*1024*1024})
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

 if(ring){
   await p.evaluate(()=>storyTest.practice())
   await p.waitForFunction(()=>pulso.fight?.state==='fight')
   await p.evaluate(()=>{
     const f=pulso.fight
     f.rng=7331;f.opts.fixedMove=0;f.ready(46)
     storyTest.story.options.pov=0
   })
 }else{
   const click=async n=>p.locator('[data-act="'+n+'"]').first().click()
   await click('training');await click('bagMenu');await click('bag')
   await p.waitForTimeout(1000)
 }
 const result=await p.evaluate(async ring=>{
   const c=pulso.view.renderer?.getContext?.()||pulso.view.gl?.getContext?.()||document.querySelector('canvas')?.getContext('webgl2')
   const ext=c?.getExtension('WEBGL_debug_renderer_info')
   const info=ext?c.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
   const f=pulso.fight,step=f.step.bind(f);let i=0
   const interval=ring?35:42
   f.step=()=>{
     step(i%interval===0?[1,8,2,4][Math.floor(i/interval)%4]:ring&&i%105>=74?128:0)
     i++
   }
   await new Promise(r=>setTimeout(r,3600))
   const start=performance.now(),times=[]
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
   return {info,ms:last-start,hits:f.stats.landed,fps:times.length*1000/times.reduce((a,b)=>a+b),p50:p(.5),p95:p(.95),p99:p(.99),max:p(.99999),low:1000/p(.99)}
 },ring)
 assert.ok(result.hits>(ring?0:22))
 console.log(JSON.stringify({variant,...result}))
 await p.close()
}
assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
