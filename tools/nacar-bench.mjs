import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [source='Nacar.html',out='qa/nacar/rendimiento.json',quality='high',reps='3',section='start']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome'})
const viewport={width:1280,height:720}
const page=await browser.newPage({viewport,offline:true})
const report={source,quality,section,viewport,browser:browser.version(),runs:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,240))})
const cdp=await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]))
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,1))
const round=v=>+v.toFixed(3)
function stats(s){
  const sorted=s.slice().sort((a,b)=>a-b)
  const q=n=>sorted[Math.min(sorted.length-1,Math.floor(n*sorted.length))]
  return {avg:round(sorted.reduce((a,b)=>a+b,0)/sorted.length),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
}
function summary(rows){
  const intervals=rows.map(r=>r[1]),total=intervals.reduce((a,b)=>a+b,0)
  const slow=intervals.slice().sort((a,b)=>b-a).slice(0,Math.ceil(rows.length*.01))
  const gpu=rows.map(r=>r[4]).filter(v=>v>0)
  return {seconds:round(total/1000),fps:round(1000*rows.length/total),frames:rows.length,
    low1:round(1000/stats(slow).avg),dropped:intervals.reduce((a,n)=>a+Math.max(0,Math.round(n/(1000/60))-1),0),
    frame:stats(intervals),inputToState:stats(rows.map(r=>r[2])),submit:stats(rows.map(r=>r[3])),gpu:gpu.length?stats(gpu):null}
}
try{
  await page.addInitScript(({quality,section})=>{
    try{localStorage.setItem('nacar.quality',quality)}catch{}
    const request=requestAnimationFrame.bind(window)
    let start,prev,record,gl,ext,pending=[]
    window.measuring=false
    window.samples=[]
    window.requestAnimationFrame=callback=>request(t=>{
      if(!window.measuring||window.diveState?.().state!=='play')return callback(t)
      const canvas=document.getElementById('ocean')
      if(!gl){
        gl=canvas.getContext('webgl2');ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      }
      const {game}=diveState()
      if(game!==record){
        record=game;start=t;prev=t;pending=[]
        if(section==='deep'){
          game.distance=80
          game.zone=1
          game.speed=3.5
          game.depth=14.4
          for(const item of game.objects)if(item.z<80)item.done=true
        }
      }
      const s=game.time
      const x=.5+.32*Math.sin(.92*s+.2),y=.5+.3*Math.sin(1.13*s)
      const event=new PointerEvent('pointermove',{clientX:innerWidth*x,clientY:innerHeight*y,isPrimary:true,pointerId:1})
      let q
      if(ext&&pending.length<9&&samples.length%6===0){
        q=gl.createQuery()
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      }
      const begin=performance.now()
      canvas.dispatchEvent(event)
      const read=performance.now()
      callback(t)
      const end=performance.now()
      if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
      let gpu=0
      if(ext&&pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const done=pending.shift()
        if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu=gl.getQueryParameter(done,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(done)
      }
      if(t>prev)samples.push([t-start,t-prev,read-begin,end-begin,gpu,game.distance].map(v=>+v.toFixed(3)))
      prev=t
    })
  },{quality,section})
  const opened=Date.now()
  await page.goto(pathToFileURL(source).href+'?qa')
  await page.evaluate(()=>document.fonts.ready)
  report.menuMs=Date.now()-opened
  const started=Date.now()
  await page.click('#manual')
  await page.waitForFunction(()=>diveState().game?.time>.05,null,{timeout:60000})
  report.startMs=Date.now()-started
  report.renderer=await page.evaluate(()=>{
    const gl=document.getElementById('ocean').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],hdr:!!gl.getExtension('EXT_color_buffer_float')}
  })
  console.log('Calentamiento',report.renderer,report.startMs)
  await page.waitForFunction(()=>diveState().game.time>5.2)
  if(section==='deep'){
    await page.evaluate(()=>{
      const {game:g}=diveState()
      g.distance=80
      for(const o of g.objects)if(o.z<80)o.done=true
    })
    await page.waitForFunction(()=>diveState().game.distance>100)
  }
  for(let i=0;i<+reps;i++){
    await page.keyboard.press('Escape')
    await page.click('#actions button:last-child')
    await page.evaluate(()=>{window.samples=[];window.measuring=true})
    const initial=await metrics()
    await page.click('#manual')
    await page.waitForFunction(()=>samples.at(-1)?.[0]>=20300||diveState().state==='end',null,{timeout:50000,polling:100})
    const final=await metrics()
    const data=await page.evaluate(()=>{window.measuring=false;const {game}=diveState();return {samples,end:[game.time,game.distance,game.pearls,game.air]}})
    const {samples,end}=data
    const run={...summary(samples),end,mainPct:round(100000*(final.TaskDuration-initial.TaskDuration)/samples.at(-1)[0]),heapMB:round(final.JSHeapUsedSize/1048576),samples}
    report.runs.push(run);save()
    console.log(i+1,run.seconds,run.fps,run.frame,run.low1,run.dropped,run.end.slice(0,2))
    assert.ok(run.seconds>=20)
  }
  assert.deepEqual(report.errors,[])
}finally{save();await browser.close()}
