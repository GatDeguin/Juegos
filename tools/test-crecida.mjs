import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {next,tick,ride,ended,delta,water,destination,FIN,DESIERTO} from '../src/crecida/trayecto.js'
import {controls} from '../src/crecida/control.js'
const isolated=process.argv.includes('--aislada')
const guided=process.argv.includes('--prueba')
const web=process.argv.includes('--web'),long=isolated||process.argv.includes('--completo')
const path=web?'docs/Riendas.html':'Riendas.html',url=pathToFileURL(path).href+'?qa'+(guided?'#prueba':'')
const out='qa/crecida/contraste/'+(web?'web':'local')+(isolated?'-aislada':guided?'-prueba':long?'-rutas':process.argv.includes('--unit')?'-unit':'')
fs.mkdirSync(out,{recursive:true})
const results={archivo:path,webcam:'MediaStream sintético, detector MediaPipe local',simulacion:[],audio:{},partidas:[]}
const save=()=>fs.writeFileSync(out+'/mediciones.json',JSON.stringify(results,null,2))
function help(g){
  const ob=next(g)
  const slow=g.dry?(g.s>231&&g.s<277||g.s>354&&g.s<399):delta(g.s)<17
  return {x:ob?-ob.side*g.dir:0,down:ob?.kind==='rama'||(g.stage==='casa'&&!g.needLift),fast:!slow&&g.stage==='viaje',slow}
}
for(const mission of ['rescate','botiquin']){
  for(const hz of [24,60,144]){
    const g=ride(mission),stages=[],events=[],dt=1/hz
    let maximum=0,last=0
    for(let i=0;i<hz*220&&!ended(g);i++){
      const m=g.s
      const was=water(g)
      tick(g,help(g),dt,e=>events.push(e))
      maximum=Math.max(maximum,Math.abs(g.s-m))
      assert.ok(water(g)>=was&&g.s>=0&&g.s<=g.finish&&g.x>=-2.1&&g.x<=2.1)
      if(g.stage!==last){stages.push(g.stage);last=g.stage}
    }
    assert.equal(g.stage,'ganada');assert.equal(g.s,g.dry?DESIERTO:0)
    assert.ok(maximum*hz>=12.7&&maximum*hz<=12.800001,`Galope ${mission} a ${hz} Hz, pico ${maximum*hz} m/s`)
    assert.deepEqual(stages,g.dry?['viaje','casa','entrega','ganada']:['viaje','casa','sube','giro','viaje','baja','ganada'])
    assert.equal(events.filter(k=>k==='llega').length,g.dry?1:2)
    results.simulacion.push({mission,hz,stages,time:g.clock,skips:g.skips,maximum})
  }
  const g=ride(mission)
  while(!ended(g))tick(g,{},1/60)
  assert.equal(g.stage,'perdida');assert.ok(g.s<(g.dry?56:35))
  const freeze=JSON.stringify(g);tick(g,{fast:true},1/60);assert.equal(JSON.stringify(g),freeze)
  const at=ride(mission)
  at.s=at.finish;tick(at,{},1/60);assert.equal(at.stage,'casa')
  for(let i=0;i<40;i++)tick(at,{down:true},1/60)
  assert.equal(at.stage,'casa')
  for(let i=0;i<40;i++)tick(at,{},1/60)
  assert.equal(at.hold,0)
}
const bridge=ride()
bridge.s=FIN/2-24;bridge.x=2
for(let i=0;i<400;i++)tick(bridge,{x:1,fast:true},1/60)
assert.ok(bridge.blocked&&bridge.s<=FIN/2-11.39)
for(let i=0;i<400;i++)tick(bridge,{},1/60)
assert.equal(bridge.passed,1);assert.equal(bridge.skips,2)
const sample=controls({x:.5,y:.5,size:.2})
assert.equal(sample({x:.502,y:.5,size:.2},10).x,0)
assert.equal(sample({x:.64,y:.55,size:.25},140).fast,true)
assert.ok(sample({x:.35,y:.35,size:.15},330).down)
save();console.log('Simulación de las dos misiones y límites OK')
if(process.argv.includes('--unit'))process.exit(0)
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>{console.log(e.message.slice(0,300));errors.push(e.message.slice(0,300))})
p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url())})
p.on('console',m=>{if(m.type()==='error'&&!/TensorFlow Lite/.test(m.text()))errors.push(m.text().slice(0,310))})
p.setDefaultTimeout(16000)
const state=()=>p.evaluate(()=>rideState())
const mode=name=>p.waitForFunction(m=>rideState().mode===m,name)
const shot=async name=>isolated?undefined:p.screenshot({path:out+'/'+name+'.jpg',quality:94})
const wait=t=>p.waitForTimeout(t)
await p.addInitScript(src=>{
  window.tracks=[]
  window.pose={x:0,y:0,zoom:1}
  const original=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(message,...args){
    if(message.pixels&&window.skipOne){window.skipOne=false;return}
    return original.call(this,message,...args)
  }
  navigator.mediaDevices.getUserMedia=async opts=>{
    if(opts.audio!==false)throw Error('No se debe pedir micrófono')
    if(window.problem)throw new DOMException('Simulado',window.problem)
    if(window.denied)throw new DOMException('Simulado','NotAllowedError')
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=640;c.height=480
    const image=new Image();image.src=src;await image.decode()
    let x=0,y=0,zoom=1
    function render(){
      ctx.fillStyle=pose.blank?'#bcbcbc':'black';ctx.fillRect(0,0,640,480)
      const {off,light=1}=window.pose;ctx.globalAlpha=light
      x+=(pose.x-x)*.43;y+=(pose.y-y)*.43;zoom+=(pose.zoom-zoom)*.43
      if(!off)ctx.drawImage(image,315-105/zoom+x,66-78.75/zoom+y,210/zoom,157.5/zoom,0,0,640,480)
      ctx.globalAlpha=1
    }
    render()
    const stream=c.captureStream(30);tracks.push(stream)
    const id=setInterval(()=>stream.active?render():clearInterval(id),33)
    return stream
  }
},'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/neutral.jpg','base64'))
async function signal(key,active){
  await wait(510)
  const m=await p.evaluate(()=>rideMeters())
  console.log(key,m.map(a=>a.rms.toFixed(5)))
  results.audio[key]={...((await state()).audio),channels:m}
  save()
  assert.equal(m.length,2)
  assert.ok(m.every(v=>active?v.rms>.0002&&v.peak<1:v.peak<.0001))
}
const pose=obj=>p.evaluate(obj=>Object.assign(window.pose,obj),obj)
async function open(){
  const start=performance.now()
  await p.goto(url)
  await p.waitForFunction(()=>!!window.rideState)
  await p.evaluate(()=>document.fonts.ready)
  results.loadMs=performance.now()-start
  results.browser=browser.version()
  results.gpu=await p.evaluate(()=>{const ctx=document.querySelector('#bosque').getContext('webgl2');return ctx.getParameter(ctx.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
}
async function fitness(){
  const frames=await p.evaluate(()=>new Promise(done=>{
    let last,frames=[]
    function step(t){if(last)frames.push(t-last);last=t;if(frames.length<105)requestAnimationFrame(step);else done(frames)}
    requestAnimationFrame(step)
  }))
  frames.sort((a,b)=>a-b)
  return {median:frames[52],p95:frames[99],max:frames.at(-1),...((await state()).stats)}
}
async function play(mission){
  await p.click('#'+mission);await p.click('#start');await mode('play')
  if(isolated)await p.evaluate(()=>{
    const log=window.traceFrames={late:[],samples:0,raf:0,delays:[]}
    const events=new WeakSet(),last=Worker.prototype.postMessage
    let frame=performance.now(),lastSubmit=frame
    const save=(kind,dt)=>{if(dt>190)log.late.push({kind,ms:Math.round(dt),s:+rideState().g.s.toFixed(2)})}
    function raf(){
      if(window.traceFrames!==log||rideState().mode==='fin')return
      log.raf++;const now=performance.now();save('animacion',now-frame);frame=now;requestAnimationFrame(raf)
    }
    requestAnimationFrame(raf)
    Worker.prototype.postMessage=function(message,...rest){
      if(window.traceFrames===log&&message.pixels){
        const now=performance.now()
        save('envio',now-lastSubmit);lastSubmit=now
        if(!events.has(this)){
          events.add(this)
          this.addEventListener('message',({data})=>{
            if(!data.time)return
            const elapsed=performance.now()-data.time
            log.samples++;log.delays.push(Math.round(elapsed));save('respuesta',elapsed)
          })
        }
      }
      return last.call(this,message,...rest)
    }
  })
  const start=performance.now()
  const stages=[],snaps=new Set(),timings=[],frames=[]
  let g,prev=0,recoveries=0,stop=null,resolved=false
  const loop=async()=>{
    let data=await state()
    g=data.g
    if(stages.at(-1)!==g.stage){
      console.log(mission,g.stage,g.s.toFixed(1),g.clock.toFixed(1))
      stages.push(g.stage)
    }
    if(ended(g))return
    if(data.mode==='perdida'&&recoveries++<4){
      console.log('Recuperando la cámara simulada',g.s)
      await pose({x:0,y:0,zoom:1})
      await p.click('#primary');await mode('play')
      return loop()
    }
    assert.equal(data.mode,'play')
    assert.ok(performance.now()-start<360000)
    const a=help(g)
    // Reproducir las dos frenadas observadas. Esperar quieto y corregir por video.
    const match=g.dry?56:108
    if(!stop&&g.dir===1&&next(g)?.s===match){
      a.x=0;a.down=false
      if(g.blocked&&g.speed<.01){
        stop={s:g.s,tip:g.tip,side:g.guide.side,at:g.clock}
        console.log('Frenada',stop)
        await shot(mission+'-freno')
        assert.match(g.tip,g.dry?/izquierda/:/Rama baja/)
        await wait(420)
      }
    }
    if(stop&&!resolved&&g.s>match+1.6){
      resolved=true;stop.after=g.s;stop.seconds=g.clock-stop.at
      await shot(mission+'-libre')
    }
    await pose({x:a.x*25,y:a.down?-26:0,zoom:a.down?1:a.slow?.822:a.fast?1.24:1})
    for(const [name,when] of Object.entries({
      entrada:g.s>7&&g.s<13,galopando:g.s>50&&g.s<57,
      puente:!g.dry&&delta(g.s)<9&&g.dir===1,crecida:!g.dry&&delta(g.s)<8&&g.dir===-1,
      casa:g.stage==='casa',subida:g.stage==='sube'&&g.phase>2.5,
      entrega:g.stage==='entrega'&&g.phase>1.26,giro:g.stage==='giro'&&g.phase>1.6,
      llegada:g.stage==='baja'&&g.phase>2.56,ocaso:g.dry&&g.s>486&&g.s<498
    })){
      if(when&&!snaps.has(name)){snaps.add(name);await shot(mission+'-'+name)}
    }
    if(g.clock>prev+.5){timings.push([g.clock,g.s,g.x,g.speed,g.stage,data.input.x,data.input.down]);prev=g.clock}
    await wait(95)
    return loop()
  }
  await loop()
  await shot(mission+'-final')
  fs.writeFileSync(out+'/'+mission+'-ruta.json',JSON.stringify(timings))
  const end=await state()
  const track=isolated?await p.evaluate(()=>traceFrames):undefined
  results.partidas.push({mission,track,signal:end.signal,stop,audio:end.audio,contact:end.stats.footing,stages,fin:g.stage,metros:g.s,tiempo:g.clock,frenadas:g.skips,recoveries,wall:(performance.now()-start)*.001})
  save();assert.equal(g.stage,'ganada');assert.ok(await p.evaluate(()=>tracks.every(t=>!t.active)))
  assert.ok(resolved);assert.deepEqual(end.audio.hits,end.stats.footing.count)
  assert.ok(end.audio.breaths>10)
  for(const k of g.dry?['polvo','arena']:['barro','charco','madera'])assert.ok(end.audio.hits[k]>0)
  await p.click('#home');await pose({x:0,y:0,zoom:1})
}
try{
  await open()
  assert.ok((await state()).audio.enabled);assert.equal(await p.evaluate(()=>tracks.length),0)
  await shot('inicio')
  if(guided){
    assert.ok(await p.isChecked('#practice'))
    results.ensayo={sonidos:[],gestos:[],errores:[]}
    for(const id of ['rescate','botiquin']){
      await p.click('#'+id);await p.click('#listen')
      await signal('muestra-'+id,true)
      for(const tag of (id==='rescate'?['Paso en barro','Trote en charcos','Tablas del puente']:['Trote en tierra seca','Arena suelta']).concat('Frenada y resoplido')){
        await p.waitForFunction(tag=>document.querySelector('#sampleLabel').textContent===tag,tag)
        results.ensayo.sonidos.push(tag)
      }
      await wait(300);const last=(await state()).audio.events
      await wait(950);assert.equal((await state()).audio.events,last)
      await p.waitForSelector('#listen[aria-pressed="false"]')
      assert.equal(await p.evaluate(()=>tracks.length),0)
    }
    for(const [problem,match] of [['NotFoundError',/encontramos/],['NotReadableError',/video/]]){
      await p.evaluate(n=>window.problem=n,problem)
      await p.click('#start');await mode('error')
      const msg=await p.textContent('#desc');assert.match(msg,match);results.ensayo.errores.push(msg)
      await p.click('#home')
    }
    await p.evaluate(()=>window.problem=null)
    await p.click('#start');await mode('practica')
    await shot('practica')
    const neutral={x:0,y:0,zoom:1}
    for(const cmd of [{x:-21},{x:21},{zoom:1.20},{zoom:.84},{y:-24}]){
      await pose({...neutral,...cmd})
      await p.waitForFunction(()=>document.querySelector('#desc').textContent.includes('Gesto reconocido'))
      results.ensayo.gestos.push(await p.textContent('#feedback'))
      await pose(neutral)
      await p.waitForFunction(()=>!document.querySelector('#desc').textContent.includes('Gesto reconocido'))
      assert.equal((await state()).g.clock,0)
    }
    assert.match(await p.textContent('#desc'),/Listo/)
    await shot('lista');save()
    await p.click('#primary');await mode('play')
    // Sólo en el ensayo dirigido de recuperación se acerca la casa.
    await p.evaluate(()=>{const g=rideState().g;g.s=g.finish})
    await p.waitForFunction(()=>rideState().g.stage==='casa')
    await pose({off:true})
    await p.waitForFunction(()=>rideState().signal.missing)
    const still=(await state()).g
    await wait(360);assert.deepEqual((await state()).g,still)
    await pose({off:false,y:-25})
    await p.waitForFunction(()=>!rideState().signal.missing)
    await wait(1220)
    const back=await state()
    assert.ok(back.g.needLift&&back.input.down)
    assert.equal(back.g.hold,0)
    results.ensayo.recuperacion={signal:back.signal,accion:back.g.hold,estado:back.g.stage}
    await shot('rearme');await pose(neutral)
    await p.waitForFunction(()=>!rideState().g.needLift)
    await pose({y:-25})
    await p.waitForFunction(()=>rideState().g.stage==='entrega'&&rideState().g.phase>1.21)
    results.ensayo.grip=(await state()).stats.grip
    await shot('entrega')
    await mode('fin');assert.equal((await state()).g.stage,'ganada')
    assert.ok(await p.evaluate(()=>tracks.every(t=>!t.active)))
  }else if(long){
    await play('rescate');await play('botiquin')
  }else{
    await p.evaluate(()=>window.denied=true)
    await p.click('#start');await mode('error');await shot('permiso')
    await p.click('#home')
    await p.evaluate(()=>window.denied=false)
    await p.check('#practice');await p.click('#start');await p.waitForSelector('#preview.found');await shot('calibracion')
    await mode('practica')
    await p.click('#sense button:last-child')
    await pose({x:10,zoom:1.12,light:.27})
    await p.waitForFunction(()=>rideState().input.x>.45&&rideState().input.fast&&rideState().signal.dim)
    await shot('practica')
    assert.equal((await state()).g.clock,0)
    await p.click('#sense button:nth-of-type(2)')
    await pose({x:0,zoom:1,light:1});await p.click('#primary');await mode('play')
    await signal('inicio',true)
    await pose({x:27,zoom:1.25})
    await p.waitForFunction(()=>rideState().g.x>.9&&rideState().input.fast)
    results.performance=await fitness()
    await shot('galope')
    await pose({x:-28,zoom:.82})
    await p.waitForFunction(()=>rideState().g.x<-.9&&rideState().input.slow)
    await pose({x:0,y:-30,zoom:1})
    await p.waitForFunction(()=>rideState().input.down)
    await p.keyboard.press('Escape');await mode('pausa')
    const paused=(await state()).g;await signal('pausa',false);assert.deepEqual((await state()).g,paused)
    await pose({x:0,y:0});await p.click('#primary');await mode('play');await signal('reanudar',true)
    await p.click('#sound');await signal('silencio',false)
    await p.click('#pause');await p.click('#primary');await mode('play');await signal('sigueEnSilencio',false)
    await p.click('#sound');await signal('reactivado',true)
    const trackCount=await p.evaluate(()=>tracks.length)
    const beforeDrop=(await state()).signal.recovered
    await pose({off:true})
    await p.waitForFunction(()=>rideState().signal.missing&&rideState().signal.cause==='luz')
    const waiting=(await state()).g
    await shot('luz');await wait(400);assert.deepEqual((await state()).g,waiting)
    await pose({off:false});await p.waitForFunction(n=>rideState().signal.recovered>n,beforeDrop)
    assert.equal(await p.evaluate(()=>tracks.length),trackCount)
    const beforeVideo=(await state()).signal.recovered
    await p.evaluate(()=>document.querySelector('video').pause())
    await p.waitForFunction(()=>rideState().signal.missing&&rideState().signal.cause==='video')
    const interrupted=(await state()).g;await wait(490);assert.deepEqual((await state()).g,interrupted)
    await shot('video')
    await p.evaluate(()=>document.querySelector('video').play())
    await p.waitForFunction(n=>rideState().signal.recovered>n,beforeVideo)
    assert.equal(await p.evaluate(()=>tracks.length),trackCount)
    const beforeBlank=(await state()).signal.recovered
    await pose({off:true,blank:true})
    await p.waitForFunction(()=>rideState().signal.missing&&rideState().signal.cause==='rostro')
    await shot('sin-rostro')
    await pose({off:false,blank:false})
    await p.waitForFunction(n=>rideState().signal.recovered>n,beforeBlank)
    const beforeWorker=(await state()).signal.recovered
    await p.evaluate(()=>window.skipOne=true)
    await p.waitForFunction(()=>rideState().signal.missing&&rideState().signal.cause==='demora')
    const stalled=(await state()).g;await shot('demora')
    await p.waitForFunction(n=>rideState().signal.recovered>n,beforeWorker)
    assert.ok((await state()).g.clock-stalled.clock<.65)
    assert.equal(await p.evaluate(()=>tracks.length),trackCount)
    results.recovery=(await state()).signal
    await pose({off:true});await mode('perdida')
    await shot('perdida')
    const lost=(await state()).g;await wait(620);assert.deepEqual((await state()).g,lost)
    assert.ok(await p.evaluate(()=>tracks.every(t=>!t.active)))
    await pose({off:false});await p.click('#primary');await mode('play')
    assert.ok((await state()).g.clock-lost.clock<.5)
    assert.ok((await state()).g.s>=lost.s)
    await p.keyboard.press('c');await mode('calibrar')
    const anchor=(await state()).g
    await wait(390);assert.deepEqual((await state()).g,anchor)
    await mode('play')
    assert.ok((await state()).g.clock-anchor.clock<.5)
    await p.click('#sound');await p.click('#pause');await p.click('#home');await mode('inicio')
    await p.uncheck('#practice');await p.click('#botiquin');await p.click('#start');await mode('play')
    await signal('nuevaSesion',true);await shot('desierto')
    await p.evaluate(()=>tracks.at(-1).getVideoTracks()[0].dispatchEvent(new Event('ended')))
    await mode('error');const disconnect=(await state()).g
    await wait(250);assert.deepEqual((await state()).g,disconnect)
    await p.click('#primary');await mode('play');assert.ok((await state()).g.s>=disconnect.s)
    await p.click('#pause');await p.click('#home')
    await p.click('#start');await p.click('#home');await wait(600)
    assert.ok(await p.evaluate(()=>tracks.every(t=>!t.active)))
    for(const [width,height] of [[390,844],[844,390],[320,568]]){
      await p.setViewportSize({width,height});await wait(220);await shot('inicio-'+width)
      assert.ok(await p.locator('#start').isInViewport?.()??await p.locator('#start').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight))
    }
  }
  assert.deepEqual(errors,[]);save();console.log('OK',out)
}finally{
  await shot('ultimo').catch(()=>{});console.log(await state().catch(()=>{}),errors);await browser.close()
}
