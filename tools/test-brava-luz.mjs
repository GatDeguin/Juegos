// Test both render paths from the same compiled game without a real webcam.
// node tools/test-brava-luz.mjs [evidence dir] [--ola]
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {drive} from './brava-cases.mjs'
const dir=process.argv[2]||'qa/brava/luz'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const issues=[],report=[]
try{
 for(const profile of ['high','eco','sdr']){
   const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
   p.on('pageerror',e=>issues.push(e.message))
   p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,500))})
   await p.addInitScript(mode=>{
     localStorage.setItem('brava.quality',JSON.stringify(mode==='eco'?'eco':'high'))
     // A browser can have WebGL2 and still not support float colour buffers.
     const proto=WebGL2RenderingContext.prototype,get=proto.getExtension
     proto.getExtension=function(name){
       if(mode==='sdr'&&name==='EXT_color_buffer_float')return null
       return get.call(this,name)
     }
     window.targets=[]
     for(const method of ['texStorage2D','texImage2D']){
       const allocate=proto[method]
       proto[method]=function(target,level,format,width,height){
         if(format===this.RGBA16F)targets.push([width,height])
         return allocate.apply(this,arguments)
       }
     }
   },profile)
   await p.goto(pathToFileURL('docs/Brava.html').href+'#qa')
   await p.waitForFunction(()=>window.brava)
   const data=await p.evaluate(fn=>{
     const control=eval('('+fn+')')
     document.querySelector('#keyboard').click()
     document.querySelector('#start').click()
     while(brava.mode==='ride')brava.advance(control(brava.state,'grab'))
     const world=document.querySelector('canvas'),gl=world.getContext('webgl2')
     return {hdr:!!gl.getExtension('EXT_color_buffer_float'),targets,grabs:brava.state.grabs,
       width:world.width,error:gl.getError()}
   },String(drive))
   assert.equal(data.error,0)
   assert.equal(data.grabs,3)
   assert.equal(data.width,profile==='eco'?896:1280)
   assert.equal(data.targets.some(([w,h])=>w===1280&&h===720),profile==='high'&&data.hdr)
   if(profile==='sdr')assert.equal(data.hdr,false)
   console.log(profile,data)
   report.push({profile,...data})
   for(const [tick,pov,wind] of [[390,false,false],[540,true,false],[540,false,false],[1320,false,true],[923,false,true],[2100,true,true]]){
     const jpg=await p.evaluate(([tick,pov,wind])=>{
       brava.draw({...brava.history[tick],wind},pov)
       const canvas=document.querySelector('#world')
       return canvas.toDataURL('image/jpeg',.96).split(',')[1]
     },[tick,pov,wind])
     const bytes=Buffer.from(jpg,'base64')
     assert.ok(bytes.length>40000)
     writeFileSync(dir+'/'+profile+'-'+(pov?'pov':'3')+'-'+tick+'.jpg',bytes)
   }
   if(profile==='high'&&process.argv.includes('--ola')){
     const times=await p.evaluate(async()=>{
       const next=()=>new Promise(requestAnimationFrame)
       // Drive the real replay UI. Collect adjacent frame intervals during the
       // full wave, including both manual switches in all three tubes.
       const times=[],views=[7,11,20,24,33,37]
       document.querySelector('#replay').click()
       let now=await next(),start=now
       while(document.querySelector('#play').textContent!=='Repetir'){
         const prev=now
         now=await next()
         times.push(now-prev)
         if((now-start)*.001>views[0]){
           document.querySelector('#swap').click()
           views.shift()
         }
         if(now-start>65000)throw Error('La reproducción se interrumpió')
       }
       times.sort((a,b)=>a-b)
       const ms=now-start
       return {ms,frames:times.length,fps:times.length*1000/ms,p95:times[Math.floor(times.length*.95)],slow:times.filter(x=>x>25).length,changes:6-views.length}
     })
     assert.equal(times.changes,6)
     report.at(-1).replay=times
     console.log(times)
   }
   await p.close()
 }
 writeFileSync(dir+'/luz.json',JSON.stringify({report,issues},null,2))
 assert.deepEqual(issues,[])
}finally{await browser.close()}
