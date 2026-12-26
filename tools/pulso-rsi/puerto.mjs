// Run locally with node tools/pulso-rsi/puerto.mjs <label> [--bench].
// Use --before with a copy of the previous standalone web page in VIDEO_QA.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const args=process.argv.slice(2),label=args[0],before=args.includes('--before')
const bench=args.includes('--bench'),offline=args.includes('--offline')
const coverage=!before&&!args.includes('--matched')
assert.match(label,/^[a-z0-9-]+$/)
const q=process.env.VIDEO_QA||'qa/pulso-puerto'
mkdirSync(q,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const log={label,errors:[],samples:[],views:[]}
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 if(offline)await p.context().setOffline(true)
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,420));log.errors.push(m.text().slice(0,900))}})
 p.setDefaultTimeout(18000)
 const file=before?q+'/antes.html':offline?'Pulso.html':'docs/Pulso.html'
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.waitForFunction(()=>!!window.pulso)
 const press=async name=>p.locator('[data-act="'+name+'"]:visible').first().click()
 const shot=async name=>{
   await p.waitForTimeout(440)
   assert.equal(log.errors.length,0)
   const view=await p.evaluate(()=>{
     const v=pulso.view,a=storyTest.story.stage
     return {stats:a.fx.lens.stats,screen:pulso.screen,gym:v.inGym,port:v.harbor,view:a.prefs.pov,
       quality:pulso.profile.quality,objects:v.renderer.info.memory,exposure:v.renderer.toneMappingExposure,camera:v.camera.position.toArray()}
   })
   if(!before){
     if(name==='interior')assert.equal(view.port,false)
     if(name==='gym'||name==='menu')assert.ok(view.port&&view.gym)
     if(name==='ring'||name==='face')assert.equal(view.gym,false)
     if(name.startsWith('detail'))assert.equal(view.quality,Number(name.at(-1)))
   }
   log.views.push({name,...view});console.log(name,view.stats,view.camera)
   await p.screenshot({path:q+'/'+label+'-'+name+'.jpg',quality:94})
 }
 const measure=async mode=>{
   if(!bench)return
   const samples=await p.evaluate(async()=>{
     const samples=[]
     await new Promise(r=>setTimeout(r,3200))
     for(let run=0;run<3;run++){
       const times=[],start=performance.now()
       let last=0
       await new Promise(ok=>requestAnimationFrame(function next(){
         const now=performance.now()
         if(last)times.push(now-last)
         last=now
         if(now-start>=20000)ok()
         else requestAnimationFrame(next)
       }))
       const elapsed=last-start
       times.sort((a,b)=>a-b)
       const quantile=q=>times[Math.floor(q*times.length)]
       const slow=times.slice(-Math.ceil(.01*times.length))
       samples.push({elapsed,fps:times.length*1000/times.reduce((a,b)=>a+b),p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
        low:1000*slow.length/slow.reduce((a,b)=>a+b),peak:times.at(-1),slow:times.filter(x=>x>25).length})
     }
     return samples
   })
   log.samples.push({mode,samples});console.log(mode,samples)
 }
 const pov=async n=>p.evaluate(n=>storyTest.story.options.pov=n,n)
 await shot('home')
 await press('training');await press('bagMenu');await shot('menu')
 if(coverage){
   await press('harbor');await press('bag')
   await shot('interior'); await press('pause');await press('endPractice');await press('bagMenu');await press('harbor')
 }
 await press('bagDrill')
 await p.waitForFunction(()=>pulso.fight.bag?.frame>5)
 await shot('gym');await measure('gym')
 await p.keyboard.press('j')
 await p.waitForFunction(()=>pulso.fight.bag.correct===1)
 await shot('hit')
 await pov(2);await shot('pov');await pov(0)
 if(coverage){
   for(const n of [2,0,1]){
     await p.evaluate(n=>{pulso.profile.quality=n},n)
     await shot('detail'+n)
   }
   await p.setViewportSize({width:390,height:844});await shot('mobile')
   await p.setViewportSize({width:1280,height:720})
 }
 await press('pause');await press('home')
 await p.evaluate(()=>storyTest.practice())
 await p.waitForFunction(()=>pulso.fight?.state==='fight')
 await p.evaluate(()=>{const f=pulso.fight;f.opts.fixedMove=0;f.rng=7331;f.ready(60)})
 await shot('ring');await measure('ring')
 await pov(2);await shot('face')
 assert.equal(log.errors.length,0)
}finally{
 writeFileSync(q+'/'+label+'.json',JSON.stringify(log,null,2)+'\n')
 await browser.close()
}
