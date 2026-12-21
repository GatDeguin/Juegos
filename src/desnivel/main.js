import {screens,timecode} from './screens.js'
import {createRace,step,sector,zones,end,drill,guidance,clamp,mix,cue} from './race.mjs'
import {makeView} from './view.js'
import {RideAudio} from './audio.js'
import {Webcam} from './camera.js'
import {format,photo,recordCanvas} from './export.js'

const $=selector=>document.querySelector(selector)
const main=$('main'),canvas=$('#world'),preview=document.createElement('canvas')
const sound=new RideAudio(),keys=new Set(),touch=new Map()
const get=(name,fallback)=>{try{return JSON.parse(localStorage.getItem('desnivel.'+name))??fallback}catch{return fallback}}
const save=(k,v)=>{try{localStorage.setItem('desnivel.'+k,JSON.stringify(v))}catch{}}
let record=get('praga',null),quality=get('quality','high'),volume=get('audio',false)
let mode=get('view','pov'),web=false,visible=true,view,camera,page='home',r=createRace()
let countdown=0,last=0,accum=0,jump=false,failed=false,resuming=false,lostAt=0
let log=[],replay,old,isRecord,readout,learning,practice=false
let capture=null
const dt=1/120
const copyState=()=>({...r,splits:undefined})
const setText=(s,t)=>{const el=$(s);if(el&&el.textContent!==t)el.textContent=t}
function resize(){
  if(capture)cancelClip()
  // Mobile innerWidth can include the previous transformed HUD during rotation.
  const {clientWidth:w,clientHeight:h}=document.documentElement
  const hud=page==='ride'||page==='replay',portrait=h>w
  const scale=Math.min(w/(portrait?960:1920),h/(portrait?(hud?1530:1660):1080))
  main.style.setProperty('--scale',scale)
  main.style.width=hud?w/scale+'px':''
  main.style.height=hud?h/scale+'px':''
  if(view&&!canvas.hidden){
    view.resize(quality)
    if(page==='pause')view.render(r,mode)
  }
}
function labels(){
  setText('#sound','Sonido · '+(volume?'Sí':'No'))
  setText('#quality','Calidad · '+(quality==='low'?'Ligera':'Alta'))
  setText('#swap',page==='replay'?({side:'Lateral',chase:'3.ª persona',pov:'POV'})[replay.mode]:'C · '+(mode==='pov'?'POV':'3.ª persona'))
  setText('#preview',visible?'V · Ocultar':'V · Webcam')
  setText('#method','Giro · '+({auto:'Mixto',tilt:'Inclinación',depth:'Profundidad'})[camera?.pose.mode])
  for(const id of ['pov','chase'])$('#'+id)?.setAttribute('aria-pressed',String(id===mode))
  if($('.lens'))$('.lens').hidden=!visible
}
function clearControls(){
  keys.clear();touch.clear();jump=false
  if(camera){camera.pose.out.jump=false;camera.pose.pending=0}
}
function draw(name,message=''){
  page=name;clearControls();learning=null
  main.classList.remove('fallen')
  main.dataset.page=page
  main.innerHTML=screens[page]({web,r,record,isRecord,old,message})
  canvas.hidden=!['ride','pause','replay'].includes(page)
  if($('#mirror')){
    preview.width=page==='cal'?800:270;preview.height=page==='cal'?600:480
    $('#mirror').append(preview)
  }
  if(page==='cal')$('#continue').disabled=true
  if(page==='ride'){
    readout={ticks:[...document.querySelectorAll('.ticks i')],bar:$('#progress'),count:$('.count'),prompt:$('#prompt'),delta:$('#delta'),air:$('#air')}
  }
  if(page!=='ride')sound.drive(null)
  labels();resize()
}
function stopCam(){
  camera?.close();camera=null;lostAt=0
}
function home(){
  stopCam();resuming=false;web=false;practice=false;log=[];draw('home')
}
function activate(){
  stopCam();web=true;draw('cal')
  camera=new Webcam(preview,msg=>{
    if(['ride','pause'].includes(page))resuming=true
    stopCam();draw('error',msg)
  })
  camera.start()
}
function manual(){
  stopCam();web=false;begin(resuming)
}
function begin(resume){
  if(web&&!camera?.pose.neutral){activate();return}
  if(!resume){
    r=createRace(practice);log=[];old=practice?null:record;isRecord=false;log.push(copyState())
  }
  resuming=false;countdown=resume?1.5:3;lostAt=0;accum=0
  draw('ride')
  try{
    if(!view)view=makeView(canvas)
    resize();view.render(r,mode)
  }catch(e){
    console.error(e);stopCam();web=false
    draw('error','No se pudo iniciar WebGL 2. Usá Chrome o Edge con aceleración gráfica.')
    return
  }
  if(volume)sound.note(475,.19)
  hud()
  last=performance.now()
}
function pause(message='La bajada está en pausa.'){
  if(page!=='ride')return
  resuming=true;draw('pause',message)
}
function finish(){
  stopCam();log.push(copyState())
  isRecord=!r.practice&&(!old||r.t<old.time)
  if(isRecord){
    record={time:r.t,splits:[...r.splits]};save('praga',record)
  }
  draw('result')
}
function startReplay(){
  const center=r.bestAt||r.t-1.5
  const from=Math.max(0,center-3),to=Math.min(r.t,center+1.6)
  replay={at:from,from,to,center,rate:.5,playing:true,mode:'side'}
  draw('replay')
  $('#clip').hidden=!format
  $('#scrub').oninput=e=>{replay.at=mix(from,to,+e.target.value/1000);replay.playing=false;playback(0)}
}
function restoreReplay(message){
  Object.assign(replay,capture.saved)
  capture=null
  for(const el of main.querySelectorAll('button,input'))el.disabled=false
  setText('#clip','Crear clip · 8 s');setText('#saving',message)
  labels()
  if(!failed)playback(0)
}
function cancelClip(){
  if(!capture)return
  capture.stop(false)
  restoreReplay('Grabación cancelada')
}
function createClip(){
  if(capture)return cancelClip()
  const session={saved:{...replay},start:performance.now()}
  try{
    session.stop=recordCanvas(canvas,msg=>{if(capture===session)restoreReplay(msg)})
  }catch{setText('#saving','No se pudo iniciar el video');return}
  capture=session
  for(const el of main.querySelectorAll('button:not(#clip),input'))el.disabled=true
  setText('#clip','Cancelar')
  replay.playing=false
  playback(0)
}
function playback(elapsed){
  if(capture){
    const t=(performance.now()-capture.start)/1000
    if(t>=8){
      if(!capture.ending){
        capture.ending=true
        setText('#saving','Guardando…')
        capture.stop(true)
      }
      return
    }
    // Establish speed in POV, cut to the rider at takeoff, then repeat
    // the flight from the side at half speed. Work with short runs too.
    const {from,to,center}=replay
    const next=t<1.73?'pov':t<4?'chase':'side'
    if(next!==replay.mode){replay.mode=next;labels()}
    const slow=Math.max(from,Math.min(to-2,center-1.7))
    replay.at=t<4?mix(from,Math.min(from+4,to),t/4):mix(slow,Math.min(slow+2,to),(t-4)/4)
    setText('#saving','Grabando · '+Math.floor(t)+' / 8 s')
  }else if(replay.playing){
    replay.at+=elapsed*replay.rate
    if(replay.at>=replay.to){replay.at=replay.to;replay.playing=false}
  }
  const {at,from,to}=replay
  const i=clamp(Math.floor(at*30),0,log.length-2),a=log[i],b=log[i+1]
  const k=clamp((at-a.t)/(b.t-a.t||1))
  const frame={...a}
  if(Math.abs(b.s-a.s)<3)for(const key of ['s','x','y','t','v','vy','tuck','lean','steer','impact','shock','nod','flight','load','crank'])frame[key]=mix(a[key],b[key],k)
  view.render(frame,replay.mode)
  setText('#position',timecode(at-from))
  setText('#toggle',replay.playing?'Ⅱ':'▶')
  $('#scrub').value=(at-from)/(to-from)*1000
}
function changeMode(next){
  if(page==='replay')replay.mode=({side:'pov',pov:'chase',chase:'side'})[replay.mode]
  else{
    mode=next||(mode==='pov'?'chase':'pov')
    save('view',mode)
    if(page==='pause')view.render(r,mode)
  }
  labels()
}
function gesture(now){
  const p=camera.pose
  if(!p.observed||now-p.at>350)return 'BUSCANDO POSTURA'
  if(p.restAt)return 'PAUSA'
  if(p.raisedAt)return p.raised?'BAJÁ LAS MANOS':'MANOS ARRIBA'
  const u=p.out
  if(u.jump){p.out.jump=false;camera.jumped=now}
  if(now-camera.jumped<450||r.air&&page==='ride')return 'EN EL AIRE'
  if(u.brake>.17)return 'FRENANDO'
  if(Math.abs(u.turn)>.24)return u.turn>0?'DERECHA →':'← IZQUIERDA'
  return u.go>.2?'ACELERANDO':'EN POSICIÓN'
}
function setupPose(now){
  const p=camera.pose,found=p.observed&&now-p.at<350,ready=found&&p.neutral
  if(page==='cal'){
    if(learning){
      const {key,at}=learning
      if(now>=at){
        setText('#learned',p.learn(key,now)?'✓ Sensibilidad guardada':'Mantené el gesto y probá de nuevo.')
        learning=null
      }else setText('#learned','Mantené el gesto · '+Math.ceil((at-now)/1000))
    }
    const active=!!ready
    $('#continue').disabled=!active
    $('#learn').hidden=!p.neutral
    const hint={hands:'Separá los puños frente al pecho',feet:'Retrocedé hasta que se vean los dos pies',distance:'Acercate un poco a la cámara',depth:'Ponete de frente y separá los puños'}
    setText('#detect',!camera.active?'Cargando detector local…':!found?hint[camera.missing]||'Puños al frente y pies a la vista':active?'✓ Listo. Subí las dos manos para continuar.':'Mantené la posición…')
    setText('#signal',!active?'POSTURA NEUTRA':gesture(now))
    $('.vline').style.width=(p.neutral?100:found?clamp((now-p.started)/1050)*100:0)+'%'
  }else{
    const g=gesture(now);setText('#feedback',g)
    const k=['ACELERANDO','FRENANDO','DERECHA →','EN EL AIRE'].indexOf(g)
    document.querySelectorAll('.gestures section').forEach((el,i)=>el.classList.toggle('active',i===(g==='← IZQUIERDA'?2:k)))
    $('#go').disabled=!ready
  }
}
const actions={
 cam(){web=true;draw('map')},keyboard(){web=false;draw('map')},home,
 pov:()=>changeMode('pov'),chase:()=>changeMode('chase'),swap:()=>changeMode(),
 start(){practice=false;web?activate():begin(false)},activate,manual,
 practice(){practice=true;web?activate():begin(false)},
 continue(){draw('test')},go(){begin(resuming)},
 pause:()=>pause(),resume:()=>begin(true),restart:()=>begin(false),
 recal(){if(!camera)return activate();camera.pose.reset();draw('cal')},
 method(){const p=camera.pose;p.mode=({auto:'tilt',tilt:'depth',depth:'auto'})[p.mode];labels()},
 preview(){visible=!visible;labels()},
 quality(){quality=quality==='high'?'low':'high';save('quality',quality);resize();labels()},
 sound(){
   volume=!volume;save('audio',volume);labels()
   if(volume){sound.enable();sound.note(660,.25)}else sound.ctx?.suspend()
 },
 full:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}},
 replay:startReplay,exit:()=>draw('result'),clip:createClip,
 photo(){
   replay.playing=false;playback(0)
   const target=replay
   photo(canvas,msg=>{if(page==='replay'&&target===replay&&!capture)setText('#saving',msg)})
 },
 rate(){replay.rate=replay.rate===1?.5:1;setText('#rate',replay.rate===1?'1×':'0,5×')},
 toggle(){if(replay.at>=replay.to)replay.at=replay.from;replay.playing=!replay.playing}
}
for(const key of ['left','right','back'])actions[key]=()=>{
  learning={key,at:performance.now()+3000}
}
main.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||!b.id||b.disabled)return
  if(volume&&!sound.ctx)sound.enable()
  actions[b.id]?.()
})
main.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-key]')
  if(!b)return
  b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.key)
  if(b.dataset.key===' ')jump=true
})
for(const name of ['pointerup','pointercancel','lostpointercapture'])main.addEventListener(name,e=>touch.delete(e.pointerId))
const normalize=k=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'})[k]||k.toLowerCase()
addEventListener('keyup',e=>keys.delete(normalize(e.key)))
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=normalize(e.key)
  if(capture){
    if(k==='escape')cancelClip()
    return
  }
  if(k==='escape'){
    if(page==='ride')pause()
    else if(page==='pause'&&!$('#resume').disabled)begin(true)
    else if(page==='replay')draw('result')
    else if(page!=='home')home()
    return
  }
  if(k==='enter'&&!e.repeat&&document.activeElement===document.body){
    const b=main.querySelector('button.cta:not(:disabled)')
    if(b)b.click()
  }
  if(e.repeat&&k!==' ')return
  if(k==='c'&&['map','ride','pause','replay'].includes(page))changeMode()
  if(page==='cal'&&camera?.pose.neutral&&['1','2','3'].includes(k))actions[['left','right','back'][+k-1]]()
  if(page==='ride'){
    if(k==='v'&&web)actions.preview()
    if(k==='r')begin(false)
    if(['a','d','w','s',' '].includes(k)){
      e.preventDefault();keys.add(k)
      if(k===' '&&!e.repeat)jump=true
    }
  }
  if(page==='replay'&&k===' '&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)actions.toggle()}
})
const down=k=>keys.has(k)||Array.from(touch.values()).includes(k)
function inputs(now){
  const pose=camera?.pose
  const u=pose?pose.take(now):{turn:0,go:0,brake:0,jump:false}
  if(pose?.handsDown(now))pause('Para seguir, levantá las dos manos por encima de los hombros.')
  if(pose&&!pose.observed){
    if(!lostAt)lostAt=now
    if(now-lostAt>1050)pause('Perdí la postura. Volvé al encuadre para seguir o elegí jugar sin cámara.')
    u.go=0;u.turn=0;u.brake=.24
  }else lostAt=0
  if(down('a')||down('d'))u.turn=Number(down('d'))-Number(down('a'))
  if(down('s'))u.brake=1
  if(down('w'))u.go=1
  if(u.jump&&camera)camera.jumped=now
  jump=jump||u.jump
  return u
}
function hud(now=performance.now()){
  const i=sector(r.s),t=timecode(r.t),speed=Math.round(r.v*3.6)
  const {bar,count,prompt,ticks,delta,air}=readout
  setText('#clock',t.slice(0,5));setText('#ms',t.slice(5));setText('#sector',r.practice?'PRÁCTICA':zones[i])
  setText('#zone',r.practice?'P':'0'+(i+1));setText('#speed',String(speed))
  bar.style.width=100*(r.practice?(r.s-drill.start)/(drill.end-drill.start):r.s/end)+'%'
  ticks.forEach((tick,j)=>tick.classList.toggle('hot',j<Math.round(speed/4.5)))
  count.hidden=countdown<=0
  if(countdown>0)count.textContent=Math.ceil(countdown)
  prompt.hidden=false
  const txt=lostAt?'VOLVÉ AL ENCUADRE':countdown>0?(web?'AGACHATE UN POCO PARA ACELERAR':'↑ ACELERAR   ·   ← → GIRAR   ·   ↓ FRENAR   ·   ESPACIO SALTAR'):guidance(r)
  prompt.hidden=!txt
  if(txt)setText('#prompt',txt)
  main.classList.toggle('fallen',r.reset>0)
  const diff=i&&old?.splits?.[i-1]!=null?r.splits[i-1]-old.splits[i-1]:null
  delta.hidden=diff==null||r.t-r.splits[i-1]>5
  if(!delta.hidden)delta.textContent=(diff>0?'+':'')+diff.toFixed(3)+' s'
  air.hidden=!r.air
  if(!air.hidden)air.textContent=r.flight.toFixed(1).replace('.',',')+' m'
  if(camera&&visible)setText('.verb',gesture(now))
}
function update(u,elapsed){
  accum+=elapsed
  while(accum>=dt&&!r.done){
    const prev=r.s
    const event=step(r,{...u,jump},dt)
    jump=false;accum-=dt
    if(volume&&event)sound.cue(event)
    if(volume&&prev<730&&r.s>=730)sound.cue('tram')
    if(log.length/30<=r.t+.000001)log.push(copyState())
    if(r.done){finish();return}
  }
}
function tick(now){
  requestAnimationFrame(tick)
  const elapsed=clamp((now-last)/1000,0,.15);last=now
  if(failed||document.hidden)return
  if(camera?.pose.handsUp(now)){
    if(page==='cal')draw('test')
    else if(page==='test'){begin(resuming);return}
    else if(page==='ride')changeMode()
    else if(page==='pause'){begin(true);return}
  }
  if(page==='cal'||page==='test'){setupPose(now);return}
  if(page==='pause'&&camera)$('#resume').disabled=!camera.pose.observed||now-camera.pose.at>350
  if(page==='replay'){playback(elapsed);return}
  if(page!=='ride')return
  const u=inputs(now)
  if(page!=='ride')return
  if(countdown>0){
    const before=Math.ceil(countdown)
    if(!lostAt)countdown=Math.max(0,countdown-elapsed)
    if(volume&&before!==Math.ceil(countdown))sound.note(countdown?475:950,.25)
    jump=false
  }else update(u,elapsed)
  if(page!=='ride')return
  if(volume)sound.drive(r.reset?null:r)
  hud(now);view.render(r,mode)
}
addEventListener('resize',resize)
addEventListener('blur',()=>{clearControls();pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelClip();pause();camera?.pose.lose()}
  else if(camera)camera.last=performance.now()
})
addEventListener('pagehide',()=>{cancelClip();stopCam();sound.drive(null)})
addEventListener('pageshow',e=>{if(e.persisted)home()})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;cancelClip();pause('Se perdió el contexto gráfico. Esperá a que vuelva.')})
canvas.addEventListener('webglcontextrestored',()=>{failed=false;resize();setText('#pauseText','Gráficos recuperados.')})
if(location.hash==='#qa')window.__dh={
  get r(){return r},get page(){return page},get camera(){return camera},
  get view(){return mode},get record(){return record},get count(){return countdown},
  simulate(fn,until){
    countdown=0
    for(let i=0;i<24000&&page==='ride'&&r.s<until;i++){
      const u=fn(r);jump=!!u.jump;update(u,dt)
    }
    if(page==='ride'){hud();view.render(r,mode)}
  }
}
home();requestAnimationFrame(tick)
