import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// MEMORIA=1 keeps calibration timings without writing the reference shots.
const memory=process.env.MEMORIA==='1'
if(!memory)mkdirSync('qa/pulso-calibration',{recursive:true})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name.endsWith("Pulso.html")&&process.env.PULSO_HTML||name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',
  args:['--enable-unsafe-swiftshader',...(memory?['--mute-audio']:[])]})

const errors=[]
try{
 for (const offline of process.env.OFFLINE?[true]:[false]){
  const p=await browser.newPage({viewport:{width:1120,height:630}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{
    if(m.type()==='error')console.log(m.text().slice(0,110))
    if(/multiple instances of three/i.test(m.text()))errors.push(m.text())
  })
  if(process.env.SINGLE==='1')await p.addInitScript(()=>{
    Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:2})
  })
  await p.addInitScript(url=>{
    window.zoneLabels=[]
    const fillText=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...rest){
      if(this.canvas===window.storyTest?.cam.preview&&/^(ALTO|HIGH|GUARDIA|GUARD)$/.test(text))zoneLabels.push(text)
      return fillText.call(this,text,...rest)
    }
    let feed
    window.streams=[]
    window.videoSizes=[]
    const post=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(msg,transfer){
      if(msg?.image&&videoSizes.length<900)videoSizes.push([msg.image.width,msg.image.height])
      return post.call(this,msg,transfer)
    }
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('No necesitamos micrófono')
      if(window.rejectVideo)throw new DOMException('Denied','NotAllowedError')
      const c=document.createElement('canvas');c.width=640;c.height=480
      const ctx=c.getContext('2d'),img=new Image();img.src=url;await img.decode()
      window.changeFormat=(width,height)=>{c.width=width;c.height=height;videoSizes.length=0}
      clearInterval(feed)
      feed=setInterval(()=>{
        const scale=c.height/480
        ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,c.width,c.height)
        if(!window.blank)ctx.drawImage(img,img.width/4,0,img.width/4,img.height,(c.width-206*scale)/2,6*scale,206*scale,464*scale)
      },42)
      const stream=c.captureStream(24)
      streams.push(stream)
      return stream
    }
  },'data:image/webp;base64,'+readFileSync('src/desnivel/poses.webp').toString('base64'))
  if(offline)await p.context().setOffline(true)

  const prefix=process.env.PUB?'https://gatdeguin.github.io/Juegos/':base
  const file=offline?pathToFileURL('Pulso.html').href:prefix+'Pulso.html'
  await p.goto(file+'?prueba=ring-'+Date.now()+'#qa')
  await p.waitForFunction(()=>window.storyTest)

  const press=async act=>p.locator('[data-act="'+act+'"]').first().click({timeout:5000})
  const status=state=>p.waitForFunction(s=>storyTest.cam.status===s,state,{timeout:15000})
  const capture=async name=>{
    await p.waitForTimeout(310)
    if(!memory)return p.screenshot({path:'qa/pulso-calibration/'+name+'.jpg',quality:88})
  }
  const absent=async selector=>assert.equal(await p.locator(selector).count(),0,selector)
  await p.evaluate(()=>{pulso.profile.touch=true;pulso.profile.mirror=true;window.rejectVideo=true})
  await press('webcam')
  await press('link')
  await status('error')
  await absent('[data-act=stopCam],[data-act=calibrate],[data-act=cameraGo]')
  await p.evaluate(()=>{window.rejectVideo=false;window.blank=true})
  await press('link')
  await status('calibrating')
  await p.waitForTimeout(750)
  await absent('[data-act=calibrate],[data-act=cameraGo],[data-act=zoom]')
  await capture('calibrando')
  await p.evaluate(()=>window.blank=false)
  await status('ready')
  await capture('lista')
  await p.keyboard.press('F3')
  await p.waitForFunction(()=>/Webcam [1-9]\d* poses\/s · proceso \d+ ms/.test(document.querySelector('#meter').textContent),null,{timeout:5500})
  if(process.env.SINGLE==='1')assert.ok(await p.evaluate(()=>{
    const c=storyTest.story.cam
    return !c.second&&c.worker&&['CPU','GPU'].includes(c.poseDevice)
  }))
  const signal=await p.evaluate(()=>{
    const cam=storyTest.story.cam
    return [cam.poseRate(),cam.poseCosts.length,cam.poseCosts.every(v=>v.length===2&&v.every(Number.isFinite))]
  })
  assert.ok(signal[0].hz>0&&signal[0].ms>=0&&signal[1]<=144&&signal[2])
  await p.setViewportSize({width:390,height:844})
  await capture('vertical')
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.setViewportSize({width:1120,height:630})
  await p.evaluate(()=>window.blank=true)
  await p.waitForSelector('[data-act=cameraGo]',{state:'hidden',timeout:5000})
  await p.waitForFunction(()=>/buscando postura/.test(document.querySelector('#meter').textContent),null,{timeout:4000})
  await p.evaluate(()=>window.blank=false)
  await p.waitForSelector('[data-act=cameraGo]',{state:'visible',timeout:6000})
  assert.deepEqual(await p.evaluate(()=>[storyTest.cam.learned,storyTest.cam.lastKey,zoneLabels.length]),[0,0,0])
  await press('calibrate')
  await status('calibrating');await status('ready')
  await press('camBack')
  await press('training');await press('practice');await press('fixed')
  assert.match(await p.locator('[data-act=fixed]').innerText(),/clinch/i)
  await press('start')

  // Remove the avatar mid-hold. The tracker must lose it and freeze
  // the simulation, the grip and the round clock together.
  await p.waitForFunction(()=>{
    const f=pulso.fight,c=f?.duel?.clinch
    if(f?.lost||!c?.drill||!c.locked||c.age<17||c.lesson.attempts!==1)return false
    window.blank=true
    return true
  },null,{timeout:15000})
  await p.waitForFunction(()=>pulso.fight.lost,null,{timeout:5000})
  const clocks=()=>p.evaluate(()=>{
    const f=pulso.fight,c=f.duel.clinch
    return {frame:f.frame,age:c.age,left:f.left,locked:c.locked,lost:f.lost}
  })
  const frozen=await clocks()
  assert.ok(frozen.locked&&frozen.lost&&frozen.age>=17)
  await p.waitForTimeout(540)
  assert.deepEqual(await clocks(),frozen)
  await p.evaluate(()=>{window.blank=false})
  await p.waitForFunction(()=>{
    const f=pulso.fight,c=f.duel.clinch
    return !f.lost&&c.lesson.referee===1&&c.lesson.attempts===1
  },null,{timeout:8000})

  // Only the second grip receives a deliberate right step. Move every
  // joint by the same 163 mm so neither hand is thrown as a punch.
  const restore=await p.evaluateHandle(()=>{
    const box=storyTest.story.cam.box,snapshot=box.snapshot
    const own=Object.hasOwn(box,'snapshot')
    let shifted=0
    box.snapshot=function(t){
      const pose=snapshot.call(this,t),c=pulso.fight.duel.clinch
      if(!pose||!c.locked||c.age<10||c.lesson.attempts!==2)return pose
      const moved=Array.from(pose)
      for(const i of [2,5,8,11,14,17,20])moved[i]+=163
      shifted++
      return moved
    }
    return ()=>{
      if(own)box.snapshot=snapshot
      else delete box.snapshot
      return shifted
    }
  })
  let shifted
  try{
    await p.waitForFunction(()=>{
      const c=pulso.fight.duel.clinch
      return c.lesson.attempts===2&&!c.busy
    },null,{timeout:9000})
  }finally{
    shifted=await restore.evaluate(reset=>reset())
    await restore.dispose()
  }
  assert.ok(shifted>0)
  await press('pause')
  const result=await p.evaluate(()=>{
    const f=pulso.fight,c=f.duel.clinch
    return {reason:c.lesson.last,side:c.escape,escapes:c.lesson.escapes,referee:c.lesson.referee,
      points:[f.player.points,f.enemy.points],thrown:f.stats.thrown,landed:f.stats.landed,received:f.stats.received}
  })
  assert.deepEqual(result,{reason:'side',side:1,escapes:1,referee:1,
    points:[0,0],thrown:0,landed:0,received:0})
  await press('endPractice')
  assert.deepEqual(await p.locator('#ui .stats b').allTextContents(),['2','0','0','2','1','1'])
  await press('training');await press('bagMenu');await press('bag')
  await p.waitForFunction(()=>storyTest.fight?.state==='fight'&&storyTest.fight.bag?.frame>12&&!storyTest.fight.lost)
  await absent('#attack,#defense,#hotkeys')
  await capture('bolsa')
  await p.waitForFunction(()=>/FPS.+\nWebcam [1-9]\d* poses/.test(document.querySelector('#meter').textContent),null,{timeout:5000})
  await p.keyboard.press('F3')
  await p.waitForFunction(()=>document.querySelector('#meter').textContent==='')
  // Same static source, different projections. No false punch, no upscaling,
  // no motion inferred between a stale landscape wrist and a portrait one.
  const score=()=>p.evaluate(()=>[storyTest.fight.stats.thrown,storyTest.fight.stats.landed])
  const before=await score()
  const spans=[]
  await p.evaluate(()=>{
    const cam=storyTest.story.cam,pump=cam.pump
    window.projections=[]
    cam.pump=function(...args){
      const previous=cam.captureRatio
      pump.apply(this,args)
      if(previous!==cam.captureRatio){
        const t=this.tracker
        projections.push(!this.box.ready&&t.sampleAt.every(n=>n<0)&&t.points.every(row=>!row.length)&&
          t.filtered.every(row=>!row.length)&&t.history.every(row=>!row.length)&&!this.poseCosts.length)
      }
    }
  })
  for(const [w,h] of [[360,640],[480,480],[640,360],[640,480]]){
    await p.evaluate(([w,h])=>changeFormat(w,h),[w,h])
    await p.waitForFunction(([w,h])=>{
      const {cam,story,fight}=storyTest
      return cam.video.videoWidth===w&&cam.video.videoHeight===h&&
        story.cam.captureRatio===w/h&&cam.canPlay&&!fight.lost
    },[w,h],{timeout:9000})
    const {span,sizes,ratio}=await p.evaluate(()=>({
      span:storyTest.story.cam.box.base.span,sizes:videoSizes.slice(-5),
      ratio:storyTest.cam.previewRatio
    }))
    spans.push(span)
    assert.equal(ratio,w/h)
    assert.ok(sizes.length&&sizes.every(([x,y])=>x<=w&&y<=h&&Math.abs(x/y-w/h)<.01),JSON.stringify(sizes))
    assert.deepEqual(await score(),before)
  }
  assert.deepEqual(await p.evaluate(()=>projections),[true,true,true,true])
  assert.ok(Math.max(...spans)/Math.min(...spans)<1.14,JSON.stringify(spans))
  await press('pause');await press('webcam')
  await press('cameraGo')
  await p.waitForFunction(()=>pulso.screen==='fight')
  await p.evaluate(()=>storyTest.practice())
  await p.waitForFunction(()=>!!storyTest.fight?.ring&&!storyTest.fight.lost)
  await absent('#attack,#defense,#hotkeys')
  assert.deepEqual(await p.evaluate(()=>[zoneLabels.length,storyTest.cam.sensors.mask,streams.length]),[0,0,1])
  await capture('ring')
  await press('pause');await press('webcam');await press('boxing3d')
  await status('align')
  await p.waitForFunction(()=>zoneLabels.length>0)
  await capture('circulos')
  await press('calibrate');await status('ready')
  assert.ok(await p.evaluate(()=>storyTest.cam.learned>=5))
  await press('boxing3d');await status('calibrating');await status('ready')
  await press('stopCam')
  await status('off')
  assert.ok(await p.evaluate(()=>!storyTest.story.cam.poseCosts.length))
  assert.ok(await p.evaluate(()=>streams.length===1&&!storyTest.story.cam.worker&&
    streams.every(s=>!s.active&&s.getTracks().every(t=>t.readyState==='ended'))))
  await press('camBack');await press('resume')
  await p.waitForSelector('#attack')
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('3D, calibración, clinch con pérdida y regreso, controles, bolsa, combate, círculos y cierre OK')
}finally{await browser.close();server.close()}
