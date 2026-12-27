import {goal,maxAir,clamp,zones,newDive,advance,resultFor,ranking} from './game.js'
import {manos,accionManual} from '../vision/manos.mjs'
import {track,faceControl} from './tracking.js'
import {readSettings,modes,settingsView} from './settings.js'
import {controller} from './controller.js'
import {preload} from './preload.js'
import {logbook} from './capture.js'
import {ocean} from './ocean.js'
import {effects} from './effects.js'
import {activeLock,findChest,workLock,leverInput,pulls} from './lock.js'

const $=id=>document.getElementById(id)
const display=(id,show)=>$(id).hidden=!show
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const canvas=$('ocean'),video=document.querySelector('video'),bar=document.querySelector('.meter i')
const sound=effects(),keys=new Set()
const control={x:0,y:0,fast:false}
let state='home',game,world,mode='manual',muted=false,last=0,pressed=false
let previous,center,stop,lastFaceTime=0,stable=0,reading,returnToGame=false,noticeUntil=0
const prefs=readSettings(),book=logbook(canvas,sound)
let requestId=0
const loading=preload().then(async assets=>{
  const scene=ocean(canvas,prefs,assets)
  await scene.prepare()
  scene.draw(newDive(prefs.route),false)
  world=scene
  $('fill').style.transform='scaleX(1)'
  return true
}).catch(error=>{console.error(error);return false})
let filterFace,results=[],quality=prefs.quality,stopPreview
const tracking={frames:0,gap:0,age:0,manual:0,visible:0,sinManos:false}
const manosLibres=manos(),palanca=accionManual()
const pad=controller(()=>state,pause,resume)
const touches=new Set(),lever=leverInput()
const activeTime=()=>(game?.time||0)+(game?.chest?.time||0)
for(const key of ['music','sea','fx'])sound.balance(key,prefs[key])
for(let i=0;i<55;i++){
  const mote=document.createElement('i'),size=i<13?6+Math.random()*16:1+Math.random()*3
  if(i<13)mote.className='bubble'
  mote.style.cssText='width:'+size+'px;height:'+size+'px;left:'+Math.random()*100+'%;animation-duration:'+(10+Math.random()*24)+'s;animation-delay:-'+Math.random()*32+'s'
  $('motes').append(mote)
}

function audioLabel(){
  $('audio').innerHTML=icon(muted?'mute':'sound')
  $('audio').ariaLabel=$('audio').title=muted?'Activar sonido':'Silenciar'
}
function enableAudio(){
  try{
    if(!muted)sound.start()
    sound.mute(muted)
  }catch{muted=true;audioLabel()}
}
$('audio').onclick=()=>{
  muted=!muted
  enableAudio()
  if(!muted)sound.play('pearl')
  audioLabel()
}
audioLabel()
display('fullscreen',document.fullscreenEnabled)
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{display('fullscreen',false)}
}
document.addEventListener('fullscreenchange',()=>{
  const full=document.fullscreenElement
  $('fullscreen').innerHTML=icon(full?'collapse':'expand')
  $('fullscreen').ariaLabel=$('fullscreen').title=full?'Salir de pantalla completa':'Pantalla completa'
})

function screen(next){
  if(stopPreview){stopPreview();stopPreview=null}
  book.suspend(next!=='play')
  state=next
  document.body.dataset.state=next
  const showGame=['play','pause','end','lostFace'].includes(next)||(next==='settings'&&!!game)
  display('home',next==='home')
  display('cover',!showGame)
  display('ocean',showGame)
  display('mask',showGame)
  display('hud',next==='play')
  display('overlay',!['home','play'].includes(next))
  document.querySelector('.utilities').hidden=next!=='home'
  display('preview',next==='calibrate')
  display('progress',next==='loading')
  pressed=false
  keys.clear();touches.clear();lever.reset();palanca.reset()
  if(next!=='play')sound.ambient(null)
  document.activeElement?.blur()
}
function panel(next,title,html,buttons,close=home){
  screen(next)
  document.querySelector('.sheet').scrollTop=0
  $('title').textContent=title
  $('info').innerHTML=html
  $('actions').replaceChildren()
  $('close').onclick=close
  for(const [label,action,style] of buttons){
    const button=document.createElement('button')
    button.className=style||'primary'
    button.innerHTML=label
    button.onclick=()=>{if(!['calibrate','error'].includes(next))sound.play('ui');action()}
    $('actions').append(button)
  }
  $('actions').firstElementChild?.focus({preventScroll:true})
}
function home(){
  book.finish()
  results=[]
  stop?.()
  stop=null
  game=null
  center=null
  screen('home')
}
function help(){
  const row=(name,text)=>'<div class="row">'+icon(name)+'<p>'+text+'</p></div>'
  panel('help','Cómo jugar',
    '<p>Avanzás automáticamente. Centrá la mira sobre cada <strong>perla</strong> hasta alcanzarla. Juntá 9 antes de que se agote el aire.</p>'+
    row('camera','Mové la cabeza hacia los lados, arriba o abajo. Acercate a la webcam para acelerar. Mostrá las palmas para mover cada guante y juntá pulgar e índice para agarrar.')+
    row('keys','Mové el mouse, arrastrá el dedo o usá las flechas. Acelerá con el clic, Espacio o dos dedos en pantalla.')+
    row('pad','Con mando, apuntá con la palanca izquierda. A acelera y Start pausa.')+
    '<p>Esquivá las medusas rosas (−8 s). Acercate al <strong>tanque turquesa</strong> para recargar hasta un 10 % de la reserva mientras nadás.</p>'+
    row('padlock','Al juntar 9 perlas, el reloj se detiene. Hacé palanca tres veces hacia abajo y levantá la tapa. Con webcam, cerrá la pinza y bajá la mano. Abrila y repetí. Para la tapa, cerrá la pinza y subí. Podés usar la cabeza, arrastrar con el dedo o el mouse, o pulsar Espacio o A para cada movimiento.')+
    '<small>Sumás 100 puntos por perla, 35 extra al centro y 15 más por cada acierto seguido. En Ajustes podés elegir rutas y turnos.</small>',
    [[icon('camera')+'Jugar con webcam',()=>calibrate(false)],[icon('pad')+'Jugar sin cámara',()=>start('manual'),'outline']])
}
function prepare(whenReady){
  if(world)return true
  const id=++requestId
  panel('loading','Preparando el arrecife','<p>Jardín de coral · Arcos azules · Fosa luminosa</p>',[])
  loading.then(ok=>{
    if(state!=='loading'||id!==requestId)return
    if(ok)whenReady()
    else panel('error','No se pudo abrir el arrecife','Activá la aceleración gráfica y volvé a abrir el juego en un navegador con WebGL 2.',[['Volver',home]])
  })
  return false
}
function start(input){
  enableAudio()
  if(!prepare(()=>start(input)))return
  game=newDive(prefs.route)
  delete document.body.dataset.chest
  for(const id of ['lockMeter','lever','result'])display(id,false)
  lastFaceTime=0
  mode=input
  if(mode==='manual'){stop?.();stop=null}
  Object.assign(control,{x:0,y:0,fast:false})
  $('feedback').textContent=''
  $('feedback').className=''
  $('mask').className=''
  noticeUntil=0
  world.draw(game,false)
  sound.play('start')
  resume()
}
function resume(){
  if(!game)return home()
  screen('play')
  last=performance.now()
  cancelAnimationFrame(raf)
  raf=requestAnimationFrame(frame)
}
function applyPrefs(){
  document.body.classList.toggle('inmersivo',!!prefs.immersive)
  const summary=$('summary')
  const group=prefs.players>1?prefs.players+' por turnos · ':''
  summary.textContent=group+modes[prefs.route]
  display('summary',!!group||prefs.route!=='classic')
  if(world&&quality!==prefs.quality){
    quality=prefs.quality
    world.resize()
  }
  if(world&&game)world.draw(game,control.fast)
}
function settings(){
  const inDive=state==='pause'
  stopPreview=settingsView({prefs,sound,panel,apply:applyPrefs,close:inDive?pause:home,inDive,
    isMuted:()=>muted,enable:()=>{if(muted)$('audio').click();else enableAudio()}})
}
function mediaButtons(){
  const media=document.createElement('div')
  media.className='media'
  $('info').append(media)
  function button(id,label,fn){
    const b=document.createElement('button')
    b.className='outline';b.id=id;b.innerHTML=label
    b.onclick=fn
    media.append(b)
    return b
  }
  button('photo',icon('still')+'Guardar foto',()=>{world.draw(game,control.fast);book.photo()})
  if(book.enabled&&state==='pause'){
    const action=book.active()?'Guardar video':'Grabar video'
    const b=button('movie',icon('camera')+action,()=>{
      if(book.active()){
        book.finish()
        b.disabled=true;b.textContent='Video guardado'
      }else if(book.start())resume()
      else{b.textContent='Video no disponible';b.disabled=true}
    })
    b.title='Se guarda la partida con su sonido. Tu cámara queda fuera de la grabación.'
  }
}
function pause(){
  if(!game||!['play','pause','settings'].includes(state))return
  const actions=[[icon('play')+'Continuar',resume]]
  if(mode==='webcam')actions.push(['Recalibrar webcam',()=>calibrate(true),'outline'],['Seguir sin cámara',fallback,'text'])
  else actions.push([icon('camera')+'Activar webcam',()=>calibrate(true),'outline'])
  actions.push([icon('sliders')+'Ajustes',settings,'text'],
    [muted?'Activar sonido':'Silenciar',()=>{$('audio').click();pauseLabel()},'text'],['Salir al menú',home,'text'])
  function pauseLabel(){$('actions').children[actions.length-2].textContent=muted?'Activar sonido':'Silenciar'}
  panel('pause','En pausa','<p>'+zones[game.zone]+' · '+game.pearls+' de '+goal+' perlas</p>'+
    '<p><strong>'+game.points+' pts</strong> · Racha de '+game.chain+'</p>',actions,resume)
  mediaButtons()
}
function nextPlayer(){
  game=null
  const n=results.length
  panel('turn','Turno '+(n+1)+' de '+prefs.players,'<p><strong id="playerName"></strong></p><p>'+modes[prefs.route]+
    ' · Elegí cómo bucear. La webcam se calibra para cada persona.</p>',
    [[icon('camera')+'Jugar con webcam',()=>calibrate(false)],[icon('pad')+'Jugar sin cámara',()=>start('manual'),'outline']])
  $('playerName').textContent=prefs.names[n]
}
function again(){
  results=[]
  if(prefs.players>1)return nextPlayer()
  if(mode==='webcam')calibrate(false)
  else start('manual')
}
function finish(){
  stop?.();stop=null
  const won=game.result==='won',team=prefs.players>1
  if(!won)sound.play(game.result,game)
  book.finish()
  const entry=resultFor(game,prefs.names[results.length])
  results.push(entry)
  const more=results.length<prefs.players
  const recordKey='nacar.record'+(game.route==='classic'?'':'.'+game.route)
  let best=0,points=0
  try{
    best=Number(localStorage.getItem(recordKey))||0
    points=Number(localStorage.getItem(recordKey+'.score'))||0
  }catch{}
  const record=won&&(!best||game.time<best)
  if(record)best=game.time
  if(won)points=Math.max(points,game.points)
  if(won)try{
    localStorage.setItem(recordKey,best)
    localStorage.setItem(recordKey+'.score',points)
  }catch{}
  const stats=game.pearls+' de '+goal+' perlas · '+game.time.toFixed(1)+' s'
  const solo=won?'¡Tesoro completo!':'Te quedaste sin aire'
  const title=team&&!more?'Clasificación':solo
  panel('end',title,
    (team?'<p id="playerResult"></p>':'')+
    '<p><strong>'+stats+'</strong> · '+game.points+' pts</p>'+
    '<p>Mejor racha '+game.longest+' · Aciertos al centro '+game.perfect+'</p>'+
    (team?'<div class="results"></div>':
     best?'<p>'+(record?'Nuevo récord':'Mejor tiempo')+' · '+best.toFixed(1)+' s</p><small>Mejor puntaje · '+points+' pts</small>':'')+
    (won?'':'<small>Buscá los tanques turquesa para recargar aire.</small>'),
    [[more?'Siguiente buzo':team?'Otra ronda':'Volver a bucear',more?nextPlayer:again],['Volver al menú',home,'outline']])
  if(team){
    $('playerResult').textContent=entry.name+' · '+(won?'Tesoro completo':'Sin aire')
    const sorted=[...results].sort(ranking)
    let rank=1
    sorted.forEach((r,i)=>{
      if(i&&ranking(r,sorted[i-1])!==0)rank=i+1
      const row=document.createElement('div')
      const left=document.createElement('span'),right=document.createElement('strong')
      left.textContent=rank+'. '+r.name
      right.textContent=r.pearls+'/9 · '+r.points+' pts · '+r.time.toFixed(1)+' s'
      row.append(left,right);document.querySelector('.results').append(row)
    })
  }
  mediaButtons()
}
function fallback(){
  stop?.();stop=null
  mode='manual'
  if(!game)return start(mode)
  control.fast=false
  resume()
}
function cameraError(message){
  stop=null
  panel('error','Webcam no disponible',message,[['Reintentar',()=>calibrate(returnToGame)],
    [game?'Seguir sin cámara':'Jugar sin cámara',fallback,'outline']])
}
function calibrate(keepGame){
  returnToGame=keepGame
  if(!keepGame)game=null
  enableAudio()
  stop?.();stop=null
  if(!prepare(()=>calibrate(keepGame)))return
  center=previous=reading=null
  manosLibres.reset();tracking.sinManos=false;tracking.visible=0
  stable=0
  panel('calibrate','Calibrá la webcam',
    '<p id="status">Permití el acceso a la cámara.</p><small id="palms">Mostrá las palmas a ambos lados de la cara o usá solo la cabeza.</small><small>La imagen se procesa en tu dispositivo. No se graba ni se envía.</small>',
    [[keepGame?'Seguir sin cámara':'Jugar sin cámara',fallback,'outline']])
  $('preview').classList.remove('found')
  document.querySelector('#preview i').style.transform='scaleX(0)'
  let frameAt=0
  stop=track(video,(point,age)=>{
    const now=performance.now()
    tracking.frames++
    tracking.gap=frameAt?now-frameAt:0;tracking.age=age
    frameAt=now
    if(state==='calibrate'){
      const ok=point&&point.size>.093&&Math.abs(point.x-.5)<.21&&Math.abs(point.y-.5)<.24
      $('preview').classList.toggle('found',!!ok)
      if(!ok){
        stable=0
        $('status').textContent=point&&point.size<=.093?'Acercá un poco la cara.':'Centrá el rostro y mirá al frente.'
      }else{
        if(!stable||tracking.gap>400||Math.hypot(previous.x-point.x,previous.y-point.y)>Math.max(.016,.1*point.size)||
          Math.abs(previous.size-point.size)>.11*point.size){
          stable=now;previous={...point}
        }
        for(const key of ['x','y','size'])previous[key]+=(point[key]-previous[key])*.16
        $('status').textContent='Quedate quieto un instante…'
      }
      const pct=stable?clamp((now-stable)/1450,0,1):0
      document.querySelector('#preview i').style.transform='scaleX('+pct+')'
      if(pct>=1){
        returnToGame=true
        center=previous
        filterFace=faceControl(center)
        reading=filterFace(point,now,prefs.sensitivity)
        lastFaceTime=activeTime()
        mode='webcam'
        if(keepGame)resume()
        else start(mode)
      }
    }else if(center&&point&&age<420){
      const check=filterFace(point,now,prefs.sensitivity)
      if(check){reading=check;lastFaceTime=activeTime()}
    }
  },cameraError,(list,age,failed)=>{
    tracking.sinManos=failed
    const now=performance.now()
    if(!failed&&age<310){
      manosLibres.receive(list,now,state==='calibrate');tracking.manual++
    }
    tracking.visible=manosLibres.sample(now).filter(h=>h.fresh).length
    if(state==='calibrate'&&$('palms'))$('palms').textContent=failed?'Seguimiento por cabeza disponible.':
      tracking.visible===2?'Dos manos visibles · Mantené las palmas abiertas':tracking.visible?'Una mano visible · Podés mostrar las dos':'Mostrá las palmas o jugá solo con la cabeza.'
  })
}
function lost(){
  panel('lostFace','Perdimos tu rostro','La partida está en pausa. Volvé a centrarte frente a la webcam.',
    [['Recalibrar y seguir',()=>calibrate(true)],['Seguir sin cámara',fallback,'outline']])
}

function announce(label,color='#fff'){
  const el=$('feedback')
  el.className=''
  el.textContent=label
  el.style.color=color
  void el.offsetWidth
  el.className='popup'
}
function event(kind,object){
  sound.play(kind,game,object)
  if(kind==='pearl'){
    const label=game.pearls===goal?'¡9 de 9 perlas!':object.perfect?'¡Al centro!':'Perla'
    if(!prefs.immersive)announce(label+'  +'+object.value+(game.chain>=2?'  ·  Racha '+game.chain:''),'#ffe177')
  }
  if(kind==='pearl'||kind==='air'){
    const hands=game.palms
    if(game.pickup&&hands?.some(h=>h.fresh)){
      let best=Infinity
      for(const h of hands)if(h.fresh){
        const e=Math.hypot((h.x-.5)*2-game.pickup.x,1-2*h.y-game.pickup.y)-h.pinch*.52
        if(e<best){best=e;game.pickup.side=h.side}
      }
    }
  }
  if(kind==='zone')announce(zones[game.zone])
  if(kind==='miss')announce('Se escapó una perla')
  if(kind==='air')announce('Tanque conectado','#8affed')
  if(kind==='sting'){
    $('mask').className=''
    void $('mask').offsetWidth
    $('mask').className='hurt'
    announce('Medusa  −8 s','#ffbec5')
  }
}
function hud(view){
  const pct=game.air/maxAir
  $('oxygen').textContent=Math.ceil(pct*100)+'%'
  bar.style.transform='scaleX('+pct+')'
  $('air').classList.toggle('low',pct<.24)
  $('air').querySelector('b').textContent=game.tank?'CARGA':'AIRE'
  $('score').querySelector('b').textContent=game.pearls
  $('depth').textContent=game.depth.toFixed(1)+' m'
  const shift=-(game.depth%4)*.5+'em'
  $('ticks').style.backgroundPosition='right '+shift+', 0 '+shift
  $('aim').classList.toggle('lock',!!view.aligned)
  const edge=Math.max(Math.abs(view.x),Math.abs(view.y))
  display('signal',edge>.89)
  if(edge>.89){
    $('signal').style.left=(50+view.x/edge*42)+'%'
    $('signal').style.top=(50-view.y/edge*39)+'%'
  }
  display('pace',control.fast)
  let hint=''
  if(prefs.players>1&&game.time<2.1)hint=prefs.names[results.length]+' · Turno '+(results.length+1)+' de '+prefs.players
  else if(game.time<5.7)hint=mode==='webcam'?'Mové la cabeza para apuntar a la perla':
    pad.active?'Apuntá con la palanca · A da impulso':
    matchMedia('(pointer:coarse)').matches?'Arrastrá el dedo para centrar la perla':'Centrá la perla con el mouse o las flechas'
  else if(game.pearls<3&&game.time>6.2&&game.time<9.1)hint='Esquivá las medusas rosas'
  else if(game.tank)hint='Recargando aire…'
  else if(game.distance>39&&game.distance<51.4)hint='Acercate al tanque turquesa para recargar'
  else if(game.air<14)hint='Queda poco aire'
  else if(game.time>15&&game.time<18&&mode==='manual'&&matchMedia('(pointer:coarse)').matches)hint='Mantené dos dedos para acelerar'
  const count=game.palms?.filter(h=>h.fresh).length
  if(count&&game.time<6)hint=(count===2?'Dos manos':'Una mano')+' · Nadá con la cabeza y mové los guantes'
  if($('hint').textContent!==hint)$('hint').textContent=hint
}
function chestHud(c){
  const pry=c.phase==='pry',lift=c.phase==='lift'
  if(document.body.dataset.chest!==c.phase){
    document.body.dataset.chest=c.phase
    display('lockMeter',pry)
    display('lever',pry||lift)
    $('task').textContent=pry?'Hacé palanca':'Levantá la tapa'
    if(c.phase==='free')announce('¡Cedió el candado!','#ffe48a')
    if(c.phase==='treasure'){stop?.();stop=null}
  }
  display('result',c.phase==='treasure'&&c.age>.8)
  if(!pry&&!lift)return
  if(pry){
    const count=c.strokes+' / '+pulls
    if($('strokeCount').textContent!==count)$('strokeCount').textContent=count
    const bars=$('notches').children
    for(let i=0;i<bars.length;i++){
      const level=i<c.strokes?1:i===c.strokes?c.force:0
      bars[i].style.setProperty('--load',level.toFixed(3))
    }
  }
  const direction=pry?'abajo':'arriba'
  const hint=mode==='webcam'&&game.palms?.some(h=>h.fresh)?(c.presa?.waiting?'Abrí los dedos y volvé al centro':c.presa?.active>=0?(pry?'Bajá la mano':'Subí la mano'):'Juntá pulgar e índice y mové la mano hacia '+direction):
    mode==='webcam'?(pry?'Bajá la cabeza y volvé al centro':'Levantá la cabeza'):
    pad.active?'Mové la palanca hacia '+direction+' o pulsá A':
    matchMedia('(pointer:coarse)').matches?'Deslizá hacia '+direction+' o tocá acá':
    'Arrastrá hacia '+direction+' o pulsá Espacio'
  if($('gesture').textContent!==hint)$('gesture').textContent=hint
}
function inputs(dt){
  const key=(a,b)=>Number(keys.has(a)||keys.has(b))
  const x=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')
  const y=key('ArrowUp','KeyW')-key('ArrowDown','KeyS')
  if(x)control.x=clamp(control.x+x*dt*1.46,-1,1)
  if(y)control.y=clamp(control.y+y*dt*1.98,-1,1)
}
let raf=0
function frame(now){
  if(state!=='play')return
  // Shader compilation and pauses can block camera callbacks. Count only active dive time.
  if(mode==='webcam'&&stop&&activeTime()-lastFaceTime>1.45){lost();return}
  const delta=clamp((now-last)/1000,0,.12)
  last=now
  game.palms=mode==='webcam'&&!tracking.sinManos?manosLibres.sample(now):null
  game.immersive=prefs.immersive
  if(!game.chest){
    if(mode==='webcam'&&reading)Object.assign(control,reading)
    else if(pad.active){control.x=pad.x;control.y=pad.y}
    control.fast=!!(pressed||touches.size>1||pad.fast||keys.has('Space')||(mode==='webcam'&&reading?.fast&&game.time-lastFaceTime<.22))
    advance(game,delta,control,event,inputs)
    if(game.result==='won'){
      $('score').querySelector('b').textContent=game.pearls
      game.chest=findChest()
      control.fast=false
    }else if(game.air<14&&game.time>noticeUntil){sound.play('low');noticeUntil=game.time+2.45}
  }else{
    const c=game.chest,face=mode==='webcam'&&activeTime()-lastFaceTime<.25?reading?.y:null
    const hands=game.palms||[]
    const grip=c.presa=palanca.sample(hands,c)
    if(grip.active>=0)c.lado=hands[grip.active].side
    const input=lever.sample(c,grip.active>=0?null:face,pad)
    input.force=Math.max(input.force,grip.force)
    input.tap=Math.max(input.tap,grip.tap)
    const phase=c.phase
    workLock(c,delta,input.force,input.tap,event)
    if(phase!==c.phase){
      lever.reset()
      if(activeLock(c))lever.sample(c,face,pad)
    }
  }
  const view=world.draw(game,control.fast)
  if(game.chest)chestHud(game.chest)
  else hud(view)
  sound.ambient(activeTime(),game,control.fast)
  if(game.result==='lost'||game.chest?.phase==='done'){finish();return}
  raf=requestAnimationFrame(frame)
}

function pointer(event){
  if(state!=='play'||!event.isPrimary)return
  if(game.chest){lever.move(event,game.chest);return}
  if(mode!=='manual')return
  pad.active=false
  control.x=clamp((event.clientX/innerWidth-.5)*2.5,-1,1)
  control.y=clamp((.5-event.clientY/innerHeight)*2.5,-1,1)
}
canvas.onpointermove=pointer
$('lever').onpointermove=pointer
$('lever').onpointerdown=canvas.onpointerdown=e=>{
  if(state!=='play')return
  e.currentTarget.setPointerCapture(e.pointerId)
  if(game.chest){lever.down(e,game.chest);return}
  if(e.pointerType==='touch')touches.add(e.pointerId)
  else pressed=e.button===0
  pointer(e)
}
for(const target of [canvas,$('lever')]){
  target.onpointerup=target.onlostpointercapture=target.onpointercancel=e=>{
    if(game?.chest)lever.up(e,game.chest)
    touches.delete(e.pointerId)
    if(e.pointerType!=='touch')pressed=false
  }
}
$('lever').onclick=e=>{
  if(!e.detail&&activeLock(game?.chest))lever.key('Space',game.chest)
}
$('result').onclick=()=>lever.key('Space',game.chest)
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='KeyP'&&!e.repeat&&state==='pause'){resume();return}
  if(e.code==='Escape'&&!e.repeat){
    if(state==='play')pause()
    else if(state!=='home')$('close').click()
    return
  }
  if(state!=='play')return
  if(e.code==='KeyP'&&!e.repeat){pause();return}
  if(e.code==='KeyF'&&!e.repeat){world.draw(game,control.fast);book.photo();return}
  if(e.code==='KeyR'&&!e.repeat&&book.enabled){if(book.active())book.finish();else book.start();return}
  if(e.code==='KeyC'&&mode==='webcam'&&!e.repeat){calibrate(true);return}
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()
  if(game.chest){
    if(e.code==='Enter')e.preventDefault()
    if(!e.repeat)lever.key(e.code,game.chest)
    return
  }
  if(e.code!=='Space')pad.active=false
  keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  if(state==='settings'||state==='loading')$('close').click()
  if(state==='play')pause()
  if(stop){
    stop()
    stop=null
    if(state==='calibrate')home()
    else if(game)lost()
  }
})
window.addEventListener('pagehide',()=>{stopPreview?.();stop?.();stop=null;book.finish(false);sound.ambient(null)})
window.addEventListener('resize',()=>{
  if(world&&game&&state!=='play')world.draw(game,false)
})
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  stop?.();stop=null
  panel('error','Se perdió la imagen','Se interrumpió la aceleración gráfica.',[['Volver a cargar',()=>location.reload()]])
})
$('pause').onclick=pause
$('manual').onclick=()=>start('manual')
$('webcam').onclick=()=>calibrate(false)
$('help').onclick=help
$('setup').onclick=settings
$('summary').onclick=()=>{settings();document.querySelector('[data-tab=party]').click()}
applyPrefs()

if(new URLSearchParams(location.search).has('qa')){
  window.diveState=()=>({state,mode,control:{...control},game,audioReady:sound.ready(),tracking:{...tracking},quality:prefs.quality,turn:results.length+1,recording:book.active()})
}
