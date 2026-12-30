import {chapters,fresh,checkpoint,getSector,loadouts,armoryRank,validSlot} from './case.js'
import {Mission,clamp} from './mission.js'
import {View} from './view.js'
import {instruments,num} from './hud.js'
import {createInput} from './input.js'
import {createAudio} from './audio.js'
import {opticalMenu,zeroIcon,sight} from './air-interface.js'

const $=id=>document.getElementById(id)
const screen=$('ui'),canvas=$('world'),hud=$('hud'),stage=$('stage'),notice=$('notice')
const input=createInput(canvas),audio=createAudio(),paint=instruments(hud)
const menu=opticalMenu(stage,screen,input,focusSound)
const clips=__VZ_CLIPS__
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('vz02_'+key))??fallback}catch{return fallback}}
const save=(key,v)=>{try{localStorage.setItem('vz02_'+key,JSON.stringify(v))}catch{notice.textContent='El navegador no permite guardar la partida'}}
const prefs={quality:1,bounce:true,ray:true,native:false,level:1,auto:false,assist:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,large:false,volume:.74,...read('prefs',{})}
if(![0,1,2].includes(prefs.quality))prefs.quality=1
if(typeof prefs.ray!=='boolean')prefs.ray=true
prefs.volume=Number.isFinite(prefs.volume)?clamp(prefs.volume):.74
// El silencio persiste al recargar esta pestaña. Otra sesión empieza con audio.
if(!prefs.volume)try{if(!sessionStorage.getItem('vz02_mute'))prefs.volume=.74}catch{prefs.volume=.74}
let file=read('case',null),high=read('high',0),unlocked=read('unlocked',0)
if(!Number.isInteger(file?.index)||file.index<0||file.index>=30||![0,1,2].includes(file.route))file=null
if(file?.chip==='leal')file.chip='vector'
// La edición previa sólo escribía "null" en el expediente tras ganar la
// campaña. Tener disponible la misión 10 por sí solo no prueba el cierre.
function readArmory(){
 const saved=read('armory',null)
 if(saved===null&&unlocked===9){
   try{if(localStorage.getItem('vz02_case')==='null')return 1}catch{}
 }
 return armoryRank(saved)
}
let armory=readArmory()
if(!validSlot(prefs.slot,armory))prefs.slot=armory
if(armory)save('armory',armory)
delete prefs.weapon
const nextReward=()=>armory<loadouts.length-1?'Próximo desbloqueo al cerrar la campaña · '+loadouts[armory+1].label:'Arsenal completo'
let interrupted=null,airPause=0,sourcePage='home'
let page='home',mode='campaign',view,g,start,voice,custom,acc=0,last=0,age=0,hold=0,fireReady=false,camDelay=0,returnPage='home',talked=new Set()
const touch=matchMedia('(any-pointer:coarse)').matches
// El retrato recibe coordenadas del escenario a escala, separadas de
// la mira y de los gestos de disparo. No capturar el ratón sobre el menú.
const gaze={x:0,y:0}
function centerGaze(){gaze.x=gaze.y=0}
stage.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||page==='play'||page==='result')return
 const {left,top,width,height}=stage.getBoundingClientRect()
 if(width&&height){
   gaze.x=2*clamp((e.clientX-left)/width)-1
   gaze.y=2*clamp((e.clientY-top)/height)-1
 }
},{passive:true})
stage.addEventListener('pointerleave',centerGaze)
stage.addEventListener('pointercancel',centerGaze)
window.addEventListener('blur',centerGaze)
const btn=(a,label,primary=false)=>`<button data-a="${a}" class="${primary?'primary':''}">${label}</button>`
const row=(...btns)=>'<div class="row">'+btns.join('')+'</div>'
const field=(k,label,options)=>`<label><span>${label}</span><select data-key="${k}">${options.map((o,i)=>`<option value="${i}" ${prefs[k]===i?'selected':''}>${o}</option>`).join('')}</select></label>`
const toggle=(k,label)=>`<label><span>${label}</span><input data-key="${k}" type="checkbox" ${prefs[k]?'checked':''}></label>`
function resize(){
 // En móvil el ancho sin escalar del escenario puede inflar innerWidth.
 const {clientWidth:w,clientHeight:h}=document.documentElement
 const s=Math.min(w/1600,h/900)
 stage.style.transform=`translate(${(w-1600*s)/2}px,${(h-900*s)/2}px) scale(${s})`
 if(view?.menu){view.resize();paintMenu(0)}
 else if(view?.scene){
   view.resize()
   if(page==='pause'||page==='result')view.vectorPortrait(g,0,page==='result')
   else if(page!=='play'||input.cam&&input.lost)view.draw(g)
 }
 if(page==='home'&&view?.title){view.resize();paintTitle(0)}
 if(page==='settings')showResolution()
}
function speak(clip){
 voice?.pause()
 if(!clip?.audio)return
 voice=audio.radio(clip.audio)
 voice?.play().catch(()=>{})
}
let titleError=false,reticle
function paintTitle(elapsed){
 if(titleError)return
 try{
   view??=new View(canvas,gaze)
   const mark=view.drawTitle(prefs,elapsed)
   if(!mark)return
   if(!reticle){
     reticle=screen.querySelector('.lock')
     canvas.style.visibility='visible'
     screen.firstElementChild.classList.add('live')
   }
   reticle.style.transform=`translate(${(mark.x*800-17.76).toFixed(2)}px,${(-mark.y*450-13.81).toFixed(2)}px)`
 }catch(e){
   // Conservar los botones si no se pudo iniciar WebGL.
   titleError=true
   console.error('Portada 3D',e)
   screen.firstElementChild.classList.remove('live')
   view?.closeTitle()
 }
}
function paintMenu(elapsed){
 if(titleError)return
 try{
   view??=new View(canvas,gaze)
   if(view.drawMenu(page,prefs,elapsed)){
     canvas.style.visibility='visible'
     screen.firstElementChild.classList.add('live')
   }
 }catch(e){
   console.error('Escena del menú',e)
   titleError=true
   screen.firstElementChild.classList.remove('live')
   view?.closeMenu()
 }
}
function show(id,content='',style=''){
 view?.closeMenu()
 if(page==='home'){view?.closeTitle();reticle=null}
 centerGaze()
 const leavingPause=page==='pause'&&id==='play'
 page=id;age=0;hold=0;fireReady=false;acc=0;input.reset();menu.reset();airPause=0
 stage.dataset.page=id
 stage.classList.toggle('webcam',input.cam)
 voice?.pause()
 document.body.toggleAttribute('data-quiet',!!prefs.reduced)
 screen.innerHTML=content?`<section class="${style}"><div class="brackets" aria-hidden="true"></div>${content}</section>`:''
 const play=id==='play'
 $('pause').hidden=!play;$('touch').hidden=!play||!touch
 input.canSwap=play&&g.armory>0
 $('swap').hidden=!input.canSwap
 canvas.style.visibility=view?.scene?'visible':'hidden'
 hud.hidden=!play
 notice.textContent=''
 audio.pause(!['play','result'].includes(id))
 audio.page(id)
 if(id==='pause'||id==='result')view.vectorPortrait(g,0,id==='result')
 else if(leavingPause)view.draw(g)
 if(play)canvas.focus({preventScroll:true})
}
function home(){
 view?.clear();g=null;custom=null
 show('home',`<div class="titlebar"><span class="mono">Policía metropolitana　 /　 Unidad 07</span><small>BETA 0.2</small></div>
 <div class="lock">${sight}</div><h1>VECTOR<br><b>ZERO</b></h1><h3>Línea de fuga</h3><div class="crew">${zeroIcon}<span>AGENTE <b>VECTOR</b></span><i></i><span>DRON <b>ZERO</b></span></div>`+
 row(btn('continue',file?'Volver a la misión '+num(1+Math.floor(file.index/3)):'Iniciar campaña',true),btn(input.cam?'controls':'link',input.cam?'Webcam activa':'Usar webcam'))+
 row(btn('modes','Modos'),btn('archive','Misiones'),btn('settings','Ajustes'))+
 `<div class="foot">${file?getSector(file.index,file.route).title.toUpperCase()+'　 /　 ':''}${high?'RÉCORD　'+String(high).padStart(7,'0'):input.cam?'MOVER PARA ELEGIR　 /　 PINZA PARA ACEPTAR':'WEBCAM　/　MOUSE　/　TECLADO　/　MANDO　/　TÁCTIL'}</div>`,'art home')
}
function showResolution(){
 const [w,h]=View.renderSize(canvas,prefs.quality,prefs.native)
 const expected=w+' × '+h+' px'
 const gl=view?.scene&&view.gl.getContext()
 let text='Resolución prevista　'+expected
 if(gl){
   text='Resolución actual　'+gl.drawingBufferWidth+' × '+gl.drawingBufferHeight+' px'
   if(view.quality!==prefs.quality)text+='　 /　 Próximo sector　'+['Bajo','Medio','Alto'][prefs.quality]+' · '+expected
 }
 $('renderSize').textContent=text
 // Bajo suspende el efecto sin borrar la elección para Medio y Alto.
 const ray=screen.querySelector('[data-key="ray"]')
 ray.disabled=prefs.quality===0
 ray.checked=!ray.disabled&&prefs.ray
}
function settings(){
 show('settings',`<em><output id="renderSize"></output></em><h2>Ajustes</h2><div class="settings">`+
 field('quality','Gráficos',['Bajo','Medio','Alto'])+field('level','Dificultad',['Asistida','Normal','Veterana'])+
 field('slot','Arma inicial',loadouts.slice(0,armory+1).map(o=>o.label))+
 `<label><span>Volumen</span><input data-key="volume" type="range" min="0" max="1" step="0.01" value="${prefs.volume}"></label>`+
 toggle('bounce','Luz rebotada · G en juego')+toggle('native','Resolución nativa')+
 toggle('ray','Trazado de rayos · Medio y Alto')+
 toggle('instruments','Visor ampliado')+toggle('assist','Ayuda de puntería')+toggle('auto','Recarga automática')+toggle('large','Texto grande')+toggle('reduced','Movimiento reducido')+
 '</div><p class="note">'+nextReward()+'</p>'+row(btn('back','Listo',true),btn('controls','Controles y webcam')),'art')
 showResolution()
}
function controls(){
 show('controls',`<em>Vector　 /　 Control óptico</em><h2>Controles</h2>
 <p>Apuntá con la palma. Pinza para disparar o confirmar. Con la V-9, soltá y volvé a cerrar para repetir. Puño para cubrirte y recargar. Con mouse usá clic y botón derecho. Con teclado, F y Espacio.</p>
 <p>Para tirar a ciegas mantené la cobertura y dispará. Con webcam sostené el puño y hacé pinza con la otra mano. Soltá el disparo para recargar. Tras diez impactos, Vector cambia de puesto.</p>
 <p class="note">${armory?'Elegí con las teclas 1 a '+(armory+1)+'. Alterná con Q, la rueda o el puño a la derecha.':'Empezás con la V-9 de tiro simple. Completá la campaña para habilitar el triple.'} Para pausar, dejá la palma arriba a la derecha. C vuelve a centrar.</p>
 <p class="note">No dispares a personas. Para ayudarlas, sostené la mira sin disparar. En los paneles elegí una opción y confirmá. Con cámara también podés mantener la mira.</p>`+
 row(btn('cam',input.cam?'Apagar cámara':'Activar cámara',!input.cam),input.cam?btn('recenter','Recentrar'):'',btn('back','Listo',input.cam)),'art')
 if(input.cam){input.video.id='video';screen.firstChild.append(input.video)}
}
function pair(){
 show('pair',`<em>Vector　 /　 Enlace con Zero</em><h2>Mostrá la palma</h2>
 <p>Mantené una mano abierta en el centro. El enlace se activa solo al reconocer tu palma.</p>
 <p class="note">Mano abierta para apuntar. Pinza para disparar y confirmar. Puño para cubrirte y recargar.</p>
 <div class="sensor"><div></div><i></i></div>`+row(btn('controls','Configurar'),btn('home','Menú')),'art')
 input.video.id='video';screen.querySelector('.sensor').prepend(input.video)
}
function modes(){
 show('select','<em>Operaciones</em><h2>Elegí el turno</h2><p class="note">Arcade recorre toda la línea. En dúo se alterna el puesto de tiro entre sectores. En contrarreloj tenés un límite por combate.</p>'+
 row(btn('arcade','Arcade',true),btn('duo','Dúo local'),btn('attack','Contrarreloj'))+
 row(btn('practice','Entrenamiento'),btn('editor','Crear práctica'),btn('new','Nueva campaña'))+row(btn('home','Volver')),'art')
}
function archive(){
 show('archive','<em>Selección de misión</em><h2>Expediente 07</h2><p class="note">Rejugá una misión desbloqueada. Tu campaña se conserva.</p><div class="grid">'+
 chapters.map(([name,time],i)=>`<button ${i>unlocked?'disabled':''} data-a="select-${i}"><em>${num(i+1)}　${time}</em><b>${name}</b></button>`).join('')+'</div>'+row(btn('home','Volver')),'art')
}
function editor(){
 show('editor',`<em>Simulador</em><h2>Crear práctica</h2><div class="settings"><label><span>Escenario</span><select id="loc">${chapters.map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
 <label><span>Patrulla</span><select id="enemy"><option value="g/gh">Guardias</option><option value="dd/ddd">Drones</option><option value="hh/hh">Sabuesos</option><option value="hdg/dgh">Mixta</option><option value="bdd">Centinela</option></select></label>
 <label><span>Civiles</span><select id="people"><option>0</option><option>1</option><option>2</option></select></label></div>`+row(btn('launch','Iniciar práctica',true),btn('modes','Volver')),'art')
}
function briefing(s){
 const clip=s.m===0?clips.mara:s.m===9?clips.core:null
 return {clip,who:clip?.who||s.speaker,message:clip?.es||s.brief}
}
function begin(data,type='campaign',mod=null,walkIn=false,passage=null,relink=false){
 const chained=!mod&&page==='play'&&g?.phase==='clear'&&data===g.file
 interrupted=null;mode=type;start={...data};custom=mod;talked.clear()
 if(mode==='campaign'&&!mod&&!validSlot(start.cycle,armory))start.cycle=armory
 g=new Mission(start,{...prefs,armory},mode,mod)
 start.slot=g.slot;start.weapon=g.weapon
 g.entrance=passage
 g.walkIn=!passage&&walkIn&&!g.reduced
 const s=g.sector
 if(relink){
   g.relink=true;g.radio={who:'Zero',message:'Señal recuperada. Te cubro la entrada.'}
   g.relay=3.45
 }else if(mod)g.radio={who:'Zero',message:'Cubrite para recargar. Apuntá al visor de los robots de ARGOS.'}
 else if(!s.s||!chained)g.radio=briefing(s)
 view??=new View(canvas,gaze)
 view.load(g);view.render(g,0,[])
 if(mode==='campaign'){file={...start};save('case',file)}
 if(chained){
   // Sin desmontar la entrada. Conserva palma, puntería y cobertura
   // mientras cambia el mundo y consume sólo los pulsos anteriores.
   input.consume();acc=0;airPause=0
   play(true);paint(g,input)
 }else {play();paint(g,input)}
}
function play(chained=false){
 const resume=page==='pause'&&interrupted
 interrupted=null
 if(!chained)show('play')
 audio.update(.01,g.sector.m,0,g);camDelay=0
 if(!chained||g.radio)audio.play('radio')
 if(resume){resume.play().catch(()=>{});return}
 if(!g.t&&g.radio?.clip)speak(g.radio.clip)
 if(!g.t&&!g.relink&&g.sector.index===18)audio.play('breach')
 if(!g.t&&!g.relink&&!custom&&g.sector.index===0)audio.play('zero')
 if(!g.t&&!g.relink&&g.sector.index===4)speak(clips.tunnel)
}
function pause(){
 if(!g)return
 if(page==='play')interrupted=voice&&!voice.paused?voice:null
 const radio=mode==='campaign'&&!custom?briefing(g.sector):null
 show('pause',`<em>${g.sector.name}　 /　 ${g.sector.title}</em><h2>Pausa</h2><p>${g.phase==='task'?g.task[0]:g.sector.hint}</p>`+
 (radio?`<p class="note"><b>${radio.who}　</b>${radio.message}</p>`:'')+
 row(btn('play','Reanudar',true),btn('retry','Reintentar'),btn('controls','Controles y webcam'),btn('settings','Ajustes'),btn('home','Menú')))
}
// Guardar al confirmar el apagado. El jugador puede salir durante el
// epílogo. Reabrir el mismo control nunca debe conceder dos mejoras.
function closeCampaign(){
 const v=g.file
 if(mode!=='campaign'||custom||g.phase!=='clear'||!v.finished||v.index!==chapters.length*3||
    g.sector.job!=='off'||g.settled)return
 g.settled=true
 const before=Math.max(armory,readArmory())
 armory=Math.max(before,Math.min(loadouts.length-1,start.cycle+1))
 save('armory',armory)
 if(armory>before){
   g.reward=loadouts[armory].label
   prefs.slot=armory
   save('prefs',prefs)
 }
 file=null;save('case',null)
 if(unlocked<chapters.length-1){unlocked=chapters.length-1;save('unlocked',unlocked)}
}
function recordWin(){
 const v=g.file
 if(mode==='campaign'&&!custom&&!v.finished){
   const rank=Math.floor(v.index/3)
   if(rank>unlocked){unlocked=rank;save('unlocked',rank)}
 }
 if(!['practice','replay'].includes(mode)&&high<v.score){high=v.score;save('high',high)}
}
function summary(){
 if(g.phase==='failed'){
   return begin(start,mode,custom,false,null,true)
 }
 if(g.phase!=='clear')return
 const v=g.file,end=v.finished&&!custom&&mode!=='replay'
 if(!end&&mode!=='practice'&&!(mode==='replay'&&g.sector.s===2))return next()
 const title=end?'Caso cerrado':'Objetivo cumplido'
 const msg=end?
 'El Q‑17 queda bajo custodia de la comisaría 04. Vera y Orsini fueron detenidos. El registro de extorsión llegó a la fiscalía. Las doce estaciones vuelven a operar por separado.':
 'El expediente de tu campaña se conserva.'
 if(end)closeCampaign()
 recordWin()
 const stat=(k,n)=>`<div><small>${k}</small><b>${n}</b></div>`
 show('result',`<em>${g.sector.place}　 /　 ${num(g.sector.index+1)} de 30</em><h2>${title}</h2><p>${msg}</p>
 ${g.reward?'<em>DESBLOQUEADA　 /　 '+g.reward+'　 ·　 Equipada para la próxima campaña</em>':''}
 <div class="record">${stat('Puntos',v.score)+stat('Robots',v.kills)+stat('Rescates',v.saved)+stat('Precisión',Math.round(v.hits*100/Math.max(1,v.shots))+' %')}</div>`+
 row(btn('home','Menú principal',true),btn(mode==='practice'?'retry':'archive',mode==='practice'?'Repetir':'Misiones')),'brief')
 if(end)speak(clips.finish[0])
}
function next(){
 if(g.phase!=='clear'||g.file.finished)return
 recordWin()
 begin(g.file,mode,null,!!g.exit&&!g.reduced&&page==='play',g.exit?.passage||null)
}
async function act(key){
 audio.setVolume(prefs.volume)
 audio.unlock()
 audio.ui(['home','back'].includes(key)?'back':'accept')
 const from=page
 switch(key){
  case 'recenter':sourcePage=returnPage;input.centerCam();return pair()
  case 'link':
   if(input.pending)break
   returnPage=sourcePage='home';controls()
   return act('cam')
  case 'continue':return begin(file||fresh())
  case 'new':if(!file)return begin(fresh())
    return show('confirm','<h2>¿Empezar de nuevo?</h2><p>Vas a reemplazar tu punto de control. Conservás las misiones y armas desbloqueadas.</p>'+row(btn('accept','Nueva campaña'),btn('home','Cancelar',true)),'art')
  case 'accept':return begin(fresh())
  case 'practice':return begin(fresh(),'practice',{title:'Primera guardia',hint:'Probá un tiro al visor y cubrite para recargar.',waves:['g','d','hg'],people:1,job:''})
  case 'launch':return begin(checkpoint(+$('loc').value*3),'practice',{title:'Sesión libre',hint:'Superá la práctica sin fuego amigo.',waves:$('enemy').value.split('/'),people:+$('people').value,job:''})
  case 'editor':return editor()
  case 'arcade':case 'duo':case 'attack':return begin(fresh(),key)
  case 'modes':return modes()
  case 'retry':return begin(start,mode,custom)
  case 'archive':return archive()
  case 'home':return home()
  case 'play':return play()
  case 'settings':case 'controls':
   if(from!=='settings'&&from!=='pair')returnPage=from
   return key==='settings'?settings():controls()
  case 'back':return returnPage==='pause'?pause():home()
  case 'cam':{
    if(input.cam){input.stopCam();controls();return}
    if(input.pending)break
    sourcePage=returnPage
    notice.textContent='Permití el acceso a la cámara. Preparando el lector de manos…'
    const ok=await input.startCam()
    if(page==='controls'){if(ok)pair();else{controls();notice.textContent=input.status||'Sin cámara · Podés jugar con mouse'}}
    else if(ok)input.stopCam()
    return
  }
  default:if(key.startsWith('select-'))return begin(checkpoint(Number(key.slice(7))*3,file?.route||1),'replay')
 }
}
function focusSound(control){
 const rect=control.getBoundingClientRect(),box=stage.getBoundingClientRect()
 audio.ui('focus',(rect.left+rect.width/2-box.left)/box.width)
}
function enableSound(){
 if(audio.context?.state==='running')return
 audio.setVolume(prefs.volume)
 audio.unlock()
}
window.addEventListener('pointerdown',enableSound,{capture:true,passive:true})
window.addEventListener('keydown',enableSound,{capture:true})
screen.addEventListener('pointerover',e=>{
 const node=e.target.closest('button:not(:disabled),label')
 if(node&&!node.contains(e.relatedTarget))focusSound(node)
})
screen.addEventListener('focusin',e=>focusSound(e.target))
screen.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)act(b.dataset.a)})
function setPreference(key,value){
 if(key==='slot'&&!validSlot(value,armory))return
 prefs[key]=value
 if(key==='volume')try{
    if(prefs.volume)sessionStorage.removeItem('vz02_mute')
    else sessionStorage.setItem('vz02_mute','1')
 }catch{}
 save('prefs',prefs)
 if(key==='volume')audio.setVolume(prefs.volume)
 audio.ui(key==='volume'?'slider':'toggle')
 if(g&&(key==='bounce'||key==='native'||key==='ray')){
   g.prefs[key]=value
   if(key==='bounce')view.setBounce(value)
   else if(key==='native'){view.native=value;view.resize()}
   // Redibujar el cuadro en pausa sin avanzar la lógica ni emitir eventos.
   if(view.menu)paintMenu(0)
   else if(page!=='play')view.draw(g)
 }
 if(page==='settings'&&(key==='quality'||key==='native'))showResolution()
 if(g){g.prefs.instruments=prefs.instruments;g.prefs.assist=prefs.assist;g.prefs.auto=prefs.auto;g.prefs.large=prefs.large;g.reduced=prefs.reduced}
}
screen.addEventListener('input',e=>{
 const {type,dataset,checked,value}=e.target
 if(dataset.key)setPreference(dataset.key,type==='checkbox'?checked:Number(value))
})
$('pause').onclick=()=>pause()
$('pedal').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);input.touchCover(true)}
for(const n of ['pointerup','pointercancel','lostpointercapture'])$('pedal').addEventListener(n,()=>input.touchCover(false))
$('swap').onpointerdown=()=>input.touchSwap()
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&page==='play')pause()
 audio.setHidden(document.hidden)
})
window.addEventListener('resize',resize)
window.addEventListener('keydown',e=>{
 if(e.repeat||e.target.matches?.('select,input,button')&&!(e.code==='Escape'&&e.target.type==='checkbox'))return
 if(page==='play'){
   if(e.code==='KeyG'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)setPreference('bounce',!prefs.bounce)
   return
 }
 if(e.code==='Escape'){
   if(page==='pause')act('play')
   else if(page==='controls'||page==='settings')act('back')
   else home()
 }
 if(e.code==='Enter')screen.querySelector('.primary')?.click()
})
function frame(now){
 const dt=Math.min(.083,Math.max(0,(now-last)/1000));last=now;age+=dt
 input.update(dt)
 if(page!=='play'){
   if(page==='home'&&!document.hidden)paintTitle(age)
   else if((page==='pause'||page==='result')&&!document.hidden)view.vectorPortrait(g,age,page==='result')
   else if(!document.hidden)paintMenu(age)
   if((page==='controls'||page==='pair')&&input.cam){
      if(page==='pair'){
         const steady=!input.lost&&input.gesture==='open'&&Math.hypot(input.aim.x-.5,input.aim.y-.5)<.21
         hold=steady?hold+dt:0
         screen.querySelector('.sensor').style.setProperty('--link',Math.min(1,hold/.44))
         if(hold>=.44){
           if(sourcePage==='home')act('continue')
           else act('back')
           return
         }
      }
      const text=input.status+(input.lost||page==='pair'?'':' · Pinza para confirmar')
      if(notice.textContent!==text)notice.textContent=text
      if(page==='pair')stage.classList.toggle('ready',!input.lost)
   }
   menu.frame(page,age,dt)
   if(!input.cam&&['result','pause','home'].includes(page)){
     if(!input.fire&&!input.lost)fireReady=true
     if(fireReady&&input.fire&&age>.54&&!input.lost)screen.querySelector(page==='controls'?'[data-a=back]':'.primary')?.click()
   }
   input.consume();return
 }
 const rest=input.cam&&!input.lost&&input.gesture==='open'&&input.aim.x>.915&&input.aim.y<.135
 airPause=rest?airPause+dt:0
 if(rest||$('pause').style.getPropertyValue('--arc'))$('pause').style.setProperty('--arc',Math.min(360,airPause*360)+'deg')
 if(input.pause||airPause>1){pause();input.consume();return}
 camDelay=input.cam&&input.lost?camDelay+dt:0
 if(input.cam&&input.lost)g.burst=0
 if(camDelay>.13&&(g.phase==='fight'||g.phase==='task'&&!g.handoff)){paint(g,input);input.consume();return}
 acc+=dt
 while(acc>=1/120){
   g.update(1/120,input)
   acc-=1/120;input.consume()
 }
 if(g.file.finished)closeCampaign()
 const events=g.events.splice(0)
 for(const e of events){
    audio.play(e.name,e.point?.x??.5,e.weapon,e.p??e)
    if(e.name==='kill'||e.name==='intercept'&&!e.p?.payload){
      const at=e.u||g.flight(e.p)
      audio.play('blast',e.point.x,0,{from:at,kind:e.u?.kind,distance:Math.hypot(at.x-g.camera.x,at.z-g.camera.z)})
    }
    if(e.detached)audio.play('snap',e.point.x,e.weapon,e)
  }
 if(!talked.has('empty')&&g.ammo[g.weapon]===0&&g.phase==='fight'){talked.add('empty');speak(clips.empty)}
 audio.update(dt,g.sector.m,g.danger,g)
 audio.footsteps(g.walkDistance||0,g.sector,g.file.route,!!g.walkDistance&&!g.reduced)
 view.render(g,dt,events)
 if(g.evacCue){audio.play('evac',g.evacCue.x);g.evacCue=null}
 if(g.crossfire){audio.play('throw',g.project(g.crossfire.from.x,g.crossfire.from.y,g.crossfire.from.z).x,0,g.crossfire);g.crossfire=null}
 if(g.deflection)g.deflection=null // El impacto de la placa ya suena en medevac.
 paint(g,input)
 if(g.phase==='clear'&&g.exit?.passage)view.prepare(g)
 if(g.transition>g.endDelay&&['failed','clear'].includes(g.phase))summary()
}
function loop(t){frame(t);requestAnimationFrame(loop)}
resize();home();requestAnimationFrame(loop)
if(location.hash==='#webcam'||new URLSearchParams(location.search).has('webcam'))act('link')
if(location.hash==='#qa')window.vectorTest={get page(){return page},get view(){return view},get g(){return g},prefs,input,audio,begin,act,checkpoint,paint:()=>{view.render(g,0,[]);paint(g,input)},summary}
