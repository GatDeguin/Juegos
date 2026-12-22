// Browser clock + keyboard events. The controller only reads telemetry.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {blocks} from '../src/desnivel/race.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const online=process.argv.includes('--publicado')
const site='https://gatdeguin.github.io/Juegos/'
const sha=data=>createHash('sha256').update(data).digest('hex')
const dest=process.env.DESNIVEL_QA||'qa/desnivel/rsi/'
fs.mkdirSync(dest,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.error)
 let deployment
 if(online){
   const menu=await p.goto(site+'?check='+Date.now(),{timeout:60000})
   assert.ok(menu.ok())
   const links=await p.locator('nav a').evaluateAll(list=>list.map(a=>a.href))
   assert.equal(new Set(links).size,13)
   for(const url of links){
     assert.ok(url.startsWith(site))
     const response=await p.request.head(url)
     assert.ok(response.ok(),url+' '+response.status())
   }
   const url=await p.locator('nav a[data-bike]').evaluate(a=>a.href)
   assert.equal(url,site+'Desnivel.html')
   const local=sha(fs.readFileSync('docs/Desnivel.html'))
   const res=await p.goto(url+'?v='+local.slice(0,12)+'#qa',{timeout:90000})
   assert.ok(res.ok())
   const served=sha(await res.body())
   assert.equal(served,local,'La versión pública difiere de la probada')
   deployment={url,sha256:served,links:links.length}
   console.log(deployment)
 }else await p.goto(pathToFileURL('docs/Desnivel.html').href+'#qa')
 await p.click('#keyboard');await p.click('#start')
 await p.waitForFunction(()=>__dh.count===0)
 const report=await p.evaluate(blocks=>new Promise(resolve=>{
  const start=performance.now(),trace=[],keys=new Set(),intervals=[]
  let last=start,switched=false
  function emit(k,on){
   if(keys.has(k)===on)return
   if(on)keys.add(k);else keys.delete(k)
   window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k,bubbles:true}))
   trace.push([Math.round(performance.now()-start),__dh.r.s,k,on])
  }
  function tick(now){
    const r=__dh.r
    intervals.push(now-last);last=now
    const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+19)
    const goal=next?(next[1]<0?1:-1)*1.96:0
    const steer=goal-r.x-.16*r.vx-r.steer*.61
    emit('w',true);emit('a',steer<-.27);emit('d',steer>.27)
    emit(' ',r.s>732&&r.s<740)
    if(!switched&&r.s>=745){emit('c',true);emit('c',false);switched=true}
    if(r.done||now-start>150000){
      intervals.sort((a,b)=>a-b)
      const q=f=>intervals[Math.floor(intervals.length*f)]
      resolve({done:r.done,falls:r.falls,time:r.t,wallMs:now-start,progress:r.s,view:__dh.view,frames:intervals.length,p50:q(.5),p95:q(.95),trace})
    }else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 }),blocks)
 if(online){
   await p.waitForSelector('#replay');await p.screenshot({path:dest+'publicada.jpg'})
   await p.click('#replay');await p.click('#exit')
   await p.click('#restart');await p.waitForSelector('#world:visible')
   report.deployment=deployment
 }
 fs.writeFileSync(dest+(online?'publicada':'realtime')+'.json',JSON.stringify(report))
 console.log({...report,trace:report.trace.length})
 if(!report.done)process.exitCode=1
}finally{await b.close()}
