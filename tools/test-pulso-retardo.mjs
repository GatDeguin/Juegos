// Synthetic camera only. Real Chrome, both inference workers, a live round
// and WebGL2. No webcam permissions, recording or filesystem output.
// node tools/test-pulso-retardo.mjs [--profile] [--cpu] [--single] [--dante] [--slow]
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preparePoseSource} from './test-pulso-video-gestos.mjs'
import {FightTiming} from '../src/vision/retardo.mjs'

const flags=new Set(process.argv.slice(2))
function checkMeter(){
  let disjoint=true,ready=false,opened=0,disposed=0,read=0
  const gl={
    getExtension:()=>({TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2}),
    QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4, CURRENT_QUERY:5,
    isContextLost:()=>false,getParameter:()=>disjoint,getQuery:()=>null,
    createQuery:()=>({}),beginQuery:()=>opened++,endQuery:()=>{},
    getQueryParameter:(_,kind)=>kind===3?ready:(read++,2500000),deleteQuery:()=>disposed++
  }
  const m=new FightTiming(gl)
  for(let i=0;i<50;i++){
    m.frame(i*16)
    m.image(i,100+i,undefined)
    m.beforeDraw();m.afterDraw()
    disjoint=false
  }
  assert.equal(m.queue.size,8)
  assert.equal(opened,4);assert.equal(read,0)
  disjoint=ready=true
  m.draws=60;m.beforeDraw();m.afterDraw()
  assert.equal(disposed,4);assert.equal(read,0)
  disjoint=false
  m.draws=66;m.beforeDraw();m.afterDraw()
  assert.equal(read,1)
  m.stop()
  assert.equal(opened,disposed)
  for(let i=0;i<800;i++)m.frame(i*10)
  assert.equal(m.report().series.frame.n,600)
  assert.equal(m.report().fps,100)
  assert.equal(m.report().series.gpu.p50,2.5)
  assert.equal(m.report().series.sensor,undefined)
  assert.equal(m.queue.size,0)
}
checkMeter()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'&&!/^INFO: Created TensorFlow Lite XNNPACK delegate for CPU[.]$/.test(m.text()))errors.push(m.text().slice(0,220))})
  await p.addInitScript(({single})=>{
    if(single)Object.defineProperty(navigator,'hardwareConcurrency',{value:2})
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('unprepared input')}
    window.longTasks=[]
    new PerformanceObserver(batch=>{
      for(const e of batch.getEntries())longTasks.push([Math.round(e.startTime),Math.round(e.duration)])
    }).observe({type:'longtask'})
  },{single:flags.has('--single')})
  await p.goto(new URL('../Pulso.html#qa',import.meta.url).href)
  await p.waitForFunction(()=>window.storyTest&&window.pulso)
  if(flags.has('--cpu'))await p.evaluate(()=>{
    const w=document.querySelector('#offline-worker')
    w.textContent=w.textContent.replace('if(accelerate&&self.OffscreenCanvas)','if(false)')
  })
  if(flags.has('--trace'))await p.evaluate(()=>{
    window.stalls=[]
    const r=storyTest.world.renderer,draw=r.render
    r.render=function(scene,camera){
      const t=performance.now(),n=this.info.programs.length
      const val=draw.apply(this,arguments)
      if(window.trace?.measuring&&(performance.now()-t>16||n!==this.info.programs.length)){
        stalls.push(['render',Math.round(t-trace.start),Math.round(performance.now()-t),n,this.info.programs.slice(n).map(p=>p.cacheKey.slice(0,62))])
      }
      return val
    }
    const gl=WebGL2RenderingContext.prototype
    for(const key of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','getActiveUniform','getActiveAttrib','getShaderInfoLog','getProgramInfoLog','useProgram','getUniformLocation','texImage2D','texSubImage2D','beginQuery','getQueryParameter','getParameter','drawElements','drawElementsInstanced','readPixels','getExtension','createProgram','bufferData','bufferSubData']){
      const original=gl[key]
      gl[key]=function(){
        const t=performance.now()
        const result=original.apply(this,arguments)
        if(key==='getProgramInfoLog'&&window.trace?.measuring){
          for(const sh of this.getAttachedShaders(arguments[0]))if(this.getShaderParameter(sh,this.SHADER_TYPE)===this.FRAGMENT_SHADER){
            const src=this.getShaderSource(sh)
            stalls.push(['program',storyTest.fight?.frame,src.slice(0,96).replaceAll('\n',' '),src.slice(-143).replaceAll('\n',' ')])
          }
        }
        if(window.trace?.measuring&&performance.now()-t>3)stalls.push([key,Math.round(t-trace.start),Math.round(performance.now()-t),storyTest.fight?.frame])
        return result
      }
    }
  })
  const source=await preparePoseSource(p,false)
  await p.evaluate(async({frame,canvas})=>{
    const frames=[]
    for(let i=0;i<=16;i++){
      frame((i>8?i-8:i)/8,+!!(i>8))
      frames.push(await createImageBitmap(canvas))
    }
    pulso.go('home')
    const cam=storyTest.story.cam
    const trace=window.trace={emit:new Map(),lag:[],present:[],pipe:new Map(),hits:[],frames:0,measuring:false}
    navigator.mediaDevices.getUserMedia=async opts=>{
      if(opts.audio!==false)throw Error('unexpected audio')
      const track=new MediaStreamTrackGenerator({kind:'video'})
      const writer=track.writable.getWriter()
      const epoch=performance.now()
      const draw=async()=>{
        if(writer.desiredSize<=0)return
        const now=performance.now(),timestamp=Math.round((now-epoch)*1000)
        // 8 input frames to extend, 2 held, 8 to return. Alternate sides.
        const i=trace.measuring?trace.frames++%90:0
        const j=i%45
        const index=Math.max(0,Math.min(8,j-10,28-j))
        const pose=index===0?0:index+(i<45?0:8)
        const image=new VideoFrame(frames[pose],{timestamp})
        trace.emit.set(timestamp,now)
        try{await writer.write(image)}finally{image.close()}
      }
      draw()
      const interval=setInterval(draw,1000/30)
      window.releaseTest=()=>{clearInterval(interval);track.stop();frames.forEach(f=>f.close())}
      return new MediaStream([track])
    }
    // Match source to decoded video by its exact timestamp, not its index.
    const rvfc=HTMLVideoElement.prototype.requestVideoFrameCallback
    HTMLVideoElement.prototype.requestVideoFrameCallback=function(fn){
      return rvfc.call(this,(t,m)=>{
        trace.outTime=trace.emit.get(Math.round(m.mediaTime*1e6))
        if(trace.measuring&&trace.outTime!=null)trace.lag.push(performance.now()-trace.outTime)
        fn(t,m)
      })
    }
    const pump=cam.pump
    cam.pump=function(frame,t){
      if(trace.measuring&&trace.outTime!=null)trace.pipe.set(t,trace.outTime)
      return pump.apply(this,arguments)
    }
    const {world,story}=storyTest,render=world.draw,actors=story.stage.fighters
    trace.actor=[]
    story.stage.fighters=Object.assign(function(){
      const t=performance.now(),r=actors.apply(this,arguments)
      if(trace.measuring)trace.actor.push(performance.now()-t)
      return r
    },actors)
    world.draw=function(){
      const t=performance.now(),val=render.apply(this,arguments)
      if(trace.measuring&&window.stalls&&performance.now()-t>18)stalls.push(['draw',Math.round(t-trace.start),Math.round(performance.now()-t),storyTest.fight?.frame,this.renderer.info.programs.length])
      const f=pulso.fight
      const stamp=f?.ring?.liveStamp
      if(trace.measuring&&stamp!=null&&trace.pipe.has(stamp)&&stamp!==trace.prev){
        trace.prev=stamp
        const start=trace.pipe.get(stamp)
        requestAnimationFrame(()=>trace.present.push(performance.now()-start))
      }
      if(trace.measuring&&!!f?.lost!==!!trace.cut){
        const now=performance.now()
        trace.cut=!!f.lost
        ;(trace.lost??=[]).push([trace.cut,Math.round(now-trace.start),Math.round(now-cam.box.last)])
      }
      if(trace.measuring&&f?.stats.thrown>trace.hits.length)trace.hits.push([f.frame,f.ring.notice?.technique,f.ring.notice?.contact])
      return val
    }
  },source)
  const press=a=>p.locator('[data-act="'+a+'"]:visible').first().click()
  await press('webcam');await press('link')
  await p.waitForFunction(()=>storyTest.cam.status==='ready')
  await press('camBack')
  await p.evaluate(({id,practice})=>{
    storyTest.story.options.pov=2
    storyTest.story.progress.seen[id]=true
    pulso.start(practice?'practice':'campaign',id,-1,501)
    if(storyTest.story.active)document.querySelector('#skipBoutFilm').click()
    pulso.fight.resume()
  },{id:flags.has('--dante')?3:4,practice:flags.has('--slow')})
  await p.waitForFunction(()=>pulso.fight?.state==='fight'&&!pulso.fight.lost)
  await p.waitForTimeout(2200)
  const session=flags.has('--profile')?await p.context().newCDPSession(p):null
  if(session){
    await session.send('Profiler.enable')
    await session.send('Profiler.start')
  }
  await p.keyboard.press('F3')
  await p.evaluate(()=>{trace.measuring=true;trace.start=performance.now();longTasks.length=0})
  await p.waitForTimeout(10200)
  if(session){
    const {profile}=await session.send('Profiler.stop')
    const nodes=profile.nodes.sort((a,b)=>b.hitCount-a.hitCount).slice(0,15)
    console.log('CPU self samples',nodes.map(n=>[n.callFrame.functionName,n.callFrame.lineNumber,n.callFrame.columnNumber,n.hitCount]))
  }
  const result=await p.evaluate(()=>{
    const cam=storyTest.story.cam
    trace.measuring=false
    const stat=a=>{
      if(!a.length)return null
      a.sort((a,b)=>a-b)
      return {n:a.length,ms:[.5,.95,1].map(k=>+a[Math.ceil(a.length*k)-1].toFixed(2))}
    }
    return {timing:pulso.timing,stalls:window.stalls,device:cam.poseDevice,dual:!!cam.second,sourceToVideo:stat(trace.lag),sourceToNextRAF:stat(trace.present),
      fighters:stat(trace.actor),hits:trace.hits,cuts:trace.lost,long:longTasks.map(([t,v])=>[Math.round(t-trace.start),v])}
  })
  if(result.stalls)console.log(result.stalls.slice(-30))
  console.log(result.device,result.dual?'dual':'single','source → video',result.sourceToVideo,'source → next RAF',result.sourceToNextRAF)
  console.log('CPU fighters',result.fighters,'synthetic',result.hits,'long tasks',result.long,'holds',result.cuts)
  await p.keyboard.press('Escape')
  await press('timing')
  const summary=await p.locator('#fightStats').innerText()
  console.log(summary)
  await press('timingCopy')
  await p.waitForFunction(()=>document.querySelector('#copiedTimes')?.textContent)
  await press('timingBack');await press('resume')
  await p.keyboard.press('F3')
  assert.ok(await p.evaluate(()=>{releaseTest();return !pulso.timing&&!storyTest.story.cam.timing}))
  assert.deepEqual(errors,[])
  assert.ok(result.timing.draws>50)
  for(const key of ['frame','cpu','copy','video','infer','map','dispatch','logic','submit']){
    assert.ok(result.timing.series[key]?.n>20,key)
    assert.ok(result.timing.series[key].p95>=result.timing.series[key].p50,key)
  }
  assert.ok(result.sourceToVideo?.n>20&&result.sourceToNextRAF?.n>20,'paired timestamps')
  assert.ok(result.hits.length>=2)
}finally{await browser.close()}
