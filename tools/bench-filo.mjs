import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [out,file='FILO-Offline.html',profile='alta',routes='023',repeat='3',segment='inicio']=process.argv.slice(2)
assert.ok(out,'Pasá la carpeta de resultados como primer argumento')
assert.ok(segment==='inicio'||(segment==='meta'&&routes==='4'),'Para la meta usá la ruta 4 (Aurora)')
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const results=[]
try{
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(o=>{
  localStorage.setItem('filo.options',JSON.stringify(o))
  window.times={render:0,compile:0,bytes:0,upload:0,calls:0}
  const proto=WebGL2RenderingContext.prototype
  for(const k of ['compileShader','linkProgram','bufferData','texImage2D','texStorage2D','texSubImage2D']){
   const fn=proto[k]
   proto[k]=function(...args){
    const t=performance.now(),value=fn.apply(this,args)
    const ms=performance.now()-t
    if(k==='compileShader'||k==='linkProgram')times.compile+=ms
    else {times.upload+=ms;times.calls++;if(k==='bufferData')times.bytes+=args[1]?.byteLength||0}
    return value
   }
  }
  const request=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>request(t=>{
    const start=performance.now()
    fn(t)
    times.render=Math.max(times.render,performance.now()-start)
  })
 },{quality:profile,cam:0,stable:false,sound:true})
 // Optional independent scheduling probe. It renders no scene and does not touch the input.
 if(process.env.FILO_PROBE)await p.addInitScript(()=>{
  const source=`
   let last=0,timer=performance.now()
   function next(t){
    if(last&&t-last>25)postMessage(['raf',t+performance.timeOrigin,t-last])
    last=t;requestAnimationFrame(next)
   }
   requestAnimationFrame(next)
   setInterval(()=>{
    const t=performance.now()
    if(t-timer>50)postMessage(['timer',t+performance.timeOrigin,t-timer])
    timer=t
   },16)
   onmessage=()=>postMessage(['alive'])
  `
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  const w=new Worker(url)
  window.probe=[]
  w.onmessage=({data})=>probe.push(data)
  w.postMessage(1)
 })
 await p.goto(pathToFileURL(resolve(file)).href+'#qa')
 await p.click('#begin')
 const click=s=>p.evaluate(s=>document.getElementById(s).click(),s)
 for(const route of routes){
  await p.locator('#routes button').nth(+route).click()
  await click('next');await click('ready');await click('manual')
  await p.waitForFunction(()=>window.filoTest?.state.s?.t>1)
  for(let k=0;k<+repeat;k++){
   await p.keyboard.press('Escape');await click('restart')
   await p.waitForFunction(()=>filoTest.state.page==='hud'&&filoTest.state.s.t>1.15)
   if(segment==='meta'){
    await p.evaluate(()=>{
     const {s,c}=filoTest.state
     while(c.length-s.d>546&&!filoTest.state.fall)filoTest.advance(1/120)
     if(filoTest.state.fall)throw Error('Salida en la aproximación')
    })
    await p.waitForFunction(()=>filoTest.state.c.length-filoTest.state.s.d<=512)
   }
   const stats=await p.evaluate(async finish=>{
    const cv=document.querySelector('#world'),gl=cv.getContext('webgl2')
    const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const frames=[],lat=[],spikes=[],details=[],cpu=[]
    const clear=()=>{for(const k in times)times[k]=0}
    clear()
    const raf=()=>new Promise(r=>requestAnimationFrame(r))
    let start=await raf(),prev=start,next=500,held=0,sign=1,pressed=0,entry=0
    const key=type=>dispatchEvent(new KeyboardEvent(type,{code:sign>0?'ArrowRight':'ArrowLeft'}))
    const {s,c}=filoTest.state
    while(finish?s.d<c.length:prev-start<20000){
     const now=await raf(),dt=now-prev;prev=now;frames.push(dt)
     cpu.push(times.render)
     if(dt>25||times.render>8||times.calls||times.compile>0)details.push([+s.d.toFixed(2),+dt.toFixed(1),+times.render.toFixed(2),+times.compile.toFixed(2),times.bytes,+times.upload.toFixed(1),times.calls,now+performance.timeOrigin])
     clear()
     if(c.id===1){
      const f=c.features[s.next]
      if(f?.kind==='log'&&f.d-s.d<40)dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}))
      else dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowUp'}))
     }
     if(dt>25)spikes.push([Math.round(s.d),Math.round(dt)])
     if(filoTest.state.page!=='hud')throw Error('Salida de la pista en '+s.d)
     if(pressed&&sign*(s.lean-entry)>.025){lat.push(performance.now()-pressed);pressed=0}
     if(held&&now-start>=held){key('keyup');held=0}
     if(!held&&now-start>next&&c.id!==1&&!finish){
      sign*=-1;pressed=performance.now();entry=s.lean;key('keydown')
      held=next+190;next+=2060
     }
    }
    if(held)key('keyup')
    const pct=(a,f)=>Math.round([...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*f)]*100)/100
    const probe=window.probe?.filter(([,t])=>t>=start+performance.timeOrigin&&t<=prev+performance.timeOrigin)
    return {probe,probeReady:window.probe?.some(([kind])=>kind==='alive'),cpu95:pct(cpu,.95),cpu99:pct(cpu,.99),cpuMax:Math.max(...cpu),details,route:c.name,gpu,size:[cv.width,cv.height],time:prev-start,frames:frames.length,fps:+(frames.length*1000/(prev-start)).toFixed(2),p50:pct(frames,.5),p95:pct(frames,.95),p99:pct(frames,.99),peak:Math.max(...frames),over25:spikes.length,miss60:frames.reduce((n,x)=>n+Math.max(0,Math.round(x/16.667)-1),0),lat50:lat.length?pct(lat,.5):null,lat95:lat.length?pct(lat,.95):null,lat,spikes,meters:s.d}
   },segment==='meta')
   console.log(profile,stats.route,k+1,stats.fps,stats.p95,stats.lat50??'sin giro')
   results.push(stats)
   fs.writeFileSync(out+'/bench-'+profile+'.json',JSON.stringify({chrome:b.version(),profile,segment,results,errors},null,2))
  }
  await p.keyboard.press('Escape');await click('quit')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
