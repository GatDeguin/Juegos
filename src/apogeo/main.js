import {createScene} from './scene.js'
import {EVA,sites,steps,clamp,mix,airPercent,airScale} from './game.js'
import {flightMenu} from './hand-menu.js'
import {Segment,chapters,lines,crew,evaCalls,atSite,afterEVA,checkpoints} from './voyage.js'
import {LifeSupport} from './audio.js'
import {Webcam} from './webcam.js'

import {plan,configure,description,result,safe,mixer,listen} from './plan.js'
import {capture} from './capture.js'
import {load} from './load.js'
const $=id=>document.getElementById(id)
const dom=id=>document.querySelector(id)
const setText=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t}
const hide=(id,flag=true)=>{$(id).hidden=flag}
const on=(id,fn)=>{$(id).onclick=fn}
const sound=new LifeSupport(),video=dom('#modal video')
const webcam=new Webcam(video,cameraFailed)
const navigateByHand=flightMenu($('handNav'))
const cursor={x:0,y:0,down:false,hand:false}
const keys=new Set()
const labels=['Energía restablecida','Temperatura estable','Enlace recuperado','Presión nominal']
let mode='home',overlay='',sc,game,sceneRequest,points=[],timer=0,pausedLook=false
let camUse=false,camIntent='play',handLast=null,drag=null,mutedToast=0,previous=performance.now(),warned=false
let returnAction=null,cancelPending=0,preparing=null

let player=0,scores=[],misses=0,first=null
const media=capture(sound,toast,$('clip'))
setText('summary',description())
sound.mix(plan)

const saveSlot=()=>JSON.stringify(['apogeo.voyage',plan.players[0].name,plan.difficulty])
let resume=null,saved=null,quiet=false
function checkSave(){
 saved=null
 try{
  const q=JSON.parse(localStorage.getItem(saveSlot()))
  const length=q&&checkpoints.includes(q.key)?4:afterEVA.indexOf(q?.key)+1
  if(plan.mode==='campaign'&&length&&[q.points,q.scores].every(p=>p?.length===length&&Array.isArray(p)&&p.every(Number.isFinite))&&Number.isFinite(q.misses))saved=q
 }catch{}
 hide('resume',!saved)
 if(saved)setText('resume','Continuar · '+chapters[saved.key].title+'  →')
}
checkSave()
on('resume',()=>{
 resume=saved
 dialog('continue','HISTORIA   /   '+saved.points.length+' DE 4 REPARACIONES',chapters[saved.key].title,
  '<p>Elegí un control para continuar desde el último punto guardado.</p>',
  [['Jugar con webcam',()=>startCamera()],['Sin cámara',()=>prepare('play',false)],['Volver',home]],home)
})
function setQuiet(value){
 quiet=value
 for(const k of ['play','tools','capture'])hide(k,value)
}
function stageHUD(key){
 repeatTime=0
 const scripted=!!key
 sound.transmit(null)
 setQuiet(false)
 for(const id of ['air','dots'])hide(id,scripted)
 for(const id of ['target','aim','radio'])hide(id)
 $('target').classList.remove('above')
 hide('domeLight',key!=='cupola')
 hide('stay',key!=='cupola')
 if(key==='cupola')setText('stay','Quedarme')
 hide('look',scripted&&!['retrieve','canopy','splash'].includes(key))
 const view=key==='canopy'||key==='splash'?'Alternar cabina y exterior (V)':'Mirar alrededor (V)'
 $('look').title=view;$('look').setAttribute('aria-label',view)
 hide('clearView',!['wait','retrieve','cupola'].includes(key))
 hide('hint',scripted)
 hide('visor',scripted&&(game.area==='rescue'||key==='cupola'))
 $('play').classList.remove('welding')
 $('stage').classList.remove('alarm')
 $('play').classList.remove('impact','retro')
 if(key)$('play').dataset.segment=key
 else delete $('play').dataset.segment
 for(const id of ['task','action','track'])setText(id,'')
}
function beginSegment(key){
 game=new Segment(key,game)
 stageHUD(key)
 pausedLook=key==='wait'||key==='cupola'
 resetInput();sc.look.yaw=sc.look.pitch=0;cursor.x=cursor.y=0
 $('look').classList.toggle('active',!!game.inside)
 sc.canvas.style.cursor=pausedLook?'grab':'none'
 setText('stage',game.label);setText('goal',game.title)
 if(afterEVA.includes(key)||checkpoints.includes(key)){
  try{localStorage.setItem(saveSlot(),JSON.stringify({key,points,scores,misses}))}catch{}
 }
 if(!plan.stable&&['undock','escape','canopy','cupola','board'].includes(key))
  $('world').animate([{opacity:.05},{opacity:1}],{duration:770,easing:'ease-out'})
 dismiss()
}
let lastControl=null,repeatTime=0
function repeatControl(){
 if(mode!=='play'||overlay||lastControl===null||quiet)return
 if(!$('radio').hidden||game?.flight?.heat>.24)return
 repeatTime=4.12
}
function transmission(q,dt){
 if(!q.segment){
  q.age=(q.age||0)+dt
  if(plan.mode==='campaign'){
   q.radio??=evaCalls[q.index].slice()
   // Do not claim visual contact until the astronaut is at the worksite.
   if(q.phase==='work'&&!q.called&&atSite[q.index]!=null){
    q.called=true;q.radio.push([q.age,atSite[q.index]])
   }
  }
 }
 const list=q.radio||[]
 let id=null,offset=0
 for(const [start,line] of list)if(q.age>=start&&q.age<start+4.12){id=line;offset=q.age-start}
 const repeating=repeatTime>0&&id===null&&lastControl!==null&&!(q.flight?.heat>.24)
 if(repeating){
  id=lastControl;offset=4.12-repeatTime
  repeatTime=Math.max(0,repeatTime-dt)
 }else{
  repeatTime=0
  if(id!==null&&id<16)lastControl=id
 }
 if(id===1&&!q.alarm&&!repeating){
  q.alarm=true;sound.cue('impact')
  $('play').classList.add('impact')
  setText('stage','IMPACTO   /   ALERTA');setText('goal','Cuatro sistemas caídos')
  $('stage').classList.add('alarm')
 }
 const speaker=id>=16?crew[id-16]:'CONTROL'
 sound.transmit(id,offset)
 if(id!==null&&dom('#radio b').textContent!==speaker)dom('#radio b').textContent=speaker
 hide('radio',id===null)
 if(id!==null&&dom('#radio span').textContent!==lines[id])dom('#radio span').textContent=lines[id]
}
function storyFrame(dt,lost){
 const q=game,key=q.segment,waiting=key==='wait'
 const spot=sc.update(dt,q,cursor,false)
 const blocked=camUse&&webcam.closed&&webcam.block
 const trim=!lost&&cursor.down?cursor.x:Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
 const end=q.tick(dt,!lost&&!blocked&&!pausedLook&&cursor.down,spot?.near,trim)
 transmission(q,dt)
 if(key==='pressure')setText('goal',q.title+' · '+Math.round(101*clamp((q.progress-.23)/.49))+' kPa')
 if(key==='entry'){
  const {heat,altitude}=q.flight
  setText('stage',heat>.24?'04   /   SIN SEÑAL':'04   /   ENLACE ACTIVO')
  setText('goal',(altitude>120000?'Descenso orbital · Tiempo acelerado':q.title)+' · '+(altitude/1000).toFixed(1)+' km')
  setText('track',innerWidth<innerHeight?Math.round(q.flight.speed)+' m/s   ·   '+q.flight.load.toFixed(1)+' g':'')
 }
 if(key==='canopy'){
  setText('goal',(q.age<2.85?'Más tarde · Descenso final · ':'Descenso · ')+Math.ceil(q.descent.height)+' m')
  setText('stage',(q.inside?'CABINA':'EXTERIOR')+'   /   '+q.descent.speed.toFixed(1)+' m/s')
  if(q.age<3){
   setText('task','V o el ojo para cambiar de cámara')
   setText('action',camUse?'Pinza lateral para compensar el balanceo':'Arrastrá a los lados para compensar el balanceo')
  }
 }
 if(key==='cupola'){
  setText('stage',q.stay?'03   /   ESTACIÓN':'03   /   A LA CÁPSULA EN '+Math.ceil(q.seconds-q.age)+' s')
  setText('task',camUse?'Mové la mano en pinza para mirar':'Arrastrá para mirar la Tierra')
  setText('action',camUse?'Mano abierta sobre un botón para elegir':'V para quedarte · N para cambiar la luz · H para ocultar el visor')
 }
 hide('target',!q.manual||pausedLook)
 hide('aim',!q.manual||lost||pausedLook)
 hide('hint',!q.manual&&!(key==='cupola'&&q.age<3&&!q.stay)&&!(waiting&&q.age<2)&&!(key==='canopy'&&q.age<3))
 if(waiting){
  setText('task',camUse?'Mirá alrededor con la pinza':'Arrastrá para mirar el mar')
  setText('action','H para ocultar el visor')
 }
 if(q.manual){
  position($('target'),spot.x,spot.y)
  dom('#target span').textContent=''
  const attached=key==='retrieve'&&q.grab
  $('target').classList.toggle('in',spot.near||attached)
  if(attached)position($('aim'),spot.x,spot.y)
  else position($('aim'),(cursor.x+1)*.5*innerWidth,(1-cursor.y)*.5*innerHeight)
  $('aim').classList.toggle('held',cursor.down)
  dom('#aim circle').style.strokeDashoffset=100-100*q.progress
  setText('task',pausedLook?'Vista libre':lost?'Mostrá una mano a la cámara':blocked?'Abrí la mano':q.task)
  setText('action',pausedLook?'V o el ojo para volver a la maniobra':lost?'Pausa para cambiar de control':blocked?'Separá índice y pulgar':
   q.grab?'Mantené · '+Math.round(q.progress*100)+' %':'Apuntá al aro y mantené '+(camUse?'la pinza':navigator.maxTouchPoints?'el dedo':'el clic o Espacio'))
 }
 sc.render()
 sound.update(true,q,0,q.area==='rescue'&&key!=='canopy')
 if(!end)return
 if(q.next===null)finish()
 else if(typeof q.next==='number')newMission(q.next)
 else beginSegment(q.next)
}

function resetInput(){
 cursor.down=false
 keys.clear();drag=null;handLast=null
 if(webcam.closed)webcam.block=true
}
function toast(text,ms=1900){
 setText('toast',text);hide('toast',false);clearTimeout(mutedToast)
 mutedToast=setTimeout(()=>hide('toast'),ms)
}
function dialog(kind,label,heading,html,buttons,back){
 media.stop();$('content').oninput=null
 resetInput();overlay=kind;returnAction=back
 hide('toast');hide('modal',false);video.hidden=kind!=='setup'
 setText('tag',label);setText('title',heading)
 $('content').innerHTML=html
 dom('#modal section').scrollTop=0
 $('options').replaceChildren()
 for(const [i,[text,fn]] of buttons.entries()){
  const button=document.createElement('button')
  button.className=['primary','secondary','plain'][i]||'plain'
  if((kind==='pause'||kind==='fail')&&i===0||kind==='pause'&&text==='Repetir Control')button.dataset.resume=''
  button.textContent=text;button.onclick=fn
  $('options').append(button)
 }
 if(kind!=='setup')$('options').firstChild?.focus({preventScroll:true})
 sound.update(false,game)
}
function dismiss(){
 overlay='';hide('modal');video.hidden=true;returnAction=null;resetInput()
 previous=performance.now()
}
function guide(){
 dialog('guide','EVA   /   MANUAL DE VUELO','Cómo jugar',
 '<p>En <b>Historia completa</b> seguí a Control desde el eclipse hasta el rescate. Después de las cuatro reparaciones, cruzá la esclusa y observá la Tierra en la Cúpula. Usá <b>V</b> para quedarte y otra vez para ir a la cápsula. Con <b>N</b> podés ver la Tierra de noche o de día. El avance se guarda en este navegador por tripulante y dificultad.</p>'+
 '<p>En la balsa arrastrá para mirar. Al llegar la lancha, usá <b>V</b> para seguir mirando o apuntá al salvavidas para subir.</p>'+
 '<p>Seguí el aro naranja para llegar a cada puesto. Mantené el gesto hasta acoplarte y soltá. El aro se pone verde al apuntar bien.</p>'+
 '<p><b>Webcam</b> · Mostrá una mano abierta, juntá índice y pulgar para calibrar y separalos. Mové la mano para apuntar y repetí la pinza para trabajar. Con la mano abierta, apuntá por un segundo a la pausa, Continuar, Repetir Control, Reintentar, el sonido, la vista o los botones de la cúpula. Separá la mano del botón antes de volver a elegir. Si perdés la señal, el oxígeno queda en pausa.</p>'+
 '<p><b>Sin cámara</b> · Usá el mouse o el dedo. Mantené el clic o arrastrá la pieza. También podés usar las flechas y Espacio.</p>'+
 '<p>En la aproximación, soltá para seguir por inercia y volvé a impulsar para acelerar. El traje frena al llegar. En el descenso usá <b>V</b> o el ojo para entrar a la cabina. Arrastrá o hacé pinza a los lados para inclinar la cápsula.</p>'+
 '<p><b>L</b> repite el último mensaje de Control cuando el canal está libre. <b>H</b> reduce el visor durante la historia. <b>V</b> permite mirar alrededor. <b>Esc</b> abre la pausa. Cada puesto tiene una reserva nueva. Por cada segundo de juego se consume oxígeno de '+airScale+' segundos de actividad exterior.</p>'+
 '<p><b>T</b> alterna el trazado de rayos. Mirá el reflejo del casco en el tablero, las sombras bajo los cables y la cápsula en el agua. Podés guardar tu preferencia en Plan de vuelo.</p>'+
 '<p>En <b>Paseo orbital</b>, elegí la vista con <b>1–7</b>. Acercate con la rueda o con dos dedos. <b>6</b> encuadra el eclipse, <b>7</b> abre la Cúpula y <b>H</b> oculta el visor.</p>'+
 '<p><b>C</b> guarda una foto. <b>R</b> inicia o guarda un clip de hasta 30 segundos. Se captura la escena 3D con el sonido del juego. La webcam queda fuera.</p>'+
 '<small>Simulación recreativa. <a href="https://science.nasa.gov/resource/international-space-station-3d-model/" target="_blank" rel="noopener">ISS · NASA / VTAD</a>, <a href="https://svs.gsfc.nasa.gov/4720/" target="_blank" rel="noopener">Luna</a> y <a href="https://svs.gsfc.nasa.gov/4851/" target="_blank" rel="noopener">cielo · NASA / SVS</a>, Black Marble · NASA Earth Observatory. Superficie y nubes de <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a> con iluminación adaptada, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</small>',
 [['Entendido',dismiss]],dismiss)
}
function stopCam(){
 camUse=false;cursor.hand=false;webcam.stop();handLast=null;setText('tourCam','Webcam')
}
function home(){
 ++cancelPending
 media.stop();player=0;first=null
 stopCam();dismiss();hide('toast')
 mode='home';game=null;pausedLook=false;resume=null;checkSave()
 document.body.classList.remove('helmet')
 hide('home',false);hide('tools',false)
 for(const k of ['play','world','visor','tour','suspend','capture','ray'])hide(k)
 sound.update(false,null)
}
function failGL(){
 ++cancelPending
 stopCam()
 dialog('error','VÍDEO   /   WEBGL 2','No se pudo iniciar la vista 3D',
 '<p>Volvé a abrir el juego en Chrome o Edge con aceleración gráfica. Si la tarjeta gráfica se quedó sin memoria, cerrá otras pestañas 3D.</p>',
 [['Recargar',()=>location.reload()]])
}
async function prepare(target,useCam,keep=false){
 const ticket=++cancelPending
 sound.start()
 if(!useCam)stopCam()
 const loading=()=>dialog('loading','APOGEO   /   EVA','Preparando la órbita','<p id="phase" role="status">Cargando los instrumentos, la estación y los mapas de la Tierra…</p><div class="orbitalLoad" aria-hidden="true"></div>',[['Cancelar',home]],home)
 try{
  if(!sc||preparing){
   loading()
   if(!sceneRequest&&window.orbitPack.files){
    try{
     await Promise.all(['mapas','estacion'].map(async key=>{
      await load(key)
      if(ticket===cancelPending&&$('phase'))setText('phase',key==='mapas'?'Tierra lista · Cargando la estructura de la ISS…':'ISS lista · Cargando los mapas de la Tierra…')
     }))
    }catch{
     if(ticket!==cancelPending)return
     stopCam()
     dialog('error','APOGEO   /   CARGA','Faltan recursos de la órbita','<p>Comprobá la conexión y volvé a intentar. Sin conexión, usá la edición portátil de Apogeo.</p>',
      [['Reintentar',()=>useCam?startCamera(target):prepare(target,false,keep)],['Portada',home]],home)
     return
    }
    if(ticket!==cancelPending)return
    if($('phase'))setText('phase','Preparando los instrumentos y la vista orbital…')
   }
   sc=await (sceneRequest??=createScene($('world'),failGL))
   if(preparing)await preparing
   if(ticket!==cancelPending)return
  }
  sc.configure({...plan,...plan.players[player]})
  if(target==='tour'&&!keep)sc.orbit.view=2
  const q=target==='play'?(keep?game:plan.mode==='campaign'?new Segment(resume?.key||'eclipse'):new EVA(Number(plan.station),plan.difficulty)):null
  if(sc.needs(q)){
   if(overlay!=='loading')loading()
   setText('phase',sc.rays.active?'Preparando la iluminación y el trazado de rayos…':'Preparando la iluminación de la estación…')
   await warm(q)
   if(ticket!==cancelPending)return
  }
  if(target==='play'&&!keep&&plan.mode==='campaign'&&sound.loading&&sound.enabled&&sound.fx){
   if(overlay!=='loading')loading()
   setText('phase','Sintonizando la radio de la tripulación…')
   await sound.readyForRadio()
   if(ticket!==cancelPending)return
  }
 }catch(err){if(ticket===cancelPending){console.error(err);failGL()};return}
 showRayStatus()
 if(target==='play'&&!keep){
  points=resume?.points.slice()||[];scores=resume?.scores.slice()||[];misses=resume?.misses||0
  if(plan.mode==='campaign')beginSegment(resume?.key||'eclipse')
  else newMission(Number(plan.station))
  resume=null
  lastControl=null
 }
 if(target==='tour')document.body.classList.remove('helmet')
 hide('capture',false)
 mode=target
 camUse=useCam
 cursor.hand=useCam
 hide('home');hide('world',false);hide('tools',false)
 hide('suspend',mode!=='play');hide('play',mode!=='play')
 hide('visor',mode!=='play'||game?.area==='rescue'||game?.segment==='cupola');hide('tour',mode!=='tour')
 if(mode==='tour'){
  setText('tourCam',camUse?'Apagar cámara':'Webcam')
  if(!keep)setView(2)
 }
 sc.canvas.style.cursor=mode==='tour'||pausedLook?'grab':camUse?'default':'none'
 dismiss()
 if(camUse&&(!game?.segment||mode==='tour'))toast(mode==='tour'?'Hacé pinza y mové la mano para girar':'Abrí la mano y apuntá al aro')
 else if(!keep&&mode==='play'&&plan.mode==='duel')toast('Turno '+(player+1)+' · '+plan.players[player].name)
}
function newMission(index){
 if(game?.phase==='done'&&index===game.index+1&&!plan.stable){
  $('visor').animate([{backgroundColor:'#01050b'},{backgroundColor:'transparent'}],{duration:850,easing:'ease-out'})
 }
 game=new EVA(index,plan.difficulty);stageHUD();timer=0;warned=false
 sc.canvas.style.cursor=camUse?'default':'none'
 points.length=scores.length=plan.mode==='campaign'?index:0
 pausedLook=false;resetInput()
 $('look').classList.remove('active')
 sc.look.yaw=sc.look.pitch=0
 cursor.x=cursor.y=0
 setText('goal',game.site.name)
 const percent=airPercent(game.air)+'%'
 setText('percent',percent)
 setText('airScale','Consumo ×'+airScale)
 $('air').classList.remove('low');dom('#air i').style.width=percent
 const who=plan.mode==='campaign'?'EVA 0'+(index+1)+' / 04':plan.mode==='duel'?plan.players[player].name:'PRÁCTICA'
 setText('stage',who+'  ·  '+game.site.view)
 $('dots').innerHTML='<i></i>'.repeat(steps[index])
 dismiss()
}
function startCamera(intent='play'){
 sound.start()
 camIntent=intent
 const keep=mode!=='home'
 const manual=()=>prepare(intent,false,keep)
 const back=()=>{stopCam();if(!keep)home();else dismiss()}
 dialog('setup','WEBCAM   /   CALIBRACIÓN','Prepará la mano '+(plan.players[player].hand==='left'?'izquierda':'derecha'),
 '<p id="sensor" aria-live="polite">Permití la cámara para jugar con una mano.</p><small>El seguimiento funciona en tu navegador. No se graba ni se envía video. No se usa el micrófono.</small>',
 [['Sin cámara',manual],['Cancelar',back]],back)
 webcam.start(t=>{if($('sensor'))setText('sensor',t)},()=>prepare(intent,true,keep))
}
function cameraFailed(error){
 ++cancelPending
 const denied=error.name==='NotAllowedError'
 const why=denied?'El navegador no dio permiso para usar la cámara.':error.name==='NotFoundError'?'No encontramos una webcam.':'No pudimos leer la cámara o iniciar el detector de la mano.'
 const keep=mode!=='home'
 stopCam()
 const back=()=>{if(!keep)home();else dismiss()}
 dialog('cameraError','WEBCAM','Cámara no disponible','<p>'+why+' Revisá el permiso y que otra aplicación no la esté usando. Podés seguir con mouse, teclado o pantalla táctil.</p>',
 [['Sin cámara',()=>prepare(camIntent,false,keep)],['Reintentar',()=>startCamera(camIntent)],['Volver',back]],back)
}
function pause(){
 if(mode!=='play'||overlay)return
 if(quiet)setQuiet(false)
 document.body.classList.remove('helmet')
 const story=game.segment
 const buttons=[['Continuar',dismiss],story?['Reiniciar tramo',()=>beginSegment(story)]:['Reiniciar puesto',()=>newMission(game.index)]]
 if(camUse)buttons.push(['Sin cámara',()=>{stopCam();dismiss()}],['Recalibrar',()=>startCamera()])
 else buttons.push(['Activar webcam',()=>startCamera()])
 if(lastControl!==null&&$('radio').hidden&&!(game.flight?.heat>.24))buttons.push(['Repetir Control',()=>{dismiss();repeatControl()}])
 buttons.push(['Salir',home])
 dialog('pause',story?game.label:'EVA 0'+(game.index+1)+'   /   '+game.site.zone,'En pausa',
 story?'<p>'+game.title+' · '+(game.task||'Continuá el viaje cuando quieras.')+'</p>'+mixer():
 '<p>'+game.site.name+' · '+Math.ceil(100*game.air)+' % de oxígeno</p><p>'+game.advice+'</p><p>Para sujetar, mantené la pinza, el clic o Espacio. Usá C para una foto o R para grabar.</p>'+mixer(),buttons,dismiss)
 listen(sound,true)
}
function nextTurn(i){
 player=i;mode='home'
 if(!i)first=null
 const line=first?'<p>'+safe(first.name)+' · '+first.score+' pts</p>':''
 dialog('turn','DUELO   /   TURNO '+(i+1)+' DE 2','Turno de '+plan.players[i].name,
 line+'<p>'+sites[plan.station].name+' · Elegí tu control. Si usás webcam, calibrá tu propia mano.</p>',
 [['Jugar con webcam',()=>startCamera()],['Sin cámara',()=>prepare('play',false)],['Portada',home]],home)
}
function finish(failed=false){
 const reboot=camUse
 const r=result(player,points,scores,misses,failed)
 stopCam()
 const line=p=>'<p class="result">'+safe(p.name)+' · '+p.score+' pts<br>'+(p.failed?'Reserva agotada':p.time.toFixed(1)+' s · '+p.misses+' intentos interrumpidos · Récord '+p.best+' pts')+'</p>'
 if(plan.mode==='duel'){
  if(!player){first=r;nextTurn(1);return}
  const ranking=[first,r].sort((a,b)=>b.score-a.score)
  const title=r.score===first.score?'Empate':'Ganó '+ranking[0].name
  dialog('won','DUELO   /   '+game.site.zone,title,ranking.map(line).join(''),[['Revancha',()=>nextTurn(0)],['Portada',home]],home)
  return
 }
 const replay=()=>{mode='home';if(reboot)startCamera();else prepare('play',false)}
 const campaign=plan.mode==='campaign'
 if(campaign)try{localStorage.removeItem(saveSlot())}catch{}
 dialog('won',campaign?'APOGEO   /   FIN DE LA MISIÓN':'PRÁCTICA   /   '+game.site.zone,campaign?'Rescate completado':labels[game.index],
 (campaign?'<p>La ISS sigue en órbita con sus cuatro sistemas operativos. Volviste a la Tierra y la tripulación de rescate te recibió a bordo.</p><p>Resultados de la caminata espacial</p>':'')+line(r)+'<p>Mejor tiempo <b>'+r.fast.toFixed(1)+' s</b></p>',
 [['Paseo orbital',()=>prepare('tour',false)],['Repetir',replay],['Portada',home]],home)
}
function handle(event){
 if(event)sound.cue(event,game)
 switch(event){
  case 'arrive':toast('Acople confirmado',1100);break
  case 'complete':points.push(game.elapsed);scores.push(game.score);misses+=game.misses;timer=2.6;toast(labels[game.index]+' · '+game.score+' pts',2400);break
  case 'fail':
   if(plan.mode==='duel'){finish(true);return}
   dialog('fail','RETORNO DE EMERGENCIA','Reserva agotada',
   '<p>Se interrumpió la reparación de '+game.site.zone+'. Las anteriores siguen en línea. Podés volver a intentarlo con oxígeno completo.</p>',
   [['Reintentar',()=>newMission(game.index)],['Portada',home]],home)
   break
 }
}
// Serialise first draws. The last selected camera wins if the player
// changes scenes again while the driver is linking the previous one.
function warm(q,input){
 const pending=new Promise(resolve=>setTimeout(resolve,0)).then(()=>sc.prepare(q,input))
 preparing=pending.finally(()=>{preparing=null})
 return preparing
}
async function warmView(){
 if(preparing||overlay||mode==='home')return
 const q=mode==='tour'?null:game
 if(!sc.needs(q))return
 const ticket=cancelPending
 const name=q?.segment?'el siguiente tramo':q?'el trazado de rayos':sc.orbit.view===6?'la Cúpula':sc.orbit.view===5?'el eclipse':sc.orbit.view===4?'el amerizaje':'la estación'
 setText('viewLabel','Preparando '+name+'…')
 $('world').setAttribute('aria-busy','true')
 $('ray').disabled=$('photo').disabled=true
 webcam.suspended=true
 sound.update(false,game)
 try{await warm(q,cursor)}
 catch(err){if(ticket===cancelPending){console.error(err);failGL()}}
 finally{
  webcam.suspended=false
  $('ray').disabled=$('photo').disabled=false
  $('world').removeAttribute('aria-busy')
  previous=performance.now()
 }
 if(ticket===cancelPending)warmView()
}
function domeLight(){
 if(!sc||overlay||!(mode==='tour'?sc.orbit.view===6:mode==='play'&&game?.segment==='cupola'))return
 const dome=sc.orbit.dome
 dome.night=!dome.night
 for(const key of ['domeLight','tourLight'])setText(key,dome.night?'Ver día':'Ver noche')
}
function setView(i){
 hide('tourLight',i!==6)
 sc.orbit.view=i
 hide('ray',!sc.rays.available)
 if(i===5||i===6)Object.assign(i===5?sc.orbit.portrait:sc.orbit.dome,{yaw:0,pitch:0,radius:91})
 warmView()
 setText('tourName',i===6?'CÚPULA   /   ISS':i===4?'REGRESO A LA TIERRA':i===5?'ECLIPSE SOLAR':'PASEO ORBITAL')
 Array.from($('scenes').children).forEach((el,n)=>{el.classList.toggle('active',n===i);el.setAttribute('aria-pressed',n===i)})
}
function toggleTour(){
 const show=$('tour').hidden
 hide('tour',!show);hide('tools',!show);hide('capture',!show)
 if(!show)toast('Tocá la pantalla o usá H para volver',1600)
}
function toggleLook(){
 if(mode!=='play'||overlay)return
 if(game.segment==='cupola'){
  if(game.stay)beginSegment(game.next)
  else{
   game.stay=true
   setText('stay','Ir a la cápsula  →')
  }
  return
 }
 if(game.segment==='canopy'||game.segment==='splash'){
  game.inside=!game.inside
  $('look').classList.toggle('active',game.inside)
  return
 }
 if(game.segment&&game.segment!=='retrieve')return
 pausedLook=!pausedLook;resetInput()
 if(!pausedLook)sc.look.yaw=sc.look.pitch=0
 $('look').classList.toggle('active',pausedLook)
 sc.canvas.style.cursor=pausedLook?'grab':camUse?'default':'none'
}
function showRayStatus(){
 hide('ray',!sc.rays.available)
 $('ray').classList.toggle('active',sc.rays.active)
 $('ray').setAttribute('aria-pressed',String(sc.rays.active))
}
function toggleRay(){
 if(!sc||preparing||overlay||mode==='home')return
 if(!sc.rays.available){toast('Trazado de rayos no disponible en este equipo');return}
 sc.rays.configure(sc.rays.active?'off':'on',plan.quality)
 showRayStatus()
 warmView()
 toast('Trazado de rayos · '+(sc.rays.active?'Activado':'Desactivado'),1350)
}
function toggleSound(){
 sound.toggle()
 dom('#audio use').setAttribute('href',sound.enabled?'#sound':'#muted')
 $('audio').setAttribute('aria-pressed',sound.enabled)
 if(sound.enabled)sound.cue('click')
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen()
 else await document.documentElement.requestFullscreen()}
 catch{toast('Pantalla completa no disponible')}
}

on('startCam',()=>startCamera())
on('configure',()=>configure(dialog,()=>{dismiss();setText('summary',description());sound.mix(plan);checkSave()}))
on('photo',()=>media.still(sc))
on('clip',()=>media.clip(sc))
on('startManual',()=>prepare('play',false))
on('explore',()=>prepare('tour',false))
on('homeBtn',home);on('hideUI',toggleTour)
on('tourCam',()=>camUse?stopCam():startCamera('tour'))
on('guide',guide);on('audio',toggleSound);on('expand',fullscreen)
on('ray',toggleRay)
on('clearView',()=>setQuiet(true))
on('domeLight',domeLight);on('tourLight',domeLight)
on('look',toggleLook);on('stay',toggleLook);on('suspend',pause)
Array.from($('scenes').children).forEach((b,i)=>b.onclick=()=>setView(i))

function move(x,y){
 cursor.x=clamp(2*x/innerWidth-1,-1,1)
 cursor.y=clamp(1-2*y/innerHeight,-1,1)
}
function rotate(dx,dy,pointer=false){
 if((mode==='tour'&&sc.orbit.view===6)||(mode==='play'&&game?.segment==='cupola')){
  const gaze=mode==='tour'?sc.orbit.dome:sc.look
  gaze.yaw=clamp(gaze.yaw+dx,-.68,.68)
  gaze.pitch=clamp(gaze.pitch+(pointer?-dy:dy),-.58,.58)
  return
 }
 if(mode==='tour'){
   const o=tourControl(),station=o===sc.orbit
   o.yaw+=station?dx:-dx
   o.pitch=clamp(o.pitch+(station&&pointer?-dy:dy),-1.4,1.4)
 }else if(pausedLook){
   sc.look.yaw+=dx;sc.look.pitch=clamp(sc.look.pitch+dy,-1.46,1.46)
 }
}
const world=$('world')
const tourControl=()=>sc.orbit.view===6?sc.orbit.dome:sc.orbit.view===4?sc.orbit.shore:sc.orbit.view===5?sc.orbit.portrait:sc.orbit
let pinchSize=0
function zoomTouch(e){
 if(mode!=='tour'||overlay||e.touches.length!==2){pinchSize=0;return}
 const [a,b]=e.touches
 const size=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 if(pinchSize>0&&size>10)tourControl().radius=clamp(tourControl().radius*pinchSize/size,48,170)
 pinchSize=size;drag=null
}
for(const type of ['touchstart','touchmove','touchend','touchcancel'])world.addEventListener(type,zoomTouch,{passive:true})
world.onpointerdown=e=>{
 if(overlay||mode==='home')return
 if(quiet){setQuiet(false);return}
 world.setPointerCapture(e.pointerId)
 if(mode==='tour'&&$('tour').hidden&&e.isPrimary){toggleTour();return}
 if(pausedLook||mode==='tour'){
  drag={x:e.clientX,y:e.clientY}
  return
 }
 if(!camUse){move(e.clientX,e.clientY);cursor.down=true}
}
world.onpointermove=e=>{
 if(overlay||mode==='home')return
 if(drag){
  rotate((e.clientX-drag.x)*.006,(e.clientY-drag.y)*.005,true)
  drag.x=e.clientX;drag.y=e.clientY
 }else if(!camUse&&!pausedLook&&mode==='play')move(e.clientX,e.clientY)
}
window.addEventListener('pointerup',()=>{drag=null;if(!camUse)cursor.down=false})
window.addEventListener('pointercancel',resetInput)
world.onwheel=e=>{
 if(mode==='tour'&&!overlay)tourControl().radius=clamp(tourControl().radius*Math.exp(e.deltaY*.001),48,170)
}
window.addEventListener('keydown',e=>{
 const k=e.code
 if(e.repeat&&!keys.has(k))return
 if(k==='Escape'){
  if(overlay)returnAction?.()
  else if(mode==='tour')home()
  else if(quiet)setQuiet(false)
  else if(pausedLook&&!['wait','cupola'].includes(game.segment))toggleLook()
  else pause()
  return
 }
 if(overlay)return
 if(k==='KeyL'&&!e.repeat)repeatControl()
 if(k==='KeyM')toggleSound()
 if(k==='KeyF')fullscreen()
 if(mode==='home')return
 if(k==='KeyC'&&!preparing)media.still(sc)
 if(k==='KeyR')media.clip(sc)
 if(k==='KeyN'&&!e.repeat)domeLight()
 if(k==='KeyV')toggleLook()
 if(k==='KeyT')toggleRay()
 if(k==='KeyP')pause()
 if(k==='KeyH'&&mode==='play'){
  if(['wait','retrieve','cupola'].includes(game?.segment))setQuiet(!quiet)
  else document.body.classList.toggle('helmet')
 }
 if(mode==='tour'){
  if(k==='KeyH')toggleTour()
  if(/^Digit[1-7]$/.test(k))setView(Number(k.at(-1))-1)
 }
 if(k.startsWith('Arrow')||k==='Space'){
  e.preventDefault();keys.add(k)
  if(k==='Space'&&!camUse)cursor.down=true
 }
})
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space'&&!camUse)cursor.down=false})
window.addEventListener('blur',resetInput)
document.addEventListener('visibilitychange',()=>{if(document.hidden){media.stop();pause();sound.update(false,null)}})
window.addEventListener('pagehide',()=>{stopCam();sound.update(false,game)})
function readInput(dt){
 cursor.looking=pausedLook
 cursor.roll=camUse?webcam.roll:0
 const axisX=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
 const axisY=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
 if(camUse){
  cursor.down=webcam.visible&&webcam.closed&&!webcam.block
  const a=1-Math.exp(-51*dt)
  cursor.x=mix(cursor.x,webcam.x,a);cursor.y=mix(cursor.y,webcam.y,a)
 }
 if(pausedLook||mode==='tour'){
  if(axisX||axisY)rotate(axisX*dt*1.3,axisY*dt*1.3)
  if(camUse&&cursor.down){
   if(handLast)rotate((cursor.x-handLast.x)*2.6,(cursor.y-handLast.y)*1.35)
   handLast={x:cursor.x,y:cursor.y}
  }else handLast=null
 }else if(!camUse){
  const factor=cursor.down?.59:1.14
  cursor.x=clamp(cursor.x+dt*axisX*factor,-1,1)
  cursor.y=clamp(cursor.y+dt*axisY*factor*innerWidth/innerHeight,-1,1)
 }
}
function position(el,x,y){el.style.left=x+'px';el.style.top=y+'px'}
function hud(spot,lost){
 const q=game,flight=q.phase==='flight',done=q.phase==='done'
 const [hint,verb]=q.instructions
 const command=camUse?'la pinza':navigator.maxTouchPoints?'el dedo':'el clic'
 const aim=$('aim'),target=$('target')
 hide('aim',pausedLook||done||lost);hide('target',pausedLook||done)
 position(target,spot.x,spot.y)
 const aimY=(1-cursor.y)*innerHeight*.5
 target.classList.toggle('above',flight&&spot.y>130&&aimY>spot.y+12)
 target.classList.toggle('in',spot.near||(flight&&q.grab))
 $('play').classList.toggle('welding',!flight&&q.index===3&&!q.step&&q.working)
 dom('#target span').textContent=flight?spot.dist.toFixed(1)+' m'+(q.speed>.001?'  ·  '+q.velocity.toFixed(1)+' m/s':''):''
 position(aim,(cursor.x+1)*.5*innerWidth,(1-cursor.y)*.5*innerHeight)
 aim.classList.toggle('held',cursor.down)
 dom('#aim circle').style.strokeDashoffset=100-100*q.progress
 $('play').classList.toggle('retro',flight&&q.pack.docking)
 const air=airPercent(q.air)
 setText('percent',air+'%');$('air').classList.toggle('low',air<25)
 dom('#air i').style.width=air+'%'
 if(air<25&&!warned){warned=true;sound.cue('low');toast('Reserva de oxígeno baja')}
 for(const [n,item] of Array.from($('dots').children).entries()){
  const state=n<q.step?'ok':n===q.step?'this':''
  if(item.className!==state)item.className=state
 }
 const blocked=camUse&&webcam.closed&&webcam.block
 setText('track',camUse?lost?'Sin señal':blocked?'Abrí la mano':cursor.down?'● Pinza':'● Mano':'')
 setText('task',lost?'Mostrá la mano a la cámara':blocked?'Abrí la mano':pausedLook?'Vista libre':hint)
 setText('action',lost?'Oxígeno en pausa · Esc para cambiar de control':
  blocked?'Separá índice y pulgar para activar el control':pausedLook?(camUse?'Mové la mano en pinza':'Arrastrá la vista')+' · V o el ojo para volver':
  q.release&&q.step===0?'Soltá para empezar':done&&(q.index===3||plan.mode!=='campaign')?'Volviendo a la esclusa':
  !done&&!q.pack.docking&&!q.release&&q.idle>6&&q.idle%12>6?q.advice:verb.replace('%',command))
}
function loop(now){
 requestAnimationFrame(loop)
 const dt=clamp((now-previous)/1000,0,.08);previous=now
 const nav=camUse&&sc&&!preparing&&!document.hidden&&!quiet&&(!overlay||overlay==='pause'||overlay==='fail')
 if(navigateByHand(dt,webcam,nav,!!overlay||pausedLook||mode==='tour'||game?.segment&&!game.manual))return
 if(!sc||preparing||overlay||mode==='home'||document.hidden)return
 if(sc.needs(mode==='tour'?null:game)){warmView();return}
 readInput(dt)
 if(mode==='tour'){
  setText('tourHelp',camUse?webcam.visible?'Pinza y movimiento para girar':'Mostrá una mano a la cámara':navigator.maxTouchPoints?'Arrastrá para girar · Pellizcá para acercar':'Arrastrá para girar · Rueda para acercar')
  sc.update(dt,null,cursor,true);sc.render();sound.update(true,null,0,sc.orbit.view===4);return
 }
 const lost=camUse&&!webcam.visible
 if(game.segment){storyFrame(dt,lost);return}
 transmission(game,dt)
 if(lost&&game.phase!=='done'){
  game.working=false
  if(webcam.block){game.grab=false;game.attempt=false}
 }
 const spot=sc.update(dt,game,cursor,false)
 if(!pausedLook&&(!lost&&!(camUse&&webcam.closed&&webcam.block)||game.phase==='done')){
  if(game.phase==='done'){
   timer-=dt
   if(timer<=0){
    if(plan.mode==='campaign')beginSegment(afterEVA[game.index])
    else finish()
    return
   }
  }else handle(game.tick(dt,cursor.down,spot.near,spot.p))
 }
 if(overlay)return
 hud(spot,lost)
 sc.render()
 // A missing palm pauses the tools and oxygen, but dialogue keeps its clock.
 sound.update(!lost&&!pausedLook,game,cursor.x,false,cursor.y,true)
}
requestAnimationFrame(loop)
