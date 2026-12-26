// Isolate the fight from harbour initialization and quality changes.
// Alternate the versions in a single browser for each 20s segment.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'

const folder=process.env.VIDEO_QA||'qa/pulso-puerto'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const results=[]
try{
 for(const label of ['final','control','control','final','final','control']){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const file=label==='control'?folder+'/antes.html':'docs/Pulso.html'
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(file).href+'#qa')
  await p.waitForFunction(()=>!!window.pulso)
  await p.evaluate(()=>storyTest.practice())
  await p.waitForFunction(()=>pulso.fight?.state==='fight')
  await p.evaluate(()=>{
    const f=pulso.fight
    storyTest.story.options.pov=0
    f.opts.fixedMove=0;f.rng=7331;f.ready(60)
  })
  await p.waitForTimeout(3300)
  const data=await p.evaluate(async()=>{
    const v=pulso.view,stage=storyTest.story.stage
    if(v.inGym||v.scene.getObjectByName('Puerto Sur · dársena oeste'))throw Error('Puerto activo')
    const draw=stage.draw,load=[],times=[],tasks=[]
    const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())tasks.push(e.duration)})
    observer.observe({entryTypes:['longtask']})
    stage.draw=function(...args){
      const a=performance.now()
      draw.apply(this,args)
      load.push(performance.now()-a)
    }
    let last
    await new Promise(resolve=>requestAnimationFrame(()=>{
      const t=last=performance.now()
      requestAnimationFrame(function frame(){
        const now=performance.now()
        times.push(now-last);last=now
        if(now-t>=20000)resolve();else requestAnimationFrame(frame)
      })
    }))
    stage.draw=draw;observer.disconnect()
    function stats(samples){
      samples.sort((a,b)=>a-b)
      const p=q=>+samples[Math.floor(q*samples.length)].toFixed(2)
      return {p50:p(.5),p95:p(.95),p99:p(.99),peak:+samples.at(-1).toFixed(2)}
    }
    return {fps:+(1000*times.length/times.reduce((a,b)=>a+b)).toFixed(2),
      raf:stats(times),stage:stats(load),tasks:tasks.length,longest:Math.max(...tasks,0),quality:pulso.profile.quality}
  })
  results.push({label,...data})
  console.log(label,data.fps,data.raf.p95,data.stage.p95,data.longest)
  assert.deepEqual(errors,[])
  await p.close()
  writeFileSync(folder+'/ring-aislado.json',JSON.stringify(results,null,2))
 }
}finally{await browser.close()}
