import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {step,createRace,blocks} from '../src/desnivel/race.mjs'
import {RiderPose} from '../src/desnivel/pose.mjs'

function testGestures(){
  const p=new RiderPose()
  const neutral={depth:0,tilt:0,lean:0,l:.92,r:.92,size:.7,shoulder:.22,hip:.5,hands:-.14}
  let now=50
  const frame=(props={})=>{now+=50;p.feed({...neutral,...props},now);return p.take(now)}
  for(let i=0;i<40;i++)frame()
  assert.ok(p.neutral)
  for(let i=0;i<12;i++)frame({hip:.57,shoulder:.30})
  assert.ok(p.out.go>.9)
  assert.equal(frame().jump,false)
  for(let i=0;i<12;i++)frame({lean:.34})
  assert.ok(p.out.brake>.9&&p.out.go<.1)
  for(const dir of [1,-1]){
    for(let i=0;i<10;i++)frame({depth:dir*.95})
    assert.ok(p.out.turn*dir>.8)
  }
  assert.equal(frame({hip:.45,l:.84,r:.85}).jump,true)
  assert.equal(frame({hip:.43,l:.82,r:.83}).jump,false)
  for(let i=0;i<8;i++)frame({hip:.566,shoulder:.29})
  p.feed(null,now+20)
  assert.equal(frame({hip:.513,l:.85,r:.85}).jump,true)
  assert.equal(frame({hip:.491,l:.83,r:.84}).jump,false)
  for(let i=0;i<6;i++)frame()
  let swaps=0
  for(let i=0;i<44;i++){
    frame({hands:.15})
    if(p.handsUp(now))swaps++
  }
  assert.equal(swaps,1)
  frame()
  for(let i=0;i<19;i++)frame({hands:.15})
  assert.equal(p.handsUp(now),true)
  for(let i=0;i<12;i++)frame({tilt:-.21})
  assert.ok(p.out.turn<-.9)
  assert.deepEqual(p.take(now+600),{go:0,turn:0,brake:0,jump:false})
}
function driver(r,obstacles,detour=false){
  const next=obstacles.find(([s])=>s>=r.s-1.25&&s<r.s+20)
  const goal=next?(next[1]<0?1:-1)*1.9:detour&&r.s>=700&&r.s<760?-3:0
  return {turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:1,brake:0,jump:!detour&&r.s>733&&r.s<740}
}
testGestures()
for(const bypass of [false,true]){
  const r=createRace()
  for(let i=0;i<24000&&!r.done;i++)step(r,driver(r,blocks,bypass),1/120)
  console.log('Praga',bypass?'puente':'salto',r.t.toFixed(3),'s',r.falls,'caídas')
  assert.ok(r.done&&r.best>10&&r.splits.length===2&&r.falls===0)
}
const fall={...createRace(),s:69,x:-2.5,v:14}
for(let i=0;i<1800&&!fall.reset;i++)step(fall,{go:1,brake:0,turn:0,jump:false},1/120)
assert.ok(fall.falls>0)
if(process.argv.includes('--physics'))process.exit(0)

const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
mkdirSync('qa/desnivel',{recursive:true})
try{
 for(const offline of [true,false]){
  const p=await browser.newPage({viewport:{width:1120,height:630}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,170))})
  p.on('request',req=>{if(req.url().startsWith('http')&&!req.url().startsWith(base))errors.push(req.url())})
  const snap=k=>p.screenshot({path:'qa/desnivel/'+k+'.jpg',quality:91})
  const screen=k=>p.waitForSelector('main[data-page="'+k+'"]')
  await p.addInitScript(url=>{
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
  const file=offline?'Desnivel-Offline.html':'Desnivel.html'
  await p.goto((offline?pathToFileURL(file).href:base+file)+'#qa')
  await screen('home')
  assert.equal(await p.evaluate(()=>streams.length),0)
  await p.evaluate(()=>document.fonts.ready)
  await snap('home')
  await p.click('#keyboard');await p.click('#pov');await snap('map');await p.click('#start')
  await screen('ride')
  await snap('start')
  await p.waitForFunction(()=>__dh.count===0)
  await p.keyboard.down('ArrowUp');await p.waitForFunction(()=>__dh.r.v>3)
  await p.keyboard.press('Space')
  await p.waitForFunction(()=>__dh.r.air)
  await p.keyboard.up('ArrowUp')
  await p.keyboard.press('c')
  assert.equal(await p.evaluate(()=>__dh.view),'chase')
  await p.keyboard.press('Escape');await screen('pause');await snap('pause')
  await p.click('#resume')
  await p.evaluate(([fn,blocks])=>{
    const drive=eval('('+fn+')')
    __dh.simulate(r=>drive(r,blocks),1280)
  },[String(driver),blocks])
  await screen('result')
  assert.ok(await p.evaluate(()=>__dh.r.done&&__dh.record.time>40))
  await snap('result');await p.click('#replay');await screen('replay')
  await p.click('#swap');await p.click('#toggle');await snap('highlight')
  assert.ok(readFileSync('qa/desnivel/highlight.jpg').length>65000,'Verificar la imagen 3D en la repetición')
  await p.click('#exit')
  await p.click('#home');await p.click('#cam');await p.click('#start')
  await p.waitForFunction(()=>__dh.page==='error'||__dh.camera?.pose.neutral,null,{timeout:30000}).catch(()=>{})
  console.log(file,await p.evaluate(()=>[__dh.page,__dh.camera?.pose.neutral,document.querySelector('#detect')?.textContent]))
  await snap('webcam')
  assert.ok(await p.evaluate(()=>!!__dh.camera?.pose.neutral))
  if(offline){
    await p.setViewportSize({width:390,height:844});await snap('mobile-webcam')
    await p.setViewportSize({width:1120,height:630})
  }
  await p.click('#continue');await screen('test');await snap('gestures')
  if(offline){
    await p.setViewportSize({width:390,height:844});await snap('mobile-gestures')
    await p.setViewportSize({width:1120,height:630})
  }
  await p.click('#go')
  await screen('ride')
  await p.evaluate(()=>{
    const p=__dh.camera.pose,feed=p.feed.bind(p)
    window.hands={hands:.18}
    p.feed=(m,now)=>feed(m?{...m,...window.hands}:m,now)
  })
  await p.waitForFunction(()=>__dh.view==='pov')
  await p.waitForTimeout(1100)
  assert.equal(await p.evaluate(()=>__dh.view),'pov')
  await p.evaluate(()=>window.hands={rest:.12})
  await screen('pause')
  await p.evaluate(()=>window.hands={hands:.18})
  await screen('ride')
  await p.evaluate(()=>window.blank=true)
  await screen('pause')
  await p.click('#manual')
  assert.equal(await p.evaluate(()=>streams.at(-1).getTracks()[0].readyState),'ended')
  await p.click('#pause');await p.click('#home')
  await p.evaluate(()=>window.rejectVideo=true)
  await p.click('#cam');await p.click('#start');await screen('error')
  await p.click('#manual');await screen('ride')
  await p.click('#pause');await p.click('#home')
  await p.setViewportSize({width:390,height:844});await snap('mobile')
  await p.click('#keyboard');await snap('mobile-map')
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Desnivel OK')
}finally{await browser.close();server.close()}
