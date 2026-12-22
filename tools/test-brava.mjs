import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {create,step,contact,shape,section,wallAt} from '../src/brava/surf.mjs'
import {measure,Pose} from '../src/brava/pose.mjs'
import {drive,run} from './brava-cases.mjs'

const out='qa/brava/'
mkdirSync(out,{recursive:true})
function gestures(scale){
 const pose=new Pose(),p=[]
 const point=(i,x,y)=>p[i]={x:.5+x*scale,y:.5+y*scale}
 function send(t,turn=0,down=0,reach=0){
   for(const sign of [-1,1]){
     const i=sign===1?1:0
     point(11+i,-sign*.11-.1*turn,-.27+down*.111+sign*turn*.036)
     point(23+i,-sign*.08,down*.128)
     point(25+i,-sign*.14,.22+down*.01)
   }
   point(16,-.15-.21*reach-.1*turn,.11)
   pose.feed(measure(p),t)
 }
 for(let t=0;t<=2020;t+=40)send(t)
 assert.ok(pose.base)
 for(let i=1;i<80;i++){send(2020+i*25,.01*Math.sin(i));assert.equal(Math.abs(pose.out.turn),0)}
 let t=4050
 for(const d of [-1,1]){
   for(let i=0;i<20;i++)send(t+=35,d)
   assert.ok(pose.out.turn*d>.88)
 }
 for(let i=0;i<23;i++)send(t+=40,0,1,1)
 assert.ok(pose.out.reach>.95&&pose.out.low>.95)
 const tilt={...measure(p),tilt:.26}
 for(let i=0;i<15;i++)pose.feed(tilt,t+=40)
 assert.ok(Math.abs(pose.out.turn)<.1,'hombro bajo al rozar el agua')
 const lower=pose.out.handY
 p[16].y=p[12].y-.02*scale
 for(let i=0;i<18;i++)pose.feed(measure(p),t+=40)
 assert.ok(pose.out.handY-lower>.8,'La altura de la mano debe seguir la muñeca')
 // A deliberate left-hand hold switches view once. Gaps and short waves do not.
 let flips=0
 const raise=(n,high)=>{for(let i=0;i<n;i++){
   point(15,.28,high?-.35:.03)
   if(pose.feed(measure(p),t+=40))flips++
 }}
 raise(9,true);raise(8,false);assert.equal(flips,0)
 raise(42,true);assert.equal(flips,1)
 p[15].visibility=0
 for(let i=0;i<14;i++)pose.feed(measure(p),t+=40)
 raise(23,true);assert.equal(flips,1)
 raise(10,false);raise(20,true);assert.equal(flips,2)
 p[16].visibility=0
 for(let i=0;i<20;i++)pose.feed(measure(p),t+=40)
 assert.ok(pose.out.reach<.01)
 assert.ok(!pose.read(t+160).lost&&pose.read(t+1100).lost)
 assert.equal(pose.read(t+600).low,0)
}
for(const scale of [1,.7,1.32])gestures(scale)
for(const mode of ['normal','dificil','reserva','depie']){
 const list=run(mode),s=list.at(-1)
 if(mode==='depie'){assert.match(s.failed,/labio/);continue}
 assert.equal(s.done,true);assert.equal(s.jumps,3);assert.equal(s.landed,3)
 assert.equal(s.tubes,3)
 if(mode==='normal'){assert.equal(s.lines,3);assert.equal(s.drags,3)}
 if(mode==='reserva'){assert.equal(s.lines,0);assert.equal(s.drags,0)}
 assert.ok(s.best>4);assert.ok(mode==='reserva'?s.graze===0:s.graze>1)
 const replay=create()
 for(let i=1;i<list.length;i++){
   step(replay,drive(replay,mode))
   assert.deepEqual(replay,list[i])
 }
}
for(const t of [8,9,21,34.6]){
 const s={...create(),x:.92,t,low:1,reach:0}
 const start=contact(s)
 assert.ok(start.gap>0)
 s.reach=start.gap/.55
 assert.ok(s.reach<1&&Math.abs(contact(s).gap)<1e-8)
 s.reach=1;assert.ok(contact(s).gap<0)
 const w=shape(t,start.z)
 assert.ok(section(w,1.5)[0]<section(w,1)[0])
 assert.equal(wallAt(w,start.y),start.wall)
}
assert.ok(section(shape(15),2)[1]<1,'la rampa tiene que poder superarse')
assert.ok(section(shape(12),2)[1]>2.5,'queda una pared pasada la rampa')
// The hand uses the rising face of the same parametric wave as the renderer.
for(const t of [5,6.45,7.53,9,11.55,13.6,22,35]){
 const w=shape(t,-.505)
 for(const u of [.8,1.03,1.15,1.22]){
   const [x,y]=section(w,u)
   assert.ok(Math.abs(x-wallAt(w,y))<.0001,'Distancia a la pared, t='+t+' u='+u)
 }
}
const flat=create()
for(let i=0;i<340;i++)step(flat,{low:+(i<60)})
assert.equal(flat.jumps,0);assert.equal(flat.pumps,1)
const safe=create()
for(let i=0;i<720;i++)step(safe,{turn:i>=240&&i<316?-1:0})
assert.ok(!safe.failed&&!safe.inside)
console.log('Física, pose, línea segura, contacto y trayectorias OK')
if(process.argv.includes('--unit'))process.exit(0)
const errors=[]
const server=createServer((req,res)=>{
 const file=req.url.split('?')[0]
 if(!/^\/(Brava\.html|models\/pose\.task|vision\/wasm\/vision_wasm_internal\.(wasm|js))$/.test(file)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',file.endsWith('html')?'text/html':file.endsWith('wasm')?'application/wasm':file.endsWith('js')?'text/javascript':'application/octet-stream')
 res.end(readFileSync('docs'+file))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const offline of [true,false]){
   const p=await browser.newPage({viewport:{width:1280,height:720},offline,reducedMotion:'no-preference'})
   const name=offline?'local':'web'
   const snap=id=>p.screenshot({path:out+name+'-'+id+'.jpg',quality:92})
   const screen=id=>p.waitForSelector('main[data-page="'+id+'"]',{timeout:12000})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error'&&m.text()!=='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')errors.push(m.text().slice(0,196))})
   p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(url))errors.push(r.url())})
   await p.addInitScript(source=>{
     window.streams=[]
     if(window.MediaRecorder){
       window.MediaRecorder=class extends MediaRecorder {
         constructor(media,settings){
           super(media,settings)
           window.recorded=media.getTracks()
         }
       }
     }
     navigator.mediaDevices.getUserMedia=async c=>{
       if(c.audio!==false||window.deny)throw Error('Denegado')
       const canvas=document.createElement('canvas'),im=new Image()
       im.src=source;await im.decode()
       canvas.width=640;canvas.height=480
       const ctx=canvas.getContext('2d')
       const id=setInterval(()=>{
         ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
         if(!window.blank){
           const tile=window.tile||0,size=im.width/3
           ctx.save();ctx.translate(640,0);ctx.scale(-1,1)
           ctx.drawImage(im,size*(tile%3),size*Math.floor(tile/3),size,size,80,0,480,480)
           ctx.restore()
         }
       },42)
       window.stopFeed=()=>clearInterval(id)
       const stream=canvas.captureStream(24);streams.push(stream);return stream
     }
   },'data:image/webp;base64,'+readFileSync('tools/brava-fixture.webp').toString('base64'))
   await p.goto((offline?pathToFileURL('Brava-Offline.html').href:url+'/Brava.html')+'#qa')
   await screen('home');await p.evaluate(()=>document.fonts.ready)
   assert.equal(await p.evaluate(()=>streams.length),0)
   await snap('inicio')
   // Keep the offline recording silent. Verify game-only sound on the web build.
   if(!offline)await p.click('#sound')
   await p.click('#keyboard');await snap('guia')
   await p.click('#start');await screen('ride')
   await p.keyboard.down('ArrowRight');await p.waitForFunction(()=>brava.state.dx>.8);await p.keyboard.up('ArrowRight')
   await p.keyboard.down('Space');await p.waitForFunction(()=>brava.state.low>.8);await p.keyboard.up('Space')
   await p.keyboard.press('Escape');await screen('pause');await snap('pausa')
   await p.click('#resume')
   await p.evaluate(()=>{while(brava.mode==='ride'&&brava.state.t<8)brava.advance({})})
   await screen('fall');await snap('caida')
   await p.click('#retry');await screen('ride')
   assert.ok(await p.evaluate(()=>brava.state.t<6))
   await p.click('#pause')
   await p.evaluate(()=>document.querySelector('#restart').click())
   await p.evaluate(fn=>{
     const control=eval('('+fn+')')
     while(brava.mode==='ride'){
       if([320,454,540,703,722].includes(brava.state.tick))document.querySelector('#swap').click()
       brava.advance(control(brava.state,'grab'))
     }
   },String(drive))
   await screen('result');await snap('final')
   assert.equal(await p.evaluate(()=>brava.history.length),2701)
   const actual=await p.evaluate(()=>brava.history)
   // Keep both runs in the same JS engine. Node and Chrome can round Math.sin differently.
   const expected=await p.evaluate(fn=>{
     const control=eval('('+fn+')')
     document.querySelector('#restart').click()
     while(brava.mode==='ride')brava.advance(control(brava.state,'grab'))
     return brava.history
   },String(drive))
   assert.equal(actual.length,expected.length)
   for(let i=0;i<actual.length;i++)assert.deepEqual(actual[i],expected[i],'Cámara cambió el estado en el paso '+i)
   await p.click('#best');await screen('replay')
   assert.equal(await p.locator('#seek').evaluate(el=>el.max-el.min),480)
   assert.equal(actual.at(-1).grabs,3)
   await p.click('#play')
   assert.equal(await p.getAttribute('#director','aria-pressed'),'true')
   const before=await p.evaluate(()=>brava.pov)
   const seek=async jump=>p.evaluate(jump=>{
     const el=document.querySelector('#seek')
     const span=brava.history.slice(+el.min,+el.max)
     const state=jump?span.find(s=>s.air&&s.held):span.find(s=>s.streak>=120)
     el.value=state.tick;el.dispatchEvent(new Event('input',{bubbles:true}))
   },jump)
   await seek(false)
   assert.match(await p.innerText('#swap'),/POV/)
   await seek(true)
   assert.match(await p.innerText('#swap'),/persona/i)
   await snap('ocho-segundos')
   await p.click('#rate')
   assert.equal(await p.innerText('#rate'),'0,5×')
   await p.keyboard.press('c')
   assert.equal(await p.getAttribute('#director','aria-pressed'),'false')
   assert.match(await p.innerText('#swap'),/POV/)
   assert.equal(await p.evaluate(()=>brava.pov),before)
   await p.click('#director')
   for(const [width,height] of [[320,640],[390,844],[844,390]]){
     await p.setViewportSize({width,height})
     await p.waitForFunction(()=>document.querySelector('canvas').width===innerWidth)
     const hidden=await p.locator('.replaybar button').evaluateAll(list=>list.filter(btn=>{
       const b=btn.getBoundingClientRect()
       return !b.width||b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight||
         !btn.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
     }).map(btn=>btn.id))
     assert.deepEqual(hidden,[])
     assert.ok(await p.evaluate(()=>document.querySelector('#world').toDataURL('image/jpeg',.9).length>38000),'Escena borrada al rotar')
     if(width===390)await snap('movil-cine')
   }
   await p.setViewportSize({width:1280,height:720})
   await p.waitForFunction(()=>document.querySelector('canvas').width===1280)
   if(await p.locator('#clip').count()){
     await p.click('#clip')
     await p.waitForSelector('.saving')
     assert.equal(await p.textContent('#rate'),'1×')
     if(offline)await p.click('#swap')
     const [clip]=await Promise.all([p.waitForEvent('download',{timeout:22000}),p.waitForSelector('.saving',{state:'detached'})])
     const dest=out+name+'-'+clip.suggestedFilename()
     await clip.saveAs(dest)
     assert.ok(readFileSync(dest).length>100000)
     assert.equal(await p.evaluate(()=>streams.length),0)
     const recording=await p.evaluate(()=>recorded.map(track=>[track.kind,track.readyState]))
     assert.deepEqual(recording.filter(([type])=>type==='audio'),offline?[]:[['audio','ended']])
     assert.deepEqual(recording.filter(([type])=>type==='video'),[['video','ended']])
     console.log('Video guardado en',dest,recording)
   }
   await p.click('#exit')
   await p.click('#replay');await p.click('#play')
   await p.evaluate(()=>{const el=document.querySelector('#seek');el.value=540;el.dispatchEvent(new Event('input',{bubbles:true}))})
   await snap('repeticion');await p.click('#swap')
   const [photo]=await Promise.all([p.waitForEvent('download'),p.click('#photo')])
   await photo.saveAs(out+name+'-foto.png')
   const bytes=readFileSync(out+name+'-foto.png')
   assert.equal(bytes.readUInt32BE(16),1280);assert.equal(bytes.readUInt32BE(20),720)
   assert.ok(bytes.length>250000)
   await p.click('#clean')
   await snap('sin-hud');await p.keyboard.press('h');await p.click('#exit')
   await p.click('#home');await p.click('#keyboard');await p.click('#reduce')
   await p.evaluate(fn=>{
     const control=eval('('+fn+')')
     document.querySelector('#start').click()
     while(brava.mode==='ride')brava.advance(control(brava.state))
   },String(drive))
   await p.click('#best')
   assert.equal(await p.getAttribute('#director','aria-pressed'),'false')
   await p.click('#exit');await p.click('#home');await p.click('#cam');await p.click('#reduce')
   await p.waitForFunction(()=>brava.mode==='error'||brava.pose?.base,null,{timeout:26000})
   await snap('calibracion')
   for(const [i,key,sign] of [[1,'turn',-1],[3,'turn',1],[5,'low',1],[5,'reach',1]]){
     await p.evaluate(i=>window.tile=i,i)
     await p.waitForFunction(([k,d])=>brava.pose.out[k]*d>.62,[key,sign],{timeout:4600})
   }
   await p.evaluate(()=>window.tile=0)
   await p.waitForFunction(()=>brava.pose.out.low<.1&&Math.abs(brava.pose.out.turn)<.1)
   assert.ok(await p.evaluate(()=>brava.pose?.base))
   await p.click('#start');await screen('ride')
   await p.waitForTimeout(1200);await snap('camara')
   const stats=await p.evaluate(async()=>{
     const a=[]
     for(let k=0;k<3;k++){
       const times=[]
       let prev=await new Promise(requestAnimationFrame)
       for(let i=0;i<70;i++){
         const t=await new Promise(requestAnimationFrame);times.push(t-prev);prev=t
       }
       times.sort((a,b)=>a-b)
       a.push([times[35],times[66],times.filter(x=>x>33.3).length/70*100])
     }
     return {frames:a,latencies:brava.latencies,mode:brava.mode,tick:brava.state.tick,age:performance.now()-brava.pose.at,video:document.querySelector('video').currentTime}
   })
   writeFileSync(out+name+'-camara.json',JSON.stringify(stats))
   console.log(name,stats.mode,stats.tick,stats.age,stats.video,stats.frames)
   assert.equal(stats.mode,'ride');assert.ok(stats.latencies.length>8)
   // Just after a stall the first queued frame can see an old timestamp.
   await p.evaluate(()=>{brava.pose.at-=1300})
   await p.waitForFunction(()=>!brava.pose.read(performance.now()).stale)
   assert.equal(await p.evaluate(()=>brava.mode),'ride')
   await p.evaluate(()=>window.blank=true)
   await p.waitForFunction(()=>brava.pose.read(performance.now()).stale)
   const tick=await p.evaluate(()=>brava.state.tick)
   await p.waitForTimeout(300)
   assert.equal(await p.evaluate(()=>brava.state.tick),tick,'La ola debe esperar al perder el cuadro')
   await screen('pause');await p.click('#manual')
   assert.ok(await p.evaluate(()=>streams.at(-1).getTracks()[0].readyState==='ended'))
   await p.click('#pause');await p.click('#home')
   await p.evaluate(()=>{stopFeed();window.blank=false;window.tile=0})
   // A disconnected camera must not silently restart the player's wave.
   await p.click('#setup');await p.selectOption('#count','2')
   for(const select of await p.locator('.lineup div select:first-of-type').all())await select.selectOption({index:1})
   await p.click('#begin');await p.click('#cam');await screen('cal')
   await p.click('#seated');await p.click('#southpaw')
   await p.waitForFunction(()=>brava.pose?.base)
   assert.ok(await p.evaluate(()=>brava.pose.seated&&brava.pose.southpaw))
   await p.click('#start')
   await p.waitForFunction(()=>brava.state.tick>18)
   const frozen=await p.evaluate(()=>{
     streams.at(-1).getVideoTracks()[0].dispatchEvent(new Event('ended'))
     stopFeed()
     return brava.state.tick
   })
   await screen('error')
   assert.ok(await p.evaluate(()=>streams.at(-1).getTracks().every(t=>t.readyState==='ended')))
   await p.click('#cam')
   await p.waitForFunction(()=>brava.pose?.base)
   assert.equal(await p.evaluate(()=>brava.state.tick),frozen)
   await p.click('#start')
   assert.ok(await p.evaluate(()=>brava.state.tick>=18))
   await p.evaluate(()=>{while(brava.mode==='ride')brava.advance({})})
   await screen('fall')
   assert.ok(await p.evaluate(()=>streams.at(-1).getTracks().every(t=>t.readyState==='ended')))
   await p.evaluate(()=>stopFeed())
   await p.click('#next');await p.click('#cam');await screen('cal')
   assert.ok(await p.evaluate(()=>!brava.pose.seated&&!brava.pose.southpaw&&!brava.pose.base))
   await p.waitForFunction(()=>brava.pose?.base)
   await p.click('#home')
   await p.evaluate(()=>{stopFeed();window.deny=true})
   await p.click('#cam');await screen('error')
   await p.click('#manual');await screen('guide');await p.click('#home')
   await p.setViewportSize({width:390,height:844})
   await snap('movil');await p.click('#keyboard');await p.click('#start')
   await p.waitForTimeout(380);await snap('tactil')
   const box=await p.locator('[data-key="Space"]').boundingBox()
   await p.mouse.move(box.x+15,box.y+15);await p.mouse.down()
   await p.waitForFunction(()=>brava.state.low>.8);await p.mouse.up()
   await p.waitForFunction(()=>brava.state.low<.1)
   await p.close()
   console.log(name+' OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
