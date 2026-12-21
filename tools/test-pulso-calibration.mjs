import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
mkdirSync('qa/pulso-calibration',{recursive:true})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name.endsWith("Pulso.html")&&process.env.PULSO_HTML||name))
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
  await p.addInitScript(url=>{
    window.zoneLabels=[]
    const fillText=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...rest){
      if(this.canvas===window.storyTest?.cam.preview&&/^(ALTO|HIGH|GUARDIA|GUARD)$/.test(text))zoneLabels.push(text)
      return fillText.call(this,text,...rest)
    }
    let feed
    window.streams=[]
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('No necesitamos micrófono')
      if(window.rejectVideo)throw new DOMException('Denied','NotAllowedError')
      const c=document.createElement('canvas');c.width=640;c.height=480
      const ctx=c.getContext('2d'),img=new Image();img.src=url;await img.decode()
      clearInterval(feed)
      feed=setInterval(()=>{
        ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
        if(!window.blank)ctx.drawImage(img,img.width/4,0,img.width/4,img.height,217,6,206,464)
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
    return p.screenshot({path:'qa/pulso-calibration/'+name+'.jpg',quality:88})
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
  await p.setViewportSize({width:390,height:844})
  await capture('vertical')
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.setViewportSize({width:1120,height:630})
  await p.evaluate(()=>window.blank=true)
  await p.waitForSelector('[data-act=cameraGo]',{state:'hidden',timeout:5000})
  await p.evaluate(()=>window.blank=false)
  await p.waitForSelector('[data-act=cameraGo]',{state:'visible',timeout:6000})
  assert.deepEqual(await p.evaluate(()=>[storyTest.cam.learned,storyTest.cam.lastKey,zoneLabels.length]),[0,0,0])
  await press('calibrate')
  await status('calibrating');await status('ready')
  await press('camBack')
  await press('training');await press('bagMenu');await press('bag')
  await p.waitForFunction(()=>storyTest.fight?.state==='fight'&&storyTest.fight.bag?.frame>12&&!storyTest.fight.lost)
  await absent('#attack,#defense,#hotkeys')
  await capture('bolsa')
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
  assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)&&!storyTest.story.cam.worker))
  await press('camBack');await press('resume')
  await p.waitForSelector('#attack')
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('3D, calibración, controles, bolsa, combate, círculos y cierre OK')
}finally{await browser.close();server.close()}
