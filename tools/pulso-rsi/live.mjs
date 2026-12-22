import {createServer} from 'node:http'
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
mkdirSync(folder,{recursive:true})
// Optional local A/B test with the same captureStream, browser and tracker.
const version=process.env.QA_BUILD
if(version){
  assert.match(version,/^[a-z0-9_-]+$/i)
  assert.ok(!process.env.PUB&&!process.env.OFFLINE)
  assert.ok(existsSync(resolve(folder,'game-'+version+'.html')))
}
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  const archived=version&&name===resolve('docs','Pulso.html')
  const tracker=version&&resolve(folder,'tracker-'+version+'.js')
  const previous=tracker&&name===resolve('docs','tracker.js')&&existsSync(tracker)
  res.end(readFileSync(previous?tracker:archived?resolve(folder,'game-'+version+'.html'):name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]
try{
 for (const offline of process.env.OFFLINE?[true]:[false]){
  const p=await browser.newPage({viewport:{width:1120,height:630}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))})
  const source=readFileSync(folder+'/8477582.mp4').toString('base64')
  await p.addInitScript(url=>{
    window.streams=[]
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('audio')
      const c=document.createElement('canvas');c.width=640;c.height=360
      const ctx=c.getContext('2d'),v=window.playerVideo=document.createElement('video')
      v.muted=true;v.playsInline=true;v.src='data:video/mp4;base64,'+url
      await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=reject})
      v.currentTime=1.15;await new Promise(ok=>v.onseeked=ok);function draw(){
        ctx.fillStyle='#323232';ctx.fillRect(0,0,640,360)
        ctx.drawImage(v,219,0,202,360)
        requestAnimationFrame(draw)
      }
      draw()
      const stream=c.captureStream(25);streams.push(stream);return stream
    }
  },source)
  // Inspect only the Web Audio output of the game. The input video is muted.
  if(process.env.QA_AUDIO)await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination&&!window.mix){
        const bus=this.context.createMediaStreamDestination()
        connect.call(this,bus)
        const chunks=[]
        const capture=window.mix=new MediaRecorder(bus.stream)
        capture.ondataavailable=e=>chunks.push(e.data)
        window.takeMix=async()=>{
          await new Promise(ok=>{capture.onstop=ok;capture.stop()})
          const blob=new Blob(chunks,{type:capture.mimeType})
          const reader=new FileReader()
          return new Promise((ok,fail)=>{
            reader.onload=()=>ok(reader.result.split(',')[1])
            reader.onerror=fail
            reader.readAsDataURL(blob)
          })
        }
      }
      return connect.call(this,target,...args)
    }
  })
  if(offline)await p.context().setOffline(true)
  const prefix=process.env.PUB?'https://gatdeguin.github.io/Juegos/':base
  const file=offline?pathToFileURL('Pulso.html').href:prefix+'Pulso.html'
  await p.goto(file+'?qa='+Date.now()+'#qa')
  await p.waitForFunction(()=>window.storyTest)
  const press=async act=>p.locator('[data-act="'+act+'"]').first().click({timeout:10000})
  const trace=async name=>{
    const label=(process.env.TAG||'now')+'-'+name
    assert.match(label,/^[a-z0-9_-]+$/i)
    await p.evaluate(()=>{
      const v=playerVideo,b=storyTest.story.cam.box
      const orig=b.ingest.bind(b)
      window.records=[]
      b.ingest=(...args)=>{
        orig(...args)
        const f=pulso.fight
        records.push([v.currentTime,b.frame,f.stats.thrown,f.stats.landed,f.ring?.notice?.side,f.ring?.notice?.zone,f.bag?.offset,performance.now()-args[0].time])
      }
      window.mix?.start()
      return v.play()
    })
    await p.waitForFunction(()=>playerVideo.currentTime>2.66)
    await p.screenshot({path:folder+'/'+label+'.jpg',quality:94})
    await p.waitForFunction(()=>playerVideo.currentTime>11.9)
    const rows=await p.evaluate(()=>{playerVideo.pause();return records})
    if(process.env.QA_AUDIO){
      const audio=await p.evaluate(()=>takeMix())
      writeFileSync(folder+'/'+label+'.webm',Buffer.from(audio,'base64'))
    }
    const log=rows.filter((r,i)=>i&&r[2]!==rows[i-1][2]).map(r=>[Math.round(r[0]*25),...r.slice(2,6)])
    const sorted=rows.map(r=>r[7]).sort((a,b)=>a-b)
    const delegate=await p.evaluate(()=>storyTest.story.cam.poseDevice||"CPU")
    const stats={label,delegate,n:rows.length,log,median:sorted[sorted.length>>1],p95:sorted[Math.floor(sorted.length*.95)]}
    console.log(stats)
    writeFileSync(folder+'/'+label+'.json',JSON.stringify({stats,rows}))
    assert.ok(rows.length>35&&log.length>0,'Se perdió la secuencia de golpes')
    if(name==='bag'||process.argv.includes('open')){
      assert.ok(rows.some(r=>r[3]>0),'No hubo contacto con el blanco')
    }else{
      // A blocked attack counts as contact but never as damage.
      assert.ok(log.some(r=>['glove','arm','head','body'].includes(r[4])))
    }
  }
  await press('webcam');await press('link')
  await p.waitForFunction(()=>storyTest.cam.status==='ready',null,{timeout:30000})
  await press('camBack')
  if(process.argv.includes('bag')){
    await press('training');await press('bagMenu');await press('bag')
    await p.waitForFunction(()=>storyTest.fight?.state==='fight'&&storyTest.fight.bag?.frame>12&&!storyTest.fight.lost)
    await trace('bag')
  }else{
    await p.evaluate(()=>storyTest.practice())
    await p.waitForFunction(()=>!!storyTest.fight?.ring&&!storyTest.fight.lost)
    if(process.argv.includes('open')){
      await p.evaluate(()=>{
        const f=pulso.fight
        f.ready(1000);f.enemy.high=false;f.open=1000
      })
    }
    await trace(process.argv.includes('open')?'open':'ring')
  }
  await p.evaluate(()=>storyTest.cam.stop())
  assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)))
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
