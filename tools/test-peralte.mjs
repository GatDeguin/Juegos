import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {measure,gesture} from '../src/peralte/camera.js'
import {duration} from '../src/peralte/fall.js'
import {BONUS,LENGTH,clamp,cones,gates,race,step,track} from '../src/peralte/route.js'

const out=(process.env.ESTUDIO_OUT||'qa/peralte')+'/'
const file=process.argv.includes('--web')?'docs/Peralte.html':'Peralte.html'
const points=[]
points[0]={x:.5,y:.23}
points[11]={x:.61,y:.39};points[12]={x:.39,y:.39}
const base=measure(points,4/3)
assert.equal(gesture(measure(points,4/3),base).steer,0)
points[15]={x:.65,y:.19};points[13]={x:.63,y:.44}
assert.equal(gesture(measure(points,4/3),base).brake,1)
points[15]={x:.98,y:.2};points[13]={x:.78,y:.24}
assert.equal(gesture(measure(points,4/3),base).brake,0)
assert.equal(measure(null,4/3),null)
for(const hz of [60,100,144])for(const clean of [true,false]){
  const r=race(),events=[]
  while(!r.finish&&r.t<240){
    const cone=cones[r.cone]
    const avoid=clean&&cone&&cone.s-r.s<16&&Math.abs(cone.x)<.5?1.05:0
    const aim=(gates[r.gate]?.x||0)+avoid-r.x
    const steer=clamp(aim*.55+track(r.s).curve*r.v*r.v*.067,-1,1)
    step(r,{steer,brake:0,tuck:1},1/hz,type=>events.push(type))
  }
  assert.ok(Math.abs(r.s-LENGTH)<.001)
  assert.equal(r.hits,gates.length)
  if(clean)assert.ok(!r.falls&&!r.strikes&&r.t-BONUS*r.hits<50)
  else{
    // Sin esquivar los conos hay un roce y dos impactos frontales. Separar
    // el tiempo de recuperación del tiempo en que el piloto tiene control.
    assert.equal(r.strikes,3)
    assert.equal(r.falls,2)
    assert.ok(r.t-BONUS*r.hits-duration*r.falls<54)
    assert.deepEqual(events.filter(e=>['fall','land','recover'].includes(e)),['fall','land','recover','fall','land','recover'])
  }
  assert.equal(events.at(-1),'finish')
  assert.equal(events.filter(e=>e==='sector').length,2)
}
console.log('Simulación de 24 puertas con y sin choques a 60, 100 y 144 Hz OK')
if(process.argv.includes('--sim'))process.exit(0)

if(!process.env.MEMORIA)fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(options={}){
  const page=await browser.newPage({offline:true,viewport:{width:960,height:540},...options})
  page.setDefaultTimeout(25000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|framebuffer|three\./i.test(m.text()))errors.push(m.text())})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(src=>{
    window.streams=[]
    navigator.mediaDevices.getUserMedia=async options=>{
      if(options.audio!==false)throw new Error('Micrófono solicitado')
      if(window.deny)throw new DOMException('Permiso denegado','NotAllowedError')
      const canvas=document.createElement('canvas'),im=new Image()
      im.src=src;await im.decode()
      canvas.width=640;canvas.height=480
      const ctx=canvas.getContext('2d'),stream=canvas.captureStream(24)
      window.streams.push(stream)
      const timer=setInterval(()=>{
        if(!stream.active){clearInterval(timer);return}
        ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
        const tile=window.tile||0,size=im.width/3
        if(tile<0)return
        ctx.save();ctx.translate(640,0);ctx.scale(-1,1)
        ctx.drawImage(im,size*(tile%3),size*Math.floor(tile/3),size,size,80,0,480,480)
        ctx.restore()
      },42)
      return stream
    }
  },'data:image/webp;base64,'+fs.readFileSync('tools/brava-fixture.webp').toString('base64'))
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(()=>document.fonts.ready)
  return page
}
const shot=(page,name)=>process.env.MEMORIA?Promise.resolve():page.screenshot({path:out+name+'.jpg',quality:93})
try{
  const p=await open(process.env.PROFILE?{viewport:{width:1280,height:720}}:{})
  const state=s=>p.waitForSelector('body[data-state="'+s+'"]')
  await state('home')
  assert.equal(await p.evaluate(()=>streams.length),0)
  await p.click('#webcam')
  await p.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Quedate'))
  await shot(p,'calibracion')
  try{await state('run')}catch(e){
    console.log(errors,await p.evaluate(()=>[document.body.dataset.state,document.getElementById('problem').textContent,document.body.innerText]))
    throw e
  }
  if(process.env.PROFILE){
    const rates=await p.evaluate(async()=>{
      const frames=[],sizes=new Set()
      const end=performance.now()+8000
      let last=performance.now()
      while(performance.now()<end){
        await new Promise(requestAnimationFrame)
        const now=performance.now(),c=document.getElementById('game')
        sizes.add(c.width+'x'+c.height)
        frames.push(now-last);last=now
      }
      const fps=a=>+(1000*a.length/a.reduce((a,b)=>a+b,0)).toFixed(1)
      const gl=document.getElementById('game').getContext('webgl2')
      return {device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),
        meanFPS:fps(frames),lastHalf:fps(frames.slice(Math.floor(frames.length/2))),sizes:[...sizes]}
    })
    console.log('Webcam de prueba, 8 s',rates)
  }
  await p.evaluate(()=>window.tile=1)
  await p.waitForFunction(()=>parseFloat(document.getElementById('lean').style.left)<23)
  await p.waitForTimeout(450)
  assert.notEqual(await p.textContent('#pose'),'Freno')
  await p.evaluate(()=>window.tile=3)
  await p.waitForFunction(()=>parseFloat(document.getElementById('lean').style.left)>77)
  await p.evaluate(()=>window.tile=5)
  await p.waitForFunction(()=>document.getElementById('pose').textContent==='Impulso')
  await shot(p,'webcam')
  await p.evaluate(()=>window.tile=-1)
  await state('pauseMenu')
  await p.click('#switch')
  await state('countdown')
  assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)))
  await p.keyboard.press('Escape')
  await p.click('#pauseMenu [data-action=exit]')
  await p.evaluate(()=>window.deny=true)
  await p.click('#webcam')
  await state('pauseMenu')
  assert.match(await p.textContent('#problem'),/bloqueada/)
  await p.click('#switch')
  await state('run')
  await p.keyboard.down('ArrowUp')
  await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>43)
  await p.keyboard.up('ArrowUp')
  await p.keyboard.down('ArrowDown')
  await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)<36)
  await p.keyboard.up('ArrowDown')
  await p.keyboard.press('Escape')
  const time=await p.textContent('#timer')
  await p.waitForTimeout(320)
  assert.equal(await p.textContent('#timer'),time)
  await p.click('#again')
  await state('countdown')
  assert.equal(await p.textContent('#timer'),'0:00,00')
  await p.close()

  const m=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await shot(m,'movil')
  await m.tap('#manual')
  await m.waitForSelector('body[data-state=run]')
  const right=m.locator('[data-key=ArrowRight]')
  const box=await right.boundingBox()
  await m.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await m.mouse.down()
  await m.waitForSelector('[data-key=ArrowRight].held')
  await m.waitForTimeout(540)
  await shot(m,'movil-pista')
  await m.mouse.up()
  await m.waitForSelector('[data-key=ArrowRight].held',{state:'hidden'})
  await m.tap('#stop')
  await m.waitForSelector('#pauseMenu')
  await m.close()

  const q=await open({viewport:{width:1280,height:720}})
  await shot(q,'portada')
  await q.click('#configure')
  await q.selectOption('#guidance','road')
  await q.click('#apply')
  await q.reload()
  await q.click('#configure')
  assert.equal(await q.inputValue('#guidance'),'road')
  await q.click('#apply')
  await q.click('#manual')
  await q.waitForSelector('body[data-state=run]')
  assert.equal(await q.isVisible('.course'),false)
  assert.equal(await q.isVisible('#stop'),true)
  await q.keyboard.down('ArrowUp')
  // Acelerar el reloj de animación del navegador, sin atajos en el juego.
  await q.evaluate(()=>{
    let stamp=performance.now()
    const schedule=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>schedule(()=>fn(stamp+=140))
  })
  for(const [remaining,name] of [[1757,'pista'],[1343,'galeria'],[23,'meta']]){
    await q.waitForFunction(n=>parseInt(document.getElementById('distance').textContent.replace('.',''))<n,remaining,{timeout:120000})
    await shot(q,name)
  }
  await q.waitForSelector('#result')
  await shot(q,'resultado')
  assert.match(await q.textContent('#best'),/récord/)
  const final=await q.textContent('#finalTime')
  await q.keyboard.up('ArrowUp')
  await q.click('#replay')
  await q.waitForSelector('body[data-state=run]')
  await q.keyboard.press('Escape')
  await q.click('#pauseMenu [data-action=exit]')
  await q.reload()
  assert.ok((await q.textContent('#record')).includes(final))
  await q.close()
  assert.deepEqual(errors,[])
  console.log(file,'OK · 24 puertas, cámara simulada con detección real, pausa, teclado, táctil, meta, récord y reinicio')
}finally{await browser.close()}
