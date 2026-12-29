// Poses sintéticas, reloj de captura y controles reales de Pulso.
// --web usa la salida de web ya compilada sin abrir cámara ni escribir capturas.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Camera,RaisedArms} from '../src/vision/camera.js'
import {Boxing} from '../src/vision/boxing.mjs'
import {RitmoCorporal} from '../src/vision/ritmo.mjs'
import {clip} from './test-pulso-webcam.mjs'

const guard=clip(0,1,false)(-1)
function poseAt(time,up=[0,0],hand=-1,drive=0){
 const s=structuredClone(guard)
 for(const i of [0,1]){
  const side=i?1:-1
  const x=hand===i?drive:0
  for(const j of [13,15,19]){
   const el=j===13
   const ax=(el?.214:.148)*side-(el?.018:.088)*x*side
   const z=(el?.09:.20)+(el?.125:.235)*x
   const y=(el?-.177:.084)+(el?.133:.077)*x+up[i]*(el?.345:.293)+(j===19?.045:0)
   Object.assign(s.world[i+j],{x:ax,y:-y,z:-z})
   const f=1.04/(2.55-z)
   Object.assign(s.pose[i+j],{x:.5+ax*f/(16/9),y:.44-y*f,z:-z*f})
  }
 }
 s.time=time
 return s
}

const high=[1,1],low=[0,0]
// Los mensajes de manos llegan por separado en equipos con dos workers.
// La pérdida de una pose sí debe suspender el aprendizaje entre muestras.
for(const loss of ['pose','face','shoulder','wrist','corner','long']){
 const cam=new Camera('pu',{}),b=cam.box
 cam.owner={}
 let t=0
 const feed=(kind='',ms=40)=>{
  const data=poseAt(t+=ms)
  const id={face:0,shoulder:11,wrist:15}[kind]
  if(id!=null)data.pose[id].visibility=.01
  if(['pose','long','corner'].includes(kind))delete data.pose
  cam.ingestPose(data,{ratio:16/9},kind!=='corner')
  return cam.guardHold.sample(b,0,t)
 }
 let partial
 for(let i=0;i<16;i++)partial=feed()
 assert.equal(partial,280/340)
 const bar=feed(loss,loss==='long'?600:40)
 assert.equal(bar,loss==='long'?0:partial)
 assert.equal(cam.guardHold.sample(b,0,t+20),bar,'Un repintado suma tiempo')
 assert.equal(feed(),loss==='corner'?1:bar,'Intervalo sin postura acreditado: '+loss)
 if(loss==='long')assert.equal(b.frame[0],0)
 for(let i=0;i<10;i++)feed()
 assert.equal(cam.guardHold.sample(b,0,t),1)
 cam.resetCenter()
 assert.equal(cam.guardHold.sample(b,t,t),0,'Residuo al recalibrar')
}
{
 const cam=new Camera('pu',{})
 cam.owner={}
 for(const [i,part] of ['face','shoulders','crop',''].entries()){
  const data=poseAt(i*100)
  if(part==='face')data.pose[0].visibility=.12
  if(part==='shoulders')data.pose[11].visibility=.12
  if(part==='crop')data.pose[12].x=.99
  if(!part)delete data.pose
  cam.ingestPose(data,{ratio:16/9})
  assert.equal(cam.poseIssue,part)
  assert.ok(!cam.posePrompt(true,false,data.time+40).includes('Waiting'))
 }
 cam.ingestPose({time:860},{ratio:16/9},false)
 assert.match(cam.posePrompt(false,false,870),/Esperando señal/)
 assert.match(cam.posePrompt(true,true,870),/Count paused · Waiting/)
}
for(const side of [-1,1])for(const aspect of [16/9,1,9/16])for(const distance of [1.4,1.75,2.55,3.5]){
 const cam=new Camera('pu',{}),hook=clip(1,side,false,{aspect,distance,armScale:.85})
 cam.owner={}
 for(let i=-20;i<21;i++){
  const ms=Math.round(i*1000/30)
  cam.ingestPose({...hook(ms),time:ms+1000},{ratio:aspect})
 }
 assert.equal(Number.isFinite(cam.sideCropAt),aspect===9/16&&distance===1.4,'Recorte lateral')
 assert.ok(cam.box.ready)
 cam.resetCenter()
 assert.equal(cam.sideCropAt,-Infinity)
}
for(const loss of ['pose','shoulder','elbow','wrist','face','long']){
 const cam=new Camera('pu',{}),target={}
 cam.owner={}
 let t=0,count=0
 const step=(pose,kind='')=>{
  const data=poseAt(t+=kind==='long'?260:40,pose)
  const id={face:0,shoulder:11,wrist:15,elbow:13}[kind]
  if(id!=null)data.pose[id].visibility=.3
  if(kind==='pose'||kind==='long')delete data.pose
  cam.ingestPose(data,{ratio:16/9})
  if(cam.raised.sample(cam.box,target,t+1))count++
  return cam.raised.progress
 }
 for(let i=0;i<24;i++)step(low)
 for(let i=0;i<13;i++)step(high)
 const before=cam.raised.progress
 assert.ok(before>.9&&before<1)
 step(high,loss)
 const paused=step(high)
 const recover=['pose','shoulder','elbow'].includes(loss)
 assert.equal(paused,recover?before:0)
 assert.equal(count,0,'Activación al recuperar una postura')
 for(let i=0;i<24;i++)step(high)
 assert.equal(count,Number(recover),'Señal parcial '+loss)
}
for(const hz of [10,15,20,25,30,60]){
 const box=new Boxing(),arms=new RaisedArms()
 let t=0,target={},count=0
 const feed=(ms,p,mutate=()=>{})=>{
  for(let i=0;i<Math.ceil(ms*hz/1000);i++){
   t+=1000/hz
   box.ingest(poseAt(t,p),16/9)
   mutate(box)
   if(arms.sample(box,target,t+10))count++
   assert.ok(!arms.sample(box,target,t+20),'Una imagen no cuenta dos veces')
  }
 }
 feed(1200,low)
 feed(840,[1,0]);feed(850,[0,1]);feed(330,high)
 assert.equal(count,0)
 feed(240,low);feed(800,high)
 assert.equal(count,1)
 target={};feed(860,high)
 assert.ok(arms.lower)
 assert.ok(arms.blockPause)
 assert.equal(count,1)
 for(const loss of [b=>b.points[15].visibility=.12,b=>b.points[16].y=-.01,b=>b.arms[0]=null,
                      b=>b.points[14].presence=.15,b=>b.points[11].visibility=.09]){
  feed(300,low);feed(220,high);feed(100,high,loss);feed(720,high)
  assert.equal(count,1)
 }
 feed(300,low);feed(280,high);t+=440;feed(750,high)
 assert.equal(count,1)
 feed(240,low);feed(720,high)
 assert.equal(count,2)
 target=null;feed(2300,high)
 assert.ok(arms.blockPause)
 feed(350,low);assert.ok(!arms.blockPause)
 feed(2200,high);assert.equal(count,2)

 target={}
 const near=(b,delta)=>{
  const p=b.points,span=b.base.span
  p[16].y=Math.min(p[0].y-.155*span,(p[11].y+p[12].y)/2-.58*span)+delta*span
 }
 feed(250,low);feed(750,high,b=>near(b,.018))
 assert.equal(count,2,'No iniciar por debajo de la línea')
 feed(240,high);feed(650,high,b=>near(b,.018))
 assert.equal(count,2,'No confirmar por debajo de la línea')
 let i=0
 feed(1000,high,b=>near(b,i++%Math.ceil(hz*.26)===2?.018:-.065))
 assert.equal(count,3,'Oscilación de la muñeca a '+hz+' Hz')
}

// Levantar un brazo una fracción de segundo antes que el otro al pausar
// tampoco puede introducir un golpe en las series ni en la pera libre.
let raises=0
for(const hz of [12,15,20,25,30,60])for(const ms of [180,290,400,600,800])
for(const delay of [0,20,40,60,80,100,120]){
 const box=new Boxing(),tracker=new RitmoCorporal('perita')
 let t=0
 const sample=up=>{
  t+=1000/hz
  box.ingest(poseAt(t,up),16/9)
  const row=tracker.sample(box,t)
  assert.ok(!row.event,'Falso toque al pausar '+[hz,ms,delay])
 }
 for(let i=0;i<hz;i++)sample(high)
 assert.ok(!tracker.base)
 for(let i=0;i<hz;i++)sample(low)
 assert.ok(tracker.base)
 for(let i=0;i<2.2*hz;i++)sample([0,1].map(j=>Math.min(1,Math.max(0,(1000*i/hz-delay*j)/ms))))
 assert.ok(tracker.held>1080)
 raises++
}
console.log(raises,'gestos sin golpes espurios. Un solo avance por gesto, incluso ante pérdida o cambio de pantalla.')

if(process.argv.includes('--web')){
 const {chromium}=await import('playwright')
 const html=readFileSync(new URL('../docs/Pulso.html',import.meta.url),'utf8')
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},permissions:[]})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
  await page.addInitScript(()=>{
   // Interceptar solo el reloj principal. El resto del DOM conserva su RAF.
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>{
    if(window.appFrame===f||!window.appFrame&&window.pulso&&pulso.screen==='home'){
     window.appFrame=f
     return 0
    }
    return raf.call(window,f)
   }
   window.calledVideo=false
   navigator.mediaDevices.getUserMedia=()=>{calledVideo=true;throw Error('Cámara inesperada')}
  })
  await page.goto('https://pulso.test/#qa')
  await page.waitForFunction(()=>window.pulso?.view&&window.appFrame)
  const taps=[0,1].map(h=>[.2,.55,.88,1,.88,.5,.19,0,0,0,0,0,0].map(u=>poseAt(0,low,h,u)))
  const ramp=Array.from({length:13},(_,i)=>poseAt(0,[0,1].map(j=>Math.min(1,Math.max(0,(i-2*j)/10)))))
  await page.evaluate(({idle,raised,taps,ramp})=>{
   const a=pulso,c=storyTest.cam,st=storyTest.story,b=st.cam.box,r=st.cam
   a.profile.volume=0;st.options.voice=0;st.options.coach=false
   c.stream={getVideoTracks:()=>[{readyState:'live',muted:false}],getTracks:()=>[]}
   r.owner=c;r.ready=true;r.failed=false;r.tracker=null;b.enabled=true
   c.poll=()=>{c.pollPose(performance.now());return 0}
   let clock=performance.now()
   performance.now=()=>clock
   storyTest.world.draw=()=>{}
   const act=what=>document.querySelector('[data-act="'+what+'"]').click()
   const frame=(s=idle)=>{
    clock+=40
    b.ingest({...s,time:clock},16/9)
    appFrame(clock)
   }
   const many=(n,high=false)=>{for(let i=0;i<n;i++)frame(high?raised:idle)}
   const stand=n=>{
    for(let i=0;i<n;i++){
     r.ingestPose({...idle,time:clock+=17},{ratio:16/9})
     a.advance()
    }
   }
   const absent=(ms,n=1)=>{
    clock+=ms
    r.ingestPose({time:clock},{ratio:16/9})
    const f=a.fight,frame0=f.frame
    for(let i=0;i<n;i++)a.advance()
    a.hud.paint(f,false,true)
    return {ticks:f.frame-frame0,text:document.querySelector('#call').textContent}
   }
   const late=(mode,delay,extended,jab)=>{
    a.start(mode,3,-1,501)
    const f=a.fight,engine=f.bag||f.duel
    if(!f.bag)f.resume()
    for(let i=0;i<12;i++){
     r.ingestPose({...idle,time:clock+=40},{ratio:16/9})
     a.advance();a.advance()
    }
    const last=b.last,before=f.stats.thrown
    clock+=240;a.advance()
    check(f.lost,'No se protegió la pelea tras perder señal')
    clock+=35
    r.ingestPose({...extended,time:last+delay},{ratio:16/9})
    a.advance()
    const first=engine.motion
    check(!f.lost&&first[0]===0&&b.frame[0]===(delay>220?0:delay),'Reanudar sin mutar captura')
    a.advance()
    check(first===engine.motion&&f.stats.thrown===before&&!f.stats.landed,'Golpe al volver '+mode+' '+delay)
    if(!f.bag)check(a.record.lastPose===first,'Cinta de retorno')
    for(const pose of jab){
      r.ingestPose({...pose,time:clock+=33},{ratio:16/9})
      a.advance();a.advance()
    }
    check(f.stats.thrown===before+1&&f.stats.landed===1,'Recto deliberado tras recuperar '+mode)
   }
   const check=(ok,msg)=>{if(!ok)throw Error(msg+' en '+a.screen)}
   const align=()=>{
    act('webcam')
    c.calibrate();many(24)
    check(c.canPlay&&r.raised.armed,'No quedó lista la calibración')
    many(10,true)
    check(a.screen==='webcam'&&r.raised.progress>.5,'Confirmación adelantada o ausente')
    many(7,true)
   }
   const gym=()=>st.stage.rhythm
   Object.assign(window,{a,c,st,b,r,act,many,check,align,gym,frame,stand,absent,late})
   for(const k of ['bagMenu','circuits','punches','training']){
    a.go(k);align()
    check(a.screen===k,'Destino de cámara '+k)
   }
   act('peritaLibre');many(40,true)
   check(gym().state==='ready'&&gym().serie.free&&!gym().corporal.base,'Gesto heredado de calibración')
   many(23);many(32,true);many(14)
   check(gym().state==='running'&&gym().tracked,'Inicio por gesto')
   for(let i=0;i<8;i++){
    for(const pose of taps[i%2])frame(pose)
    check(gym().serie.hits===i+1&&gym().serie.last.key==='LR'[i%2],'Toque de webcam '+i)
   }
   for(const pose of ramp)frame(pose)
   many(65,true)
   check(gym().state==='paused'&&gym().serie.hits===8,'Pausa sin puntos ni reinicio por mantener arriba')
   many(17);many(29,true);many(42)
   check(gym().state==='running','Reanudación')
   a.command('pause')
   document.querySelector('#ritmoGimnasio .source').click()
   document.querySelector('#ritmoGimnasio .go').click()
   check(!gym().tracked&&gym().state==='running','Cambio a teclado')
  },{idle:poseAt(0),raised:poseAt(0,high),taps,ramp})
  for(const key of ['j','k','ArrowLeft','ArrowRight']){
   await page.keyboard.press(key)
   await page.evaluate(()=>many(7))
  }
  await page.keyboard.press('p')
  assert.deepEqual(await page.evaluate(()=>[gym().state,gym().serie.left,gym().serie.right]),['paused',6,6])
  await page.keyboard.press('Escape')
  await page.evaluate(()=>{
   check(a.screen==='training'&&!gym(),'Salida de la pera')
   a.go('home');act('locker')
  })
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.evaluate(()=>{
   const w=JuegosTV.locker,[build,face]=w.rows()
   check(build.index===build.count-1&&face.index===1&&w.focus==='Face','Ajustar con flechas')
  })
  await page.keyboard.press('Escape')
  await page.evaluate(()=>{
   const w=JuegosTV.locker,original=w.snapshot()
   check(a.screen==='home'&&w.read().value===original,'Escape cancela el borrador')
   // Mando virtual con cruceta y botones A y B en la misma ruta de polling.
   const pad={index:0,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
   const press=i=>{pad.buttons[i].pressed=true;frame();pad.buttons[i].pressed=false;frame()}
   try{
    press(0);press(13);press(15)
    check(a.screen==='locker'&&w.focus==='Face'&&w.rows()[1].index===1,'Seleccionar con mando')
    press(1)
    check(a.screen==='home'&&w.read().value===original,'Cancelar con mando')
   }finally{delete navigator.getGamepads;frame()}
  })
  const {buildSync}=await import('esbuild')
  await page.addScriptTag({content:buildSync({entryPoints:['src/vision/tracking.ts'],target:'es2022',format:'iife',globalName:'PoseFixture',bundle:true,write:false,minify:true}).outputFiles[0].text})
  await page.evaluate(()=>{
   const ready=()=>{
    many(8)
    for(const m of document.getAnimations())if(Number.isFinite(m.effect?.getTiming()?.iterations))m.finish()
   }
   // Proyectar 21 puntos por mano por el mismo filtro de dedos usado en juego.

   function handAt(x,y,right,index=true,palm=false){
    const side=right?1:-1,ratio=16/9
    const p=[],put=(n,u,v,w=0)=>p[n]={x:x+side*(u+.017)/ratio,y:y+v+.087,z:w/ratio}
    put(0,0,0)
    for(let i=0;i<4;i++)put(i+1,-.012-.006*i,-.008-.006*i,-.003*i)
    for(let j=0;j<4;j++){
     const u=-.017+.012*j,n=5+4*j
     put(n,u,-.042)
     if(palm||index&&j===0){
      put(n+1,u,-.062);put(n+2,u,-.076);put(n+3,u,-.087)
     }else{
      put(n+1,u,-.046,-.019);put(n+2,u,-.032,-.023);put(n+3,u,-.021,-.016)
     }
    }
    return {points:p,right}
   }
   const t=r.tracker=new PoseFixture.Tracking(c.video)
   r.centered=true
   const point=(name,n=10,right=true,gesture='index')=>{
    const button=document.querySelector('[data-act="'+name+'"]')
    const rect=(document.querySelector('.panel')||document.querySelector('#ui')).getBoundingClientRect(),el=button.getBoundingClientRect()
    const u=(el.left+.5*el.width-rect.left)/rect.width
    const v=(el.top+.5*el.height-rect.top)/rect.height
    const x=b.base.sx+((u-.5)*1.68+(right?1:-1)*.34)*b.base.span/t.ratio
    const y=b.base.sy+((v-.5)*1.28-.14)*b.base.span
    for(let j=0;j<n;j++){
     const dt=performance.now()+40
     const h=handAt(x,y,right,gesture==='index'||gesture==='raised',gesture==='palm')
     t.ingest({time:dt,hands:gesture==='absent'?[]:[h]},dt)
     many(1,gesture==='raised')
    }
   }
   const selected=()=>document.querySelector('.pick.chosen').dataset.act
   const w=JuegosTV.locker,original=w.snapshot()
   ready()
   point('campaign',36);point('training',36)
   point('locker',35,true,'raised')
   check(a.screen==='home','No activar el vestuario al alzar ambos brazos')
   const progress=a.profile.cleared
   a.profile.cleared=1;a.go('home');ready()
   check(r.raised.target?.dataset.act==='campaign','Continuar historia disponible')
   point('locker',22);point('locker',7,true,'raised')
   point('locker',18)
   check(a.screen==='home','Alzar los brazos interrumpe la selección por índice')
   point('locker',19)
   check(a.screen==='locker','Entrar al vestuario sin mouse')
   a.profile.cleared=progress
   ready()
   for(const right of [true,false])for(const row of w.rows()){
    point('wear'+row.key,36,right)
    check(w.focus===row.key&&w.rows().find(r=>r.key===row.key).index===row.index+1,'Señalar '+row.key)
   }
   const preview=w.read().value
   point('wearPrev',36,true,'palm');point('wearPrev',36,true,'fist')
   check(w.read().value===preview,'La palma y el puño no activan un botón al cambiar de mano')
   point('wearPrev',60)
   check(w.rows().at(-1).index===1,'Anterior una sola vez')
   point('wearNext',34)
   point('wearSave',17)
   check(a.screen==='locker'&&w.snapshot()===original&&w.read().value===preview,'No guardar antes de confirmar')
   point('wearSave',20)
   check(a.screen==='home'&&w.snapshot()===preview,'Guardar el vestuario')
   act('locker');ready()
   point('wearDefault',40)
   check(w.read().value===original&&w.snapshot()===preview,'Restaurar solo en borrador')
   point('wearCancel',40)
   check(a.screen==='home'&&w.read().value===preview,'Cancelar la restauración')
   a.activate('practice');ready()
   const clicks=[]
   const record=e=>clicks.push(e.target.closest('button')?.dataset.act)
   document.addEventListener('click',record,true)
   for(const right of [true,false])for(let i=1;i<=18;i++){
    const rival='rival'+(i%18)
    point(rival,31,right)
    check(selected()===rival&&clicks.splice(0).join()===rival,'Índice '+rival)
   }
   point('rival0',48,false)
   point('rival4',34,true,'palm');point('rival3',40,false,'fist')
   point('rival5',15,false);point('rival5',13,false,'absent');point('rival5',14,false)
   check(!clicks.length,'Rival repetido, palma, puño o pérdida')
   point('fixed',64,false);point('slow',32,false);point('fixed',32,false)
   check(clicks.splice(0).join()==='fixed,slow,fixed','Sostener y pasar a la opción vecina')
   st.options.pointMenus=false
   point('rival3',32,false);check(!clicks.length,'Puntero sin habilitar')
   st.options.pointMenus=true
   point('start',33,false)
   check(clicks.join()==='start','Pelear sólo al apuntar al botón')
   document.removeEventListener('click',record,true)
   r.tracker=null
  })
  await page.waitForFunction(()=>pulso.screen==='fight')
  await page.evaluate(()=>{
   many(2)
   check(document.querySelector('#menuFinger').hidden,'Puntero visible durante pelea')
   check(a.fight.opts.equipo===JuegosTV.locker.snapshot(),'Vestuario guardado al crear el combate')
   for(const mode of ['bag','bagDummy','bagDrill']){
    a.start(mode,0)
    check(a.fight.opts.equipo===JuegosTV.locker.snapshot(),'Vestuario en '+mode)
   }
   for(const k of ['tutorial','practice','arcade','trial']){
    a.start(k,0);many(4)
    check(r.raised.target?.id==='skip','Botón omitir '+k)
    many(16,true)
    check(a.fight.state==='fight','Salto de presentación '+k)
    a.go('pause');many(24,true)
    check(a.screen==='pause','Segundo salto con brazos arriba')
    many(5);many(16,true)
    check(a.screen==='fight','Reanudar '+k)
   }
   a.go('pause');align()
   check(a.screen==='fight','Volver desde calibración en pausa')
   st.options.raiseArms=false;a.go('pause');many(6);many(25,true)
   check(a.screen==='pause','Opción desactivada')
   st.options.raiseArms=true;act('resume')
   st.options.cinematic=true;st.options.replayPunch=true;a.profile.reduced=false
   a.start('arcade',0,-1,501)
   const f=a.fight,reel=storyTest.reel
   f.resume();f.enemy.hp=1;f.open=33
   for(let i=0;i<50;i++){
    reel.remember(f);f.step(i===9?1:0)
    if(f.state==='count'&&f.enemy.t>=11)break
   }
   const saved=f.frame
   many(8,true)
   check(reel.view&&r.raised.target?.id==='impactReplay','Repetición de la caída')
   many(5);many(14,true)
   check(!reel.view&&document.querySelector('#impactReplay').hidden&&saved===f.frame,'Omitir sin avanzar el combate')
   st.progress.seen={};a.go('home');align()
  })
  await page.waitForFunction(()=>st.active)
  await page.evaluate(()=>{
   many(20,true)
   check(st.active&&r.raised.lower,'Doble avance de calibración a corte')
   many(5);many(15,true)
   check(!st.active&&a.fight.state==='intro','Omitir la escena de campaña')
   many(8);many(16,true)
   check(!r.raised.target&&a.fight.state==='intro','No omitir una presentación sin botón')
   check(!calledVideo,'Cámara real')
  })
  const jab=clip(0,-1,false)
  await page.evaluate(({extended,jab})=>{
   for(const mode of ['bag','arcade'])for(const delay of [50,80,115,165,200,260])late(mode,delay,extended,jab)
  },{extended:clip(0,1,false)(361),jab:Array.from({length:28},(_,k)=>jab((k-8)*33))})
  for(const rival of [3,4]){
   await page.evaluate(({rival,raised,extended})=>{
    st.progress.seen=Array(20).fill(true)
    st.options.replayPunch=false
    a.start('campaign',rival,-1,501)
    const f=a.fight
    check(absent(600,13).ticks===13&&!f.lost,'Cámara bloquea presentación')
    f.resume();many(4)
    const left=f.left,hp=f.enemy.hp,player=f.player.hp
    const short=absent(240),long=absent(330,20)
    check(!short.ticks&&!short.text.includes('hombros')&&!long.ticks&&long.text.includes('hombros'),
      'Umbral de aviso')
    check(f.left===left&&f.enemy.hp===hp&&f.player.hp===player,'Cambió el combate en pausa')
    frame(extended)
    check(!f.lost&&a.record.lastPose[0]===0&&f.enemy.hp===hp&&!f.stats.thrown,
      'Golpe al recuperar seguimiento')
    f.fall('enemy')
    const count=absent(350,60)
    check(count.text.includes('Cuenta del árbitro')&&!f.lost&&f.count===2&&count.ticks===60,
      'Se tapó la cuenta del rival')
    check(absent(330,100).ticks===90&&f.lost&&!f.lostNotice&&f.state==='fight',
      'Retorno al ring sin señal')
    f.fall('player')
    check(!absent(50).ticks&&!f.lostCount,'Aviso heredado de la pelea')
    const pause=absent(300,80)
    check(!pause.ticks&&!f.rise&&!f.count&&!f.lostNotice&&f.lostCount&&
      pause.text.includes('Vega')&&pause.text.includes('Cuenta en pausa'),'Cuenta propia sin señal')
    stand(79)
    check(f.rise>.98&&f.rise<.9999&&!absent(240,12).ticks,'Se regaló el último paso')
    stand(1)
    check(absent(240,12).ticks===10&&f.state==='fight'&&f.lost,'Cuenta ya ganada por Vega')
    frame()
    check(!f.lost&&!f.lostCount&&f.state==='fight','No se recuperó la cuenta')
    f.end('player','PTS');a.profile.cleared=rival+1;a.go('results');many(7)
    const btn=r.raised.target
    check(btn?.dataset.act==='campaign','No se puede continuar desde resultados')
    window.resultClicks=0
    btn.addEventListener('click',()=>resultClicks++)
    many(8,true);many(5)
    check(!resultClicks,'Gesto parcial aceptado')
    for(let i=0;i<23;i++){
      const p=structuredClone(raised)
      if(i%5===2){
        const v=p.pose,span=b.base.span
        v[16].y=Math.min(v[0].y-.155*span,(v[11].y+v[12].y)/2-.58*span)+.018*span
      }
      frame(p)
    }
    check(resultClicks===1&&!calledVideo,'Continuar con leve oscilación del puño')
   },{rival,raised:poseAt(0,high),extended:clip(0,1,false)(361)})
   await page.waitForFunction(()=>pulso.screen==='fight')
   await page.evaluate(()=>check(a.fight.opts.rival===a.profile.cleared,'Destino al continuar'))
  }
  assert.deepEqual(errors,[])
  console.log('Web en una sesión. Calibración, gimnasio, perita libre, pausa, vestuario, rivales, combate, tutorial, historia, repetición, cuentas y continuar ante Dante y Teo OK.')
 }finally{await browser.close()}
}
