// No webcam, persistent user data or output files. Verify the same two
// landmark conventions as the two real workers, then the browser buttons.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {Coach} from '../src/filo/pose.js'
import {RaisedHands} from '../src/vision/raised-hands.mjs'
import {drive} from './brava-cases.mjs'

function pose(arms=0,tilt=0,dy=0){
 const pts=Array.from({length:33},()=>({x:.5,y:.27,z:0,v:.96,visibility:.96}))
 for(const [i,x,y] of [[11,.62,.32],[12,.38,.32],[23,.57,.55],[24,.43,.55],[25,.56,.77],[26,.44,.77],
  [15,.68,arms>=1?.14:.57],[16,.32,arms===2?.135:.57]])Object.assign(pts[i],{x:x+tilt,y:y+(i===11?.29:i===12?-.29:0)*tilt+(i===11||i===12?dy:0)})
 return pts
}
for(const rate of [8,12,18,24,30,60]){
 const g=new RaisedHands(),dt=1000/rate
 let t=1,n=0
 const feed=(a,action='play',age=0)=>{
   t+=dt
   n+=+g.feed(a===null?null:pose(a),t,action,t+age)
 }
 for(let i=0;i<rate;i++)feed(1)
 for(let i=0;i<rate;i++)feed(2,'play',300)
 for(let i=0;i<.25*rate;i++)feed(2)
 for(let i=0;i<rate;i++)feed(null)
 assert.equal(n,0)
 for(let i=0;i<rate*2;i++)feed(i===7?null:2)
 assert.equal(n,1)
 for(let i=0;i<rate;i++)feed(2,'restart')
 assert.equal(n,1)
 feed(0)
 for(let i=0;i<rate;i++)feed(2,null)
 for(let i=0;i<rate;i++)feed(2,'restart')
 assert.equal(n,1,'no reutilizar el freno')
 feed(0)
 for(let i=0;i<rate;i++)feed(2,'restart')
 assert.equal(n,2)
}
const c=new Coach(false)
let t=0
const hold=(n,x=0,y=0,legs=true)=>{
 for(let i=0;i<n;i++){
   const p=pose(0,x,y)
   if(!legs)p[25].v=p[26].v=0
   c.feed(p,t+=40)
 }
}
hold(33);hold(12,.13);hold(12,-.13);hold(12)
assert.equal(c.step,3)
hold(10,0,.14);assert.ok(c.armed)
hold(8,.14,0,false)
assert.ok(c.read(t).turn>.65&&c.last===t&&!c.armed)
hold(10)
assert.equal(c.read(t).jump,false)
hold(34,.14,0,false)
assert.equal(c.read(t).brake,1)
console.log('6 cadencias, captura demorada, gesto único, oclusión y reaparición OK')
if(process.argv.includes('--unit'))process.exit(0)
const offline=process.argv.includes('--local')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--ignore-gpu-blocklist']})
try{
 for(const game of ['FILO','Brava']){
   const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
   p.setDefaultTimeout(35000)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))})
   await p.addInitScript(source=>{
     const points=eval('('+source+')')
     window.gesture=window.shift=0
     navigator.mediaDevices.getUserMedia=async()=>{
       const c=document.createElement('canvas'),g=c.getContext('2d')
       c.width=640;c.height=360
       setInterval(()=>g.fillRect(0,0,40,40),32)
       window.stream=c.captureStream(30)
       return stream
     }
     window.Worker=class{
       postMessage({t,time,image}){
         image?.close()
         const data=image?{t,time,points:gesture===-1?null:points(gesture,shift)}:{ready:true}
         setTimeout(()=>this.onmessage?.({data}),4)
       }
       terminate(){this.onmessage=null}
     }
   },String(pose))
   const page=id=>p.waitForFunction(id=>document.body.dataset.page===id,id)
   const click=id=>p.click('#'+id)
   const hand=n=>p.evaluate(n=>{gesture=n},n)
   const release=async()=>{await hand(0);await p.waitForTimeout(360)}
   if(!offline)await p.route('https://prueba.test/**',r=>{
     const name=new URL(r.request().url()).pathname
     return /^\/(?:filo\/)?[\w.-]+$/.test(name)?r.fulfill({path:'docs'+name}):r.abort()
   })
   await p.goto((offline?pathToFileURL(game+'-Offline.html').href:'https://prueba.test/'+game+'.html')+'#qa')
   if(game==='FILO'){
     for(const id of ['begin','next','ready','webcam'])await click(id)
     await p.waitForFunction(()=>filoTest.state.step===1)
     await p.evaluate(()=>{shift=.14})
     await p.waitForFunction(()=>filoTest.state.step===2)
     await p.evaluate(()=>{shift=-.14})
     await p.waitForFunction(()=>filoTest.state.step===3)
     await p.evaluate(()=>{shift=0})
     await page('hud')
     await hand(2);await p.waitForTimeout(900)
     await click('pause');await p.waitForTimeout(800)
     assert.equal(await p.evaluate(()=>filoTest.state.page),'pausePage')
     await release();await hand(2);await page('hud')
     await release();await hand(-1);await page('pausePage')
     await release();await hand(2);await page('hud')
     await release()
     await p.evaluate(()=>{
       const q=filoTest,{s,c}=q.state
       while(s.d<c.length&&!q.state.fall){
         const f=c.features[s.next];q.advance(.04,{tuck:+(f?.kind==='log'&&f.d-s.d<24)})
       }
     })
     await page('end');await hand(2);await page('hud')
     await click('pause');await click('quit')
   }else{
     await click('cam');await p.waitForFunction(()=>brava.pose?.base)
     await hand(1);await p.waitForTimeout(850)
     assert.equal(await p.evaluate(()=>brava.mode),'cal')
     await hand(2);await page('ride')
     const eye=await p.evaluate(()=>brava.pov)
     await p.waitForTimeout(730)
     assert.equal(await p.evaluate(()=>brava.pov),eye)
     await release();await click('pause');await hand(2);await page('ride')
     await release();await p.evaluate(()=>{for(let i=0;i<2800&&brava.mode==='ride';i++)brava.advance({})})
     await page('fall');await hand(2);await page('ride')
     await release();await click('pause');await click('restart')
     assert.equal(await p.evaluate(source=>{
       const steer=eval('('+source+')')
       for(let k=0;k<2800&&brava.mode==='ride';k++)brava.advance(steer(brava.state))
       return brava.mode
     },String(drive)),'result')
     await hand(2);await page('ride')
     assert.ok(await p.evaluate(()=>brava.state.t<4))
     await release();await click('pause');await click('home')
   }
   assert.equal(await p.evaluate(()=>stream.getTracks()[0].readyState),'ended')
   assert.deepEqual(errors,[])
   await p.close()
   console.log(game,'entrada, pausa, continuación, reintento y liberación OK')
 }
}finally{await browser.close()}
