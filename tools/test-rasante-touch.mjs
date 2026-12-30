// Browser-generated touch input on the real offline and staged editions.
// A controlled clock advances simulation between pointer events. This checks
// the mapping and button flow, not touch latency on a physical device.
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
const dir=process.env.RASANTE_FRAMES||'qa/rasante/touch'
fs.mkdirSync(dir,{recursive:true})
const report={source:'Chromium emulation, CDP Input.dispatchTouchEvent, 120 Hz simulation',editions:[]}
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=d3d11']})
try{
 for(const target of ['Rasante-Offline.html','docs/Rasante.html']){
  const tag=target.startsWith('docs')?'web':'offline'
  const viewport={width:390,height:844}
  const p=await b.newPage({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:true,permissions:[]})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,600)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-450))})
  const cdp=await p.context().newCDPSession(p)
  await p.addInitScript(()=>{
   const test=window.inputTest={trusted:0,types:{},prompts:0,draws:[],now:0}
   window.requestAnimationFrame=cb=>test.draws.push(cb)
   addEventListener('pointerdown',e=>{if(e.isTrusted)test.trusted++;test.types[e.pointerType]=(test.types[e.pointerType]||0)+1},true)
   navigator.mediaDevices.getUserMedia=async()=>{test.prompts++;throw Error('Unexpected camera prompt')}
   if(location.protocol==='file:')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Session only','SecurityError')}})
   test.step=(n=1,ms=50)=>{
    test.now=Math.max(test.now,performance.now())
    for(let j=0;j<n;j++){
     const batch=test.draws.splice(0)
     test.now+=ms
     for(const draw of batch)draw(test.now)
    }
   }
  })
  await p.goto(pathToFileURL(target).href+'?qa=1')
  await p.evaluate(()=>document.fonts.ready)
  const tap=async k=>{
   const pt=await p.evaluate(k=>{
    const b=Array.from(document.querySelectorAll('[data-do="'+k+'"]')).find(x=>x.offsetWidth&&!x.disabled)
    if(!b)throw Error('No button '+k+', '+__flight.current.state)
    b.scrollIntoView({block:'center',behavior:'instant'})
    const a=b.getBoundingClientRect()
    const x=a.x+a.width*.5,y=a.y+a.height*.5
    if(document.elementFromPoint(x,y)?.closest('button')!==b)throw Error('Button covered '+k)
    return {x,y}
   },k)
   await p.touchscreen.tap(pt.x,pt.y)
  }
  const field=()=>p.evaluate(()=>__flight.current.state)
  const state=async k=>{
   try{await p.waitForFunction(v=>__flight.current.state===v,k,{polling:40,timeout:30000})}
   catch(e){throw Error('Expected '+k+' got '+await field()+' '+errors.join('|'))}
  }
  const shot=async key=>p.screenshot({path:path.join(dir,tag+'-'+key+'.png'),animations:'disabled'})
  const draw=(n=1)=>p.evaluate(n=>inputTest.step(n),n)
  const gesture=async (dx,dy,begin=false)=>{
   const {width,height}=p.viewportSize()
   const points=(x,y)=>[{id:1,x:Math.round(width*.5+x),y:Math.round(height*.55+y),radiusX:4,radiusY:4,force:1}]
   if(begin)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0,0)})
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(dx,dy)})
   return p.evaluate(()=>{const u=__flight.read();return [u.turn||0,u.dive||0,u.brake||0]})
  }
  const end=async (cancel=false)=>cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]})
  const route=[]
  await tap('touch');await state('ready')
  assert(await p.evaluate(()=>__flight.current.touchMode&&!__flight.current.web))
  await shot('listo')
  await p.touchscreen.tap(185,385);await state('flight')
  await draw()
  assert.deepEqual(await gesture(96,0,true),[1,0,0])
  await end(true)
  assert.equal(await p.evaluate(()=>__flight.read().turn),0)
  await tap('pause');await state('paused')
  const frozen=await p.evaluate(()=>__flight.current.f.t)
  await draw(5);assert.equal(await p.evaluate(()=>__flight.current.f.t),frozen)
  await tap('resume');await state('flight')
  // Read the real pointer input. Advance to the next deliberate control change.
  for(const [x,y,s,turn,dive] of [[0,0,1574,0,0],[99,0,1622,1,0],[0,0,1720,0,0],[-96,0,1762,-1,0],[0,0,1860,0,0],[0,-126,1870,0,1],[0,0,2140,0,0]]){
   if(x||y)assert.deepEqual(await gesture(x,y,true),[turn,dive,0])
   const r=await p.evaluate(({s,turn,dive})=>{
    const q=__flight,{f,view,mode,stable}=q.current
    const input=q.read()
    if(input.turn!==turn||input.dive!==dive)throw Error('Input drift')
    const a=f.s
    let n=0
    while(f.s<=s&&!f.done&&n++<3400)q.tick(q.read())
    q.syncHUD();view.render(f,mode,stable)
    return {a,s:f.s,t:f.t,turn,dive,done:f.done,line:f.arc,contacts:f.crashes,chain:q.current.pass.best}
   },{s,turn,dive})
   route.push(r)
   if(s===1622||s===1870)await shot('paso-'+s)
   if(x||y)await end()
   assert.equal(r.contacts,0)
   if(s===1720)await p.setViewportSize({width:844,height:390})
   if(s===1762)await p.setViewportSize(viewport)
  }
  assert.equal(route.at(-1).line,'Arco')
  assert.equal(Math.floor(route.at(-1).chain),192)
  await draw();await state('pull')
  await shot('apertura')
  await draw(10);await state('pull')
  assert(await p.evaluate(()=>document.body.innerText.includes('Tocá acá')))
  await tap('openChute');await state('canopy')
  await draw(24)
  await p.touchscreen.tap(199,400);await state('paused')
  await tap('resume');await state('canopy')
  const sail=[]
  for(const [x,y] of [[100,0],[-100,0],[0,100]]){
   const input=await gesture(x,y,true)
   await draw(18)
   sail.push(await p.evaluate(input=>{
    const {bank,brake,ticks}=__flight.current.sail
    return {input,bank,brake,ticks}
   },input))
   await end()
  }
  assert(sail[0].bank>.2&&sail[1].bank<-.2&&sail[2].brake>.5)
  await draw(130);await state('finish');await shot('resultado')
  await tap('restart');await state('flight');await draw(2)
  const info=await p.evaluate(()=>({types:inputTest.types,prompts:inputTest.prompts,trusted:inputTest.trusted,s:__flight.current.f.s,stored:document.body.innerText.includes('SOLO EN ESTA SESIÓN')}))
  assert(!info.prompts&&info.types.touch===info.trusted&&info.s<1385)
  await tap('pause');await state('paused');await tap('home')
  assert.deepEqual(errors,[])
  report.editions.push({target,sha256:createHash('sha256').update(fs.readFileSync(target)).digest('hex'),version:b.version(),viewport,info,route,sail,errors})
  fs.writeFileSync(path.join(dir,'controles.json'),JSON.stringify(report,null,2))
  console.log(tag,info,route.at(-1),sail.map(v=>[v.bank,v.brake]))
  await p.close()
 }
}finally{await b.close()}
