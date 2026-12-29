import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:896,height:504},offline:true})
 const errors=[]
 p.on('pageerror',e=>{console.log('error',e.stack?.slice(0,550));errors.push(e.message)})
 p.on('console',m=>{
  if(/multiple instances of three/i.test(m.text()))errors.push(m.text())
  if(m.type()==='error')console.log('console',m.text().slice(-425))
 })
 p.setDefaultTimeout(100000)
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=()=>{throw Error('No se usa webcam')}
 })
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Pulso.html')).href+'#qa')
 await p.waitForFunction(()=>window.storyTest)
 assert.ok(await p.evaluate(()=>{
  const {scene,camera,renderer}=pulso.view
  return scene instanceof JuegosTV.Scene&&camera instanceof JuegosTV.PerspectiveCamera&&renderer instanceof JuegosTV.WebGLRenderer
 }), 'El ring y las escenas deben compartir Three.js')
 await p.evaluate(()=>storyTest.practice(4))
 await p.waitForFunction(()=>storyTest.fight?.state==='fight')
 const actions=await p.evaluate(()=>{
  const {story,world:w,fight:f}=storyTest,{stage}=story
  const cv=document.createElement('canvas'),width=cv.width=360,height=cv.height=200
  const ctx=cv.getContext('2d',{willReadFrequently:true})
  const r=stage.fx.render
  stage.fx.render=()=>{}
  const tests=[]
  function sample(action,mode,aspect,high=true,side=-1){
   const c=w.camera
   Object.assign(f.player,{action,high,side,t:action==='hit'?4:3,duration:8})
   w.camera.aspect=aspect
   story.options.pov=mode
   w.draw(0,f,0)
   c.updateMatrixWorld(true)
   ctx.clearRect(0,0,width,height)
   const V=c.position.clone(),mask=[]
   for(const g of stage.gloves||[]){
    if(!g.root.visible)continue
    const points=[]
    g.hand.traverse(o=>{
     if(!o.isMesh)return
     const pos=o.geometry.attributes.position
     for(let i=0;i<pos.count;i++){
      V.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(c)
      if(V.z>1||V.z< -1)continue
      points.push([(.5+.5*V.x)*width,(.5-.5*V.y)*height])
     }
    })
    if(points.length<3)continue
    points.sort(([x,y],[u,v])=>x-u||y-v)
    const chain=()=>{
     const line=[]
     for(const p of points){
      while(line.length>1){
       const a=line.at(-2),b=line.at(-1)
       if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
       line.pop()
      }
      line.push(p)
     }
     return line
    }
    const lower=chain()
    points.reverse()
    const hull=[...lower,...chain()]
    ctx.beginPath()
    for(const [x,y] of hull)ctx.lineTo(x,y)
    ctx.closePath();ctx.fill()
    mask.push(g.root.position.toArray())
   }
   const face=stage.fighters.focusPoint.clone().project(c)
   const a=ctx.getImageData(0,0,width,height).data
   let count=0,middle=0
   for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(a[4*(x+y*width)+3]>127){
    count++
    if(Math.abs(x/width-(.5+.5*face.x))<.1&&Math.abs(y/height-(.5-.5*face.y))<.12)middle++
   }
   const n=x=>+x.toFixed(3)
   tests.push({action,mode,aspect:n(c.aspect),high,side,fov:c.fov,pos:c.position.toArray().map(n),face:face.toArray().map(n),gloves:mask.length,area:n(count*100/(width*height)),center:n(middle*100/(width*height*.048))})
  }
  for(const aspect of [16/9,4/3,.625]){
   for(const mode of [0,1,2])sample('idle',mode,aspect)
   sample('guard',2,aspect)
   for(const high of [true,false])for(const side of [-1,1])sample('hit',2,aspect,high,side)
  }
  stage.fx.render=r
  Object.assign(f.player,{action:'idle',high:true,side:-1,t:0,duration:2000})
  w.camera.aspect=innerWidth/innerHeight
  return tests
 })
 assert.equal(actions.length,24)
 for(const s of actions){
  assert.ok(s.face.every(x=>Number.isFinite(x)&&Math.abs(x)<1),JSON.stringify(s))
  assert.equal(s.gloves,s.mode===2?2:0)
  if(s.mode===2)assert.ok(s.area>2&&s.area<13,JSON.stringify(s))
 }
 for(const ratio of new Set(actions.map(s=>s.aspect))){
  const idle=actions.filter(s=>s.aspect===ratio&&s.action==='idle')
  assert.equal(new Set(idle.map(s=>s.pos.join(','))).size,3)
 }
 console.log('24 proyecciones sintéticas en tres formatos. Porcentaje del cuadro cubierto por la envolvente de los guantes en guardia',actions.filter(s=>s.action==='guard').map(s=>s.area))
 // Measure the input consumed by the game, separately from scoring and
 // animation. This temporary probe is confined to an offline practice page.
 await p.evaluate(()=>{
  const {story,fight:f}=storyTest
  story.stage.fx.render=()=>{}
  const step=f.step
  window.captured=[]
  f.step=function(mask,...rest){if(mask)window.captured.push(mask);return step.call(this,mask,...rest)}
 })
 async function capture(send,expected){
  await p.evaluate(()=>{window.captured=[]})
  await send()
  await p.waitForFunction(()=>window.captured.length>0,null,{timeout:7000})
  const actual=await p.evaluate(()=>window.captured[0])
  assert.equal(actual,expected)
 }
 const key=(key,bits)=>capture(()=>p.keyboard.press(key),bits)
 const click=(modifier,button,bits)=>capture(async()=>{
  const held=modifier?modifier.split('+'):[]
  for(const k of held)await p.keyboard.down(k)
  await p.mouse.click(404,252,{button})
  for(const k of held.reverse())await p.keyboard.up(k)
 },bits)
 for(const southpaw of [false,true]){
  await p.evaluate(()=>storyTest.story.settings())
  const select=p.locator('select[data-opt="pov"]')
  for(const v of ['0','1','2']){
   await select.selectOption(v)
   assert.equal(await p.evaluate(()=>storyTest.story.options.pov),Number(v))
  }
  await p.locator('[data-opt="southpaw"]').setChecked(southpaw)
  assert.equal(await p.evaluate(()=>storyTest.story.options.southpaw),southpaw)
  await p.locator('#studio [data-job="close"]').click()
  for(let n=1;n<=10;n++)for(const body of n<=6?[false,true]:[n>8]){
   const hand=((n%2===1)!==southpaw?1:2)*(body?4:1)
   const bits=hand|(n<3?0:n<5?512:n<7?1024:n<9?4096:8192)
   await key((body&&n<=6?'Shift+':'')+'Digit'+n%10,bits)
  }
 }
 await key('Numpad1',2)
 for(const [code,bits] of Object.entries({KeyJ:1,KeyK:2,KeyN:4,KeyM:8,Space:256,ArrowUp:128}))await key(code,bits)
 // Mouse and J/K/N/M remain physical sides even in southpaw.
 for(const [mod,bits] of [['',1],['Shift',4],['KeyG',513],['Shift+KeyG',516],['KeyU',1025],['Shift+KeyU',1028],['KeyO',4097],['KeyB',8196]]){
  await click(mod,'left',bits)
  await click(mod,'right',bits+(bits&1?1:4))
 }
 await click('','middle',256)
 // These initiate a new bout so the response to each input can be judged
 // from idle, without a camera, pending punches or an active cooldown.
 const feints=await p.evaluate(()=>{
  pulso.profile.touch=true
  const press=way=>{
   pulso.start('arcade',4,-1,46)
   for(let i=0;i<90;i++)pulso.advance()
   const {inputs,fight}=pulso
   if(way==='R3'){
    const pad={index:0,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===11}))}
    const read=navigator.getGamepads
    try{
     navigator.getGamepads=()=>[pad];inputs.poll(true);pulso.advance()
     pad.buttons[11].pressed=false;inputs.poll(true)
    }finally{navigator.getGamepads=read;inputs.active=null}
   }else if(way==='touch'){
    const b=document.querySelector('[data-bit="16384"]')
    b.setPointerCapture=()=>{}
    const send=k=>b.dispatchEvent(new PointerEvent(k,{pointerId:6,bubbles:true,pointerType:'touch'}))
    send('pointerdown');pulso.advance();send('pointerup')
   }else{
    const key=pulso.profile.keys[0]
    if(way==='remapped')pulso.profile.keys[0]='KeyF'
    for(const type of ['keydown','keyup']){
     window.dispatchEvent(new KeyboardEvent(type,{code:'KeyF',cancelable:true}))
     if(type==='keydown')pulso.advance()
    }
    pulso.profile.keys[0]=key
   }
   return [fight.player.action,fight.stats.thrown]
  }
  return ['key','R3','touch','remapped'].map(press)
 })
 assert.deepEqual(feints,[['feint',0],['feint',0],['feint',0],['wind',1]])
 assert.deepEqual(errors,[])
 console.log('Perspectivas, ambas guardias, 32 entradas numéricas, numpad, teclas clásicas y 17 clics OK')
}finally{await browser.close()}
