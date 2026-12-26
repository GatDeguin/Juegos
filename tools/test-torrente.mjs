import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fresh,advance,step,length,gates,score,mix,clamp} from '../src/torrente/course.mjs'
import {measure,Rower} from '../src/torrente/pose.mjs'
const folder='qa/torrente/'
mkdirSync(folder,{recursive:true})
const rower=new Rower()
let t=0
function move(turn,hand,n=14){
 for(let j=0;j<n;j++){
  const p=[]
  p[11]={x:.6,y:.5-turn*.05}
  p[12]={x:.4,y:.5+turn*.05}
  p[15]={x:.7,y:hand}
  rower.feed(measure(p,1.33),t+=33)
 }
}
move(0,.72,40);assert.ok(rower.read(t).ready)
move(-1,.72);assert.ok(rower.read(t).turn<-.9)
move(1,.32);assert.ok(rower.read(t).turn>.9)
move(0,.75,1);assert.ok(rower.read(t).paddle)
assert.equal(rower.read(t+1800).lost,true)
assert.equal(rower.read(t+1800).turn,0)
assert.equal(measure([],1),null)
function run(auto){
 const f=fresh(),events={}
 while(!f.done&&f.t<280){
  const next=gates[f.next]||{s:length,u:0},last=gates[f.next-1]||{s:0,u:0}
  const u=mix(last.u,next.u,clamp((f.s-last.s+f.speed*.17)/(next.s-last.s)))
  advance(f,{turn:auto?(.6*(u-f.u)-.04*f.vel):0,paddle:auto},step,k=>{events[k]=(events[k]||0)+1})
  assert.ok(Number.isFinite(f.y))
 }
 assert.ok(f.done);assert.equal(f.s,length);assert.equal(events.land,4)
 assert.equal(events.jump,4);assert.equal(events.finish,1);assert.equal(f.next,gates.length)
 console.log('Course',f.t.toFixed(1),f.passed,f.hit,events)
 if(auto)assert.equal(f.passed,gates.length)
 return score(f)
}
assert.ok(run(true)<run(false))
const types={html:'text/html',js:'text/javascript',wasm:'application/wasm',task:'application/octet-stream'}
const srv=createServer((req,res)=>{
 const file=req.url.slice(1)
 if(!['Torrente.html','vision/wasm/vision_wasm_internal.js','models/pose.task','vision/wasm/vision_wasm_internal.wasm'].includes(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[file.split('.').at(-1)]})
 res.end(readFileSync('docs/'+file))
})
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const offline of [true,false]){
  const prefix=offline?'local-':'web-'
  const p=await browser.newPage({viewport:{width:1024,height:576}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite XNNPACK delegate')){console.log(m.text().slice(0,220));errors.push(m.text().slice(0,220))}})
  await p.addInitScript(source=>{
   window.tracks=[]
   navigator.mediaDevices.getUserMedia=async opts=>{
    if(opts.audio!==false)throw Error('No microphone allowed')
    if(window.deny)throw new DOMException('Permission denied','NotAllowedError')
    const canvas=document.createElement('canvas'),im=new Image()
    im.src=source;await im.decode()
    canvas.width=640;canvas.height=480
    const ctx=canvas.getContext('2d')
    const id=setInterval(()=>{
     ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
     if(!window.blank){
      const size=im.width/3
      ctx.save();ctx.translate(320,240);ctx.rotate(window.tilt||0);ctx.scale(-1,1)
      ctx.drawImage(im,0,0,size,size,-240,-240,480,480)
      ctx.restore()
     }
    },40)
    const stream=canvas.captureStream(25)
    const track=stream.getVideoTracks()[0]
    tracks.push(track)
    const stop=track.stop.bind(track)
    track.stop=()=>{clearInterval(id);stop()}
    return stream
   }
  },'data:image/webp;base64,'+readFileSync('tools/brava-fixture.webp').toString('base64'))
  const mode=state=>p.waitForFunction(state=>window.torrente.mode===state,state,{timeout:22000})
  const button=name=>p.click('#content [data-action='+name+']')
  const snap=name=>p.screenshot({path:folder+prefix+name+'.jpg',quality:94})
  const fromDisk=offline||process.argv.includes('--disk')
  if(fromDisk)await p.context().setOffline(true)
  await p.goto((fromDisk?pathToFileURL(offline?'Torrente-Offline.html':'docs/Torrente.html').href:'http://127.0.0.1:'+srv.address().port+'/Torrente.html')+'#qa')
  await mode('home');await p.evaluate(()=>document.fonts.ready);await snap('home')
  assert.equal(await p.evaluate(()=>tracks.length),0)
  await p.click('#how');await mode('help');await button('back')
  await p.click('#setup');await p.check('input[name=still]');await button('back')
  await p.click('#webcam');await mode('calibrate')
  await p.waitForFunction(()=>torrente.camera.rower.progress>.1)
  await snap('calibration');await mode('ride')
  console.log(prefix,'calibrated',await p.evaluate(()=>torrente.camera.rower.base))
  await p.evaluate(()=>window.tilt=-.26)
  await p.waitForFunction(()=>torrente.state.turn>.4)
  await p.evaluate(()=>window.tilt=.26)
  await p.waitForFunction(()=>torrente.state.turn<-.4)
  await snap('motion')
  await p.evaluate(()=>window.blank=true)
  await mode('paused')
  const ds=await p.evaluate(()=>torrente.state.s)
  await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>torrente.state.s),ds)
  await button('keyboard');await mode('ride')
  assert.ok(await p.evaluate(()=>tracks.every(t=>t.readyState==='ended')))
  await p.keyboard.down('ArrowRight');await p.keyboard.down('Space')
  await p.waitForFunction(()=>torrente.state.turn>.5&&torrente.state.boost>0)
  await p.keyboard.up('Space');await p.keyboard.up('ArrowRight')
  await p.keyboard.press('Escape');await mode('paused')
  await snap('paused');await button('home')
  await p.evaluate(()=>window.deny=true)
  await p.click('#webcam');await mode('error');await snap('error')
  await button('keyboard');await mode('ride')
  await p.mouse.move(100,380);await p.mouse.down()
  await p.waitForFunction(()=>torrente.state.turn<-.4);await p.mouse.up()
  const stats=await p.evaluate(async()=>{
   let now=performance.now(),times=[]
   for(let i=0;i<50;i++){
    await new Promise(ok=>requestAnimationFrame(ok))
    const time=performance.now()
    times.push(time-now);now=time
   }
   return {median:times.sort((a,b)=>a-b)[25],p90:times[45],draw:torrente.stats}
  })
  console.log(prefix,stats)
  if(offline){
   for(const s of [492,546,979,2126,2240]){
    await p.evaluate(s=>torrente.seek(s),s)
    if(s===2126)await p.waitForFunction(()=>torrente.state.air?.t>.32)
    await snap('play-'+s)
   }
  }
  await p.evaluate(()=>torrente.seek(2398));await mode('result')
  await snap('finish')
  await button('restart');await mode('start')
  assert.equal(await p.evaluate(()=>torrente.state.passed),0)
  await p.click('#pause');await button('home')
  await p.setViewportSize({width:390,height:844})
  await snap('mobile')
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close();srv.close()}
