import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const [file='Apogeo.html',out='.work/apogeo/performance.json',profile='auto']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome'})
const view={width:1920,height:1080}
const page=await browser.newPage({viewport:view,offline:true})
const data={file,profile,view,browser:browser.version(),runs:[],errors:[]}
// When available, time only the game's GPU commands. Discover the frame
// callback by its framebuffer binding. Ignore disjoint or pending queries.
if(process.env.APOGEO_GPU==='1')await page.addInitScript(()=>{
 const schedule=requestAnimationFrame.bind(window)
 const proto=WebGL2RenderingContext.prototype,bind=proto.bindFramebuffer
 let owner=null,callback=null,gl=null,ext=null,recording=false
 const pending=[],elapsed=[]
 proto.bindFramebuffer=function(...args){
  if(callback&&this.canvas.parentElement?.id==='world'){
   owner=callback;gl=this
   ext=this.getExtension('EXT_disjoint_timer_query_webgl2')
   proto.bindFramebuffer=bind
  }
  return bind.apply(this,args)
 }
 function collect(){
  if(!ext)return
  const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
  while(pending.length&&(disjoint||gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE))){
   const q=pending.shift()
   if(!disjoint){
    const value=gl.getQueryParameter(q,gl.QUERY_RESULT)
    if(value>0)elapsed.push(value/1e6)
   }
   gl.deleteQuery(q)
  }
 }
 window.requestAnimationFrame=fn=>schedule(t=>{
  const measure=recording&&owner===fn&&ext
  callback=fn
  if(measure){
   collect()
   if(pending.length>12){callback=null;return fn(t)}
   const query=gl.createQuery()
   gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   pending.push(query)
  }
  try{return fn(t)}
  finally{callback=null;if(measure)gl.endQuery(ext.TIME_ELAPSED_EXT)}
 })
 window.gpuRun=enabled=>{
  recording=enabled
  collect()
  for(const q of pending)gl.deleteQuery(q)
  pending.length=0
  const times=elapsed.splice(0).sort((a,b)=>a-b)
  if(!enabled&&times.length)return {n:times.length,p50:times[times.length>>1],p95:times[Math.floor(times.length*.95)],
   mean:times.reduce((a,b)=>a+b,0)/times.length,peak:times.at(-1)}
 }
})
page.on('pageerror',e=>data.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')data.errors.push(m.text().slice(0,350))})
const cdp=await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
const save=()=>writeFileSync(out,JSON.stringify(data,null,1))
async function benchmark(name){
 await page.locator('#world[aria-busy]').waitFor({state:'detached'})
 await page.waitForTimeout(3000)
 for(let i=0;i<3;i++){
  const pre=await metrics()
  const r=await page.evaluate(name=>new Promise(resolve=>{
   let base,prev,phase=false,times=[],responses=[],start
   const world=document.querySelector('#world')
   window.gpuRun?.(true)
   const key=k=>window.dispatchEvent(new KeyboardEvent(k,{code:'ArrowRight'}))
   const pointer=(type,x,y)=>world.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerId:1,isPrimary:true,bubbles:true}))
   const real=world.setPointerCapture
   world.setPointerCapture=()=>{}
   const frame=t=>{
    base??=t
    const elapsed=t-base
    if(prev!==undefined)times.push(t-prev)
    prev=t
    if(start!==undefined){responses.push(performance.now()-start);start=undefined}
    if(elapsed>=20100){
     key('keyup');pointer('pointerup',0,0);world.setPointerCapture=real
     const sort=times.slice().sort((a,b)=>a-b)
     const quantile=q=>sort[Math.floor(sort.length*q)]
     const worst=sort.slice(-Math.ceil(sort.length*.01))
     const canvas=world.querySelector('canvas')
     resolve({rayTracing:document.getElementById('ray')?.getAttribute('aria-pressed'),render:[canvas.width,canvas.height],
      gpuMs:window.gpuRun?.(false),ms:elapsed,frames:times.length,fps:1000*times.length/elapsed,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
      max:sort.at(-1),low1:1000*worst.length/worst.reduce((a,b)=>a+b,0),missed:sort.reduce((a,n)=>a+Math.max(0,Math.round(n/16.667)-1),0),
      inputToRAF:responses.reduce((a,b)=>a+b,0)/responses.length,intervals:times.map(t=>+t.toFixed(2))})
     return
    }
    const held=(elapsed%2000)<575
    if(phase!==held){
     phase=held;start=performance.now()
     if(name==='S3'){
      const d=document.querySelector('#target').getBoundingClientRect()
      pointer(held?'pointerdown':'pointerup',d.x+d.width/2,d.y+d.height/2)
     }else key(held?'keydown':'keyup')
    }
    requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
  }),name)
  const post=await metrics()
  const result={name,i,...r,cpuMainPct:100000*(post.TaskDuration-pre.TaskDuration)/r.ms,heapMB:post.JSHeapUsedSize/1048576}
  data.runs.push(result);save()
  console.log(name,i,r.fps.toFixed(2),r.p95.toFixed(2),r.p99.toFixed(2),r.low1.toFixed(2))
 }
}
try{
 const start=Date.now()
 await page.goto(pathToFileURL(file).href)
 data.menuMs=Date.now()-start
 if(profile!=='auto'){
  await page.click('#configure')
  await page.selectOption('#quality',profile)
  await page.click('#options button:first-child')
 }
 const init=Date.now()
 await page.click('#startManual')
 await page.waitForFunction(()=>document.querySelector('#task').textContent.includes('Avanzá'))
 data.loadMs=Date.now()-init
 data.gpu=await page.evaluate(()=>{const gl=document.querySelector('#world canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)})
 await page.waitForTimeout(1300)
 const d=await page.locator('#target').boundingBox()
 await page.mouse.move(d.x+d.width/2,d.y+d.height/2);await page.mouse.down()
 await page.waitForFunction(()=>document.querySelector('#task').textContent.includes('Rearmá'))
 await page.mouse.up()
 await benchmark('S3')
 await page.keyboard.press('Escape');await page.getByText('Salir',{exact:true}).click()
 await page.click('#explore')
 await benchmark('Aurora')
 await page.keyboard.press('Digit5')
 await benchmark('Amerizaje')
 if(await page.locator('#scenes button').count()>=6){
  await page.keyboard.press('Digit6')
  await benchmark('Eclipse')
 }
 if(await page.locator('#scenes button').count()>=7){
  await page.keyboard.press('Digit7')
  await benchmark('Cúpula')
 }
 if(data.errors.length)throw Error(JSON.stringify(data.errors))
}finally{save();await browser.close()}
