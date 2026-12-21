import {start,step,frame,replaySample,retry,sector,names,clamp,routes,dt,clock,floor} from './flight.mjs'
import {guide,Pass,records} from './coach.mjs'
import {ghosts,atTime,split} from './ghost.mjs'
import {highlight} from './highlight.mjs'
import {makeView} from './view.js'
import {tracker} from './webcam.js'
import {air} from './sound.js'
import {recorder} from './record.js'

import {runIn,exitFrame,free} from './exit.mjs'
let departure=0,summitTime=0
const summit=(base,tick)=>exitFrame(base,tick,summitTime)
const posed=()=>departure<0?summit(f,departure):f
const minTick=()=>id==='valley'?-runIn:0
const hasStarted=()=>f&&(f.ticks>0||departure>minTick())
const playback=()=>replay.at<0?summit(history[0],replay.at):replaySample(history,replay.at)
const $=s=>document.querySelector(s)
const canvas=$('#world'),main=$('main'),ui=$('#ui'),aside=$('aside')
const flag='<i class="flag"></i>'
const mark='<svg viewBox="0 0 78 40" width="42" height="24" fill="currentColor"><path d="M0 1h26l13 18L52 1h26L39 39Z"/><path d="M1 12l18 2 8 10zm76 0-18 2-8 10z"/></svg>'
const ico=key=>`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${{cam:'M2 7h13v11H2zM15 10l7-4v13l-7-4z',key:'M1 5h22v14H1zM4 9h2m2 0h2m2 0h2m2 0h3M4 12h2m2 0h2m2 0h2m2 0h3M7 15h10',pause:'M8 4v16M16 4v16',vol:'M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8m3-11q7 7 0 14',full:'M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6',play:'M6 4v16l14-8z',arrow:'M2 12h19m-7-7 7 7-7 7'}[key]}"/></svg>`
const keys=new Set(),audio=air()
let storage
try{storage=localStorage}catch{}
const scores=records(storage),races=ghosts(storage)
let opponent,duel=true
const diffText=value=>Math.abs(value)<.005?'0,00 s':(value<0?'−':'+')+Math.abs(value).toFixed(2).replace('.',',')+' s'
function toggleGhost(){
 duel=!duel
 if(state==='paused')pause()
 else if(state==='home')home()
 else if(state==='replay'&&$('[data-do=ghost]'))$('[data-do=ghost]').textContent=duel?'Fantasma activo':'Fantasma apagado'
}
let pass,coach=true
let state='home',mode='chase',id='valley',f,view,loading,web=false,stable=false,assist=false,show=true,preview=true,muted=true,quality='auto',timer,session=0
let countdown=0,last=0,acc=0,history=[],inputs=[],replay={at:0},recap,adaptive=false
const toast=text=>{const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3250)}
const record=recorder(canvas,msg=>{
 toast(msg)
 if(!record.href)return
 main.querySelector('.download')?.remove()
 if(state==='paused')main.querySelector('[data-do=resume]').insertAdjacentHTML('beforebegin',downloads())
 if(state==='finish')main.querySelector('.footButtons').insertAdjacentHTML('beforeend',downloads())
})
const camera=tracker(msg=>{
 const active=state==='flight'||state==='lost'||state==='paused'||state==='calibrate'&&hasStarted()
 unhook()
 usingCamera=false
 if(active)pause()
 else if(state==='ready')ready()
 else home()
 toast(msg+' Podés jugar con teclado.')
})
const km=v=>Math.round(v*3.6)
const meters=d=>d.toFixed(d<1?2:1).replace('.',',')+' m'
const btn=(key,label,kind='',icon='')=>`<button data-do="${key}" class="${kind}"${key==='full'||key==='sound'?' aria-label="'+label+'"':''}>${icon?ico(icon):''}<span>${label}</span>${kind==='primary'?ico('arrow'):''}</button>`
const brand=()=>`<a class="brand" href="${libraryPath}">${mark} Arcade en casa</a>`
const opts=()=>`<div class="opts">${btn('sound',muted?'Sonido apagado':'Sonido activo','mini','vol')}${btn('full','Pantalla completa','mini fit','full')}</div>`
const downloads=()=>record.href?`<a class="download" href="${record.href}" download="Rasante.webm">Descargar clip ↓</a>`:''
function unhook(){record.stop();camera.stop();web=false;aside.hidden=true}
function page(name,html=''){
 state=name;main.className=name;main.innerHTML=html;document.body.dataset.state=name
 ui.hidden=!['flight','ready','replay'].includes(name)
 aside.hidden=!web||!(name==='calibrate'||preview&&show&&(name==='flight'||name==='ready'))
 if(name!=='flight'){audio.update(null,false);touch=null}
}
function home(){
 const best=scores.load(id)
 opponent=races.get(id)
 session++;unhook();record.stop();history=[];inputs=[];keys.clear()
 page('home',`${brand()}${opts()}<div class="cover"><div class="tag">${flag} PATAGONIA <i></i> ARGENTINA</div><h1>RASANTE</h1><div class="under">VUELO EN WINGSUIT</div>
 <div class="choices"><div class="routes">${Object.keys(routes).map(k=>`<button aria-pressed="${k===id}" data-do="${k}">${routes[k].name}<small>${k==='valley'?'4 km · Desde la cima':'Práctica · 15 s'}</small></button>`).join('')}</div>
 ${btn('camera','Volar con webcam','primary','cam')}${btn('keys','Jugar con teclado','secondary','key')}
 <div class="footButtons">${btn('mode',mode==='pov'?'Cámara · POV':'Cámara · 3.ª persona','plain')}${btn('help','Cómo volar','plain')}</div></div></div>
 ${Number.isFinite(best.time)?`<div class="pb"><span>MEJOR TIEMPO</span><b>${clock(best.time)}</b>${Number.isFinite(best.gap)?`<span>PASO MÁS CERCA</span><b>${meters(best.gap)}</b>`:''}${opponent?btn('ghost',duel?'Fantasma activo':'Fantasma apagado','duel'):''}</div>`:''}
 <div class="stages">LA AGUJA <i></i> OJO DE HIELO <i></i> LAS LENGAS</div>`)
}
function help(){
 page('help',`${brand()}<div class="sheet"><div class="tag">${flag} CONTROL DE VUELO</div><h2>Cómo volar</h2>
 <p>En el vuelo completo, saltá con Espacio o un toque. Con webcam, nivelá los hombros y mantené los pies en el piso.</p>
 <p>Mantené el vuelo a menos de 2 m del terreno para sumar metros rasantes. Al tocarlo, perdés la racha. Tus mejores marcas se guardan por recorrido.</p>
 <dl><dt>Girar</dt><dd>Bajá un hombro o usá ← →</dd><dt>Picar</dt><dd>Recogé los dos codos o mantené ↑</dd>
 <dt>Planear</dt><dd>Abrí los brazos o soltá ↑</dd><dt>Cámara</dt><dd>C para cambiar · H para ocultar el HUD</dd>
 <dt>Vuelo</dt><dd>P para pausar · R para volver al control</dd><dt>Fantasma</dt><dd>G activa tu vuelo limpio más rápido. Un tiempo en verde indica ventaja.</dd><dt>Clip</dt><dd>E guarda hasta 12 s de vuelo sin webcam</dd></dl>
 <p>En pantalla táctil arrastrá a los lados para girar y hacia arriba para picar. Cada reinicio suma 2 s.</p>${btn('home','Volver','primary')}</div>`)
}
function loadView(){
 if(!loading)loading=makeView(canvas).then(v=>view=v).catch(e=>{loading=null;throw e})
 return loading
}
async function prepare(cam){
 const token=++session
 unhook();web=cam;show=true;keys.clear()
 opponent=races.get(id)
 f=start(id);departure=minTick();summitTime=0;recap=null;pass=new Pass();history=[frame(f)];inputs=[];countdown=0
 page('loading',`<div class="tag">${flag} PREPARANDO EL VUELO</div>`)
 if(cam)camera.open(assist)
 try{await loadView()}catch(e){console.error(e);home();toast('No se pudo iniciar el 3D. Verificá WebGL y la aceleración gráfica.');return}
 if(session!==token)return
 view.resize(adaptive?'lite':quality)
 view.render(posed(),mode,stable)
 if(web)calibration()
 else ready()
}
const prompts=['Abrí las alas','Hacia la izquierda','Hacia la derecha']
function calibration(){
 page('calibrate',`${brand()}<div class="setup"><div id="stage" class="tag"></div><h2 id="gesture">Buscando cámara</h2><p id="info">Permití el acceso para calibrar la postura.</p><progress max="1" value="0"></progress>
 ${btn('assist',assist?'Modo de hombros activo':'Usar solo hombros','secondary')}${btn('keys','Seguir con teclado','plain')}</div>
 <p class="privacy">Tu imagen se procesa en este equipo. Podés jugar sentado o de pie.</p>`)
}
function checkCalibration(){
 if(!camera.ready)return
 const {stage,hold}=camera.pose
 if(stage===3){ready();return}
 $('#stage').innerHTML=flag+' CALIBRACIÓN · 0'+(1+stage)+' / 03'
 $('#gesture').textContent=assist&&!stage?'Nivelá los hombros':prompts[stage]
 $('#info').textContent=stage?'Bajá un poco el hombro '+(stage===1?'izquierdo.':'derecho.'):assist?'Mirá al frente y nivelá los hombros.':'Mirá al frente. Dejá los hombros y las manos a la vista.'
 $('progress').value=hold/(stage?.46:.84)
}
function hud(){
 ui.innerHTML=`<div class="meter"><div class="tag" id="sector"></div><div id="clock"></div><div class="routeLine"><i></i></div>
 <div id="split" hidden><span>FANTASMA</span><b></b></div></div>
 <div class="flybuttons">${btn('mode','','cam')}${btn('pause','','','pause')}</div>
 <div class="speed"><div><strong id="speed"></strong> KM/H</div><div class="ticks"></div><div class="gap">PASO <b id="gap"></b> · SUELO <b id="floor"></b></div></div>
 <div id="chain" hidden><span>RACHA RASANTE</span><b></b></div><div id="msg"></div><div id="rec" hidden>● GRABANDO</div>`
 $('.flybuttons button:last-child').setAttribute('aria-label','Pausa')
 ui.hidden=!show
}
function ready(){
 page('ready');hud();countdown=0
 $('#msg').innerHTML=`<div class="launch">${mark}<div><b>${web?'Nivelá los hombros'+(assist?'':' y abrí los brazos'):'Espacio o tocá para '+(id==='valley'?'saltar':'volar')}</b><small>← → Giro &nbsp; ↑ Picada &nbsp; C Cámara &nbsp; P Pausa</small></div></div>`
 syncHUD()
}
function fly(){
 page('flight');hud();keys.clear();last=performance.now();acc=0;countdown=0
 if(!muted&&departure===0)audio.note()
}
function pause(){
 if(!f||!view)return
 record.stop();keys.clear()
 page('paused',`<div class="sheet"><div class="tag">${flag} ${routes[id].name}</div><h2>En pausa</h2>
 <div class="settings">${btn('mode',mode==='pov'?'POV':'3.ª persona')}${btn('stable',stable?'Horizonte fijo':'Horizonte libre')}
 ${opponent?btn('ghost',duel?'Fantasma activo':'Fantasma apagado'):''}${btn('quality','Calidad · '+({auto:'Auto',high:'Alta',lite:'Baja'})[quality])}${btn('sound',muted?'Sonido apagado':'Sonido activo')}
 ${web?btn('recalibrate','Recalibrar')+btn('preview',preview?'Ocultar webcam':'Ver webcam')+btn('switch','Usar teclado')+btn('assist',assist?'Usar brazos':'Solo hombros')+btn('personal','Grabar 12 s con mi imagen'):''}
 ${btn('coach',coach?'Guía activa':'Guía apagada')}${btn('record','Grabar 12 s sin webcam')}${btn('full','Pantalla completa')}</div>
 <p class="hint">← → Giro · ↑ Picada · C Cámara · H Indicadores</p>${downloads()}
 ${btn('resume','Continuar','primary')}${btn('restart','Reiniciar vuelo','secondary')}${btn('home','Menú principal','plain')}</div>`)
}
function lost(){
 record.stop()
 page('lost',`<div class="sheet"><div class="tag">${flag} VUELO EN PAUSA</div><h2>Volvé al centro</h2><p>Nivelá los hombros${assist?'':' y abrí los brazos'} para retomar.</p><progress value="0" max="1"></progress>${btn('recalibrate','Recalibrar','secondary')}${btn('switch','Usar teclado','secondary')}${btn('home','Salir','plain')}</div>`)
 countdown=0;keys.clear()
}
function finish(){
 record.stop();unhook()
 if(!recap){
  pass.close()
  recap=scores.finish(f,pass.best)
  recap.delta=opponent?split(opponent,f):null
  recap.saved=races.save(f,history)
 }
 page('finish',`${brand()}<div class="result"><div class="tag">${flag} ${recap.won?'RÉCORD DE TIEMPO':recap.distanceWon?'RÉCORD RASANTE':recap.gapWon?'RÉCORD DE CERCANÍA':'VUELO COMPLETO'}</div><h2>${clock(recap.time)}</h2>
 <div class="summary"><div>MÁXIMA<b>${km(f.fastest)} km/h</b></div><div>MEJOR PASO<b>${meters(f.best)}</b></div><div>RASANTE<b>${Math.floor(pass.best)} m</b></div></div>
 <div class="personal"><span>MEJORES MARCAS</span><b>${clock(recap.record)}</b> · ${meters(recap.bestGap)} · ${Math.floor(recap.bestDistance)} m</div>
 <p class="outcome">${recap.saved?'Nuevo fantasma':opponent?'Contra tu fantasma':'Completá un vuelo sin reiniciar para guardar tu fantasma'}${recap.delta!=null?' · '+diffText(recap.delta):''}</p>
 <p>${f.arc||'Glaciar'} · ${f.crashes} ${f.crashes===1?'choque':'choques'} · Penalización +${f.penalty} s</p>
 ${btn('replay','Ver mejor pasada','primary','play')}${btn('restart','Volver a volar','secondary')}
 <div class="footButtons">${btn('home','Menú','plain')}${downloads()}</div></div>`)
}
const initialOrbit=()=>({angle:1.12,lift:.31,radius:3.35})
function orbit(){
 if(state!=='replay'||replay.cut)return
 replay.mode='orbit'
 replay.running=false
}
function nextFrame(n){
 replay.running=false
 replay.at=clamp(Math.round(replay.at)+n,minTick(),history.length-1)
}
function replayFrame(a){
 replay.ghost=a.t>=0&&duel?atTime(opponent,a.t+a.penalty):null
 view.render(a,replay.mode,stable,0,replay)
}
function savePhoto(){
 const a=playback()
 if(!a)return
 replay.running=false
 replayFrame(a)
 canvas.toBlob(blob=>{
  if(!blob){toast('No se pudo guardar la foto.');return}
  const link=document.createElement('a')
  link.download='Rasante-'+Math.floor(a.s)+'m-'+replay.mode+'.png'
  link.href=URL.createObjectURL(blob);link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 })
}
function replayUI(){
 page('replay')
 ui.innerHTML=`<div class="meter"><div class="tag">${flag} REPETICIÓN</div>${opponent?btn('ghost',duel?'Fantasma activo':'Fantasma apagado','duel'):''}</div>
 <div id="orbitHint" hidden>Arrastrá para girar · ${navigator.maxTouchPoints?'Pellizcá para acercar':'Rueda para acercar'}</div>
 <div class="playbar"><div><strong id="where"></strong> <span id="rtime"></span></div>
 <div class="timeline">${btn('prevFrame','‹','step')}<input type="range" aria-label="Tiempo" id="seek" min="${minTick()}" max="${history.length-1}" value="${replay.at}">${btn('nextFrame','›','step')}</div>
 <div class="buttons">${btn('play','Pausa')}${btn('rate','0,25×')}${btn('mode','Frontal')}${btn('orbit','Órbita')}${btn('best','Mejor paso')}${btn('photo','Foto')}${btn('clip','Clip 12 s')}${btn('end','Volver')}</div></div>`
 $('[data-do=prevFrame]').setAttribute('aria-label','Cuadro anterior')
 $('[data-do=nextFrame]').setAttribute('aria-label','Cuadro siguiente')
 $('#seek').oninput=e=>{replay.at=+e.target.value;replay.running=false}
}
function review(){
 unhook();replay={at:Math.max(0,f.bestAt-115),mode:'front',rate:.25,running:true,orbit:initialOrbit()}
 replayUI()
}
function updateReplay(delta){
 if(replay.running)replay.at+=delta*replay.rate/dt
 if(replay.at>=history.length-1){replay.at=history.length-1;replay.running=false}
 const a=playback()
 if(replay.cut){
  const t=(replay.at-replay.from)*dt
  Object.assign(replay,highlight(a.s,t,replay.arch))
  if(!record.active||!replay.running){record.stop();replay.cut=false;replay.running=false;finish();return}
 }
 replayFrame(a)
 if(!replay.cut){
  $('#orbitHint').hidden=replay.mode!=='orbit'
  $('[data-do=orbit]').setAttribute('aria-pressed',replay.mode==='orbit')
  $('[data-do=orbit]').textContent=replay.mode==='orbit'?'Recentrar':'Órbita'
  $('#where').textContent=names[sector(a.s)]+' · '+km(a.speed)+' km/h'
  $('#rtime').textContent=a.t<0?'SALTO · −'+clock(-a.t):clock(a.t+a.penalty)+' · '+meters(a.gap)
  $('#seek').value=Math.round(replay.at)
  $('[data-do=play]').textContent=replay.running?'Pausa':'Reproducir'
  $('[data-do=rate]').textContent=String(replay.rate).replace('.',',')+'×'
  $('[data-do=mode]').textContent=label(replay.mode)
 }
}
const label=m=>({chase:'3.ª persona',pov:'POV',front:'Frontal',orbit:'Libre'})[m]
function syncHUD(){
 if(!show)return
 const s=sector(f.s),r=routes[id]
 const sectorLabel=$('#sector')
 if(sectorLabel.dataset.sector!==String(s)){
  sectorLabel.dataset.sector=s
  sectorLabel.innerHTML=flag+' 0'+(s+1)+' <i></i> '+names[s].toUpperCase()
 }
 $('#clock').textContent=clock(f.t+f.penalty)
 $('.routeLine i').style.width=clamp((f.s-r.start)/(r.end-r.start))*100+'%'
 const switcher=$('.flybuttons button')
 if(switcher.dataset.view!==mode){
  switcher.dataset.view=mode
  switcher.innerHTML='<kbd>C</kbd> '+label(mode)
  switcher.setAttribute('aria-label','Cambiar cámara. Vista actual '+label(mode))
 }
 const speed=departure<0?posed().speed:f.speed
 $('#speed').textContent=km(speed)
 $('.gap').hidden=departure<0
 $('.ticks').style.setProperty('--v',clamp(km(speed)/265)*100+'%')
 $('#gap').textContent=meters(f.gap)
 $('#floor').textContent=Math.max(0,Math.round(f.y-floor(f.s,f.x)))+' m'
 $('#rec').hidden=!record.active
 if(state!=='flight')return
 const counter=$('#split')
 counter.hidden=departure<0||!opponent||!duel
 if(!counter.hidden){
  const delta=split(opponent,f)
  counter.querySelector('b').textContent=diffText(delta)
  counter.dataset.sign=Math.abs(delta)<.005?'even':delta<0?'ahead':'behind'
 }
 const text=departure<0?'':(coach||f.reset)?guide(f).label:''
 const msg=$('#msg')
 if(msg.textContent!==text)msg.textContent=text
 const chain=$('#chain')
 chain.hidden=pass.length<1||!!f.reset
 if(!chain.hidden)chain.lastChild.textContent=Math.floor(pass.length)+' m'
 $('.gap').classList.toggle('close',!f.reset&&f.gap<2)
}
let touch,usingCamera=false
function act(k){
 if(k==='home'){home();return}
 if(k==='valley'||k==='ice'){id=k;home();return}
 if(k==='help'){help();return}
 if(k==='ghost'){toggleGhost();return}
 if(k==='sound'){
  muted=!muted;if(!muted)audio.start()
  if(state==='home')home();else pause()
  return
 }
 if(k==='full'){if(!document.fullscreenEnabled){toast('Pantalla completa no disponible.');return}(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('Pantalla completa no disponible.'));return}
 if(k==='keys'&&state==='calibrate'&&hasStarted()){act('switch');return}
 if(k==='camera'||k==='keys'||k==='restart'){if(k!=='restart')usingCamera=k==='camera';prepare(usingCamera);return}
 if(k==='pause'){if(state==='flight')pause();else if(state==='paused')fly();else if(state==='ready')home();return}
 if(k==='resume'){fly();return}
 if(k==='mode'){
  if(state==='replay')replay.mode={front:'chase',chase:'pov',pov:'front',orbit:'chase'}[replay.mode]
  else{
   mode=mode==='pov'?'chase':'pov'
   if(state==='home')home()
   if(state==='ready')syncHUD()
   if(state==='paused')pause()
  }
  return
 }
 if(k==='switch'){unhook();usingCamera=false;fly();return}
 if(k==='recalibrate'&&web&&(state==='paused'||state==='lost')){
  camera.recalibrate();calibration();return
 }
 if(k==='assist'){
  assist=!assist
  if(state==='calibrate'){camera.setAssist(assist);calibration();return}
  camera.setAssist(assist)
  if(state==='paused'&&!assist){act('recalibrate');return}
 }
 if(k==='coach')coach=!coach
 if(k==='preview')preview=!preview
 if(k==='stable')stable=!stable
 if(k==='quality'){quality={auto:'high',high:'lite',lite:'auto'}[quality];adaptive=false;view.resize(quality)}
 if(k==='record'||k==='personal'){if(record.begin(k==='personal'))fly();return}
 if(state==='paused'){pause();return}
 if(k==='end')finish()
 if(k==='replay')review()
 if(k==='best'){replay.running=false;replay.at=f.bestAt}
 if(k==='prevFrame'||k==='nextFrame'){nextFrame(k==='prevFrame'?-1:1);return}
 if(k==='orbit'){replay.orbit=initialOrbit();orbit();return}
 if(k==='photo'){savePhoto();return}
 if(k==='play'){
  if(replay.at>=history.length-1)replay.at=minTick()
  replay.running=!replay.running
 }
 if(k==='rate')replay.rate=replay.rate===.25?.5:replay.rate===.5?1:.25
 if(k==='clip'){
  const entry=history.findLastIndex(v=>v.s>=1679&&v.s<1680&&!v.reset)
  const idx=entry>=0?entry:f.bestAt
  replay.arch=entry>=0
  replay.from=replay.at=Math.max(0,Math.min(idx-330,history.length-1441))
  replay.running=true;replay.rate=1;replay.cut=true;ui.hidden=true
  if(!record.begin(false)){replay.cut=false;ui.hidden=false}
 }
}
document.addEventListener('click',e=>{
 const k=e.target.closest('[data-do]')?.dataset.do
 if(k)act(k)
 else if(state==='ready'&&!web)fly()
})
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(e.code==='Space'&&e.target.closest?.('button,a')&&document.activeElement?.matches(':focus-visible'))return
 const code=e.code
 if(state==='replay'&&!replay.cut){
  if(code==='ArrowLeft'||code==='ArrowRight'){
   e.preventDefault();nextFrame((code==='ArrowLeft'?-1:1)*(e.shiftKey?12:1));return
  }
  if(code==='KeyO'){act('orbit');return}
 }
 if(e.target.tagName==='INPUT'&&code.startsWith('Arrow'))return
 if(code.startsWith('Arrow')||code==='Space')e.preventDefault()
 keys.add(code)
 if(e.repeat)return
 if(state==='canopy'&&(code==='Escape'||code==='Space')){finish();return}
 if(code==='Escape'){
  if(state==='replay')finish()
  else if(state==='flight'||state==='paused')act('pause')
  else home()
 }else if(code==='KeyC'&&['ready','flight','paused','replay','home'].includes(state))act('mode')
 else if(code==='KeyG'&&opponent&&['ready','flight','home','paused','replay'].includes(state))toggleGhost()
 else if(code==='KeyP'&&state==='replay')act('play')
 else if(code==='KeyP')act('pause')
 else if(code==='Space'){
  if(state==='home')act('keys')
  else if(state==='ready'&&!web)fly()
  else if(state==='replay')act('play')
  else if(state==='paused')fly()
 }else if(state==='flight'){
  if(code==='KeyR'&&!f.reset&&departure===0){retry(f);pass.add(f);toast('Último control · +2 s')}
  if(code==='KeyH'){show=!show;ui.hidden=!show;aside.hidden=!web||!show||!preview}
  if(code==='KeyE'&&!record.active)record.begin(false)
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();touch=null;if(state==='flight')pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='flight')pause()})
window.addEventListener('pagehide',()=>{record.stop();unhook()})
window.addEventListener('resize',()=>view?.resize(adaptive?'lite':quality))
let drag,pinch
const fingers=new Map()
function distance(){
 const [a,b]=fingers.values()
 return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
canvas.addEventListener('pointerdown',e=>{
 if(state!=='replay'||replay.cut)return
 orbit()
 canvas.setPointerCapture(e.pointerId)
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size===2){pinch={start:distance(),radius:replay.orbit.radius};drag=null;return}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:replay.orbit.angle,lift:replay.orbit.lift}
})
canvas.addEventListener('pointermove',e=>{
 if(state!=='replay'||replay.cut||!fingers.has(e.pointerId))return
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size===2&&pinch){
  replay.orbit.radius=clamp(pinch.radius*pinch.start/distance(),2.05,9)
  return
 }
 if(!drag||e.pointerId!==drag.id)return
 replay.orbit.angle=drag.angle-(e.clientX-drag.x)*Math.PI*2/innerWidth
 replay.orbit.lift=clamp(drag.lift+(e.clientY-drag.y)*2.2/innerHeight,-.48,1.41)
})
canvas.addEventListener('lostpointercapture',e=>{
 fingers.delete(e.pointerId);drag=null;pinch=null
})
canvas.addEventListener('wheel',e=>{
 if(state!=='replay'||replay.cut)return
 e.preventDefault();orbit()
 replay.orbit.radius=clamp(replay.orbit.radius*Math.exp(e.deltaY*.001),2.05,9)
},{passive:false})
window.addEventListener('pointerdown',e=>{
 if(state==='flight'&&!web&&!e.target.closest('button'))touch={id:e.pointerId,x:e.clientX,y:e.clientY,turn:0,dive:0}
})
window.addEventListener('pointermove',e=>{
 if(touch&&touch.id===e.pointerId){
  touch.turn=clamp((e.clientX-touch.x)/85,-1,1)
  touch.dive=clamp((touch.y-e.clientY)/90)
 }
})
for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,()=>touch=null)
function read(){
 if(web)return camera.pose.take(performance.now())
 const key=(a,b)=>Number(keys.has(a)||keys.has(b))
 return touch||{turn:key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dive:key('ArrowUp','KeyW')}
}
let lag=0,canopyTime=0
function animate(now){
 requestAnimationFrame(animate)
 const delta=clamp((now-last)/1000,0,.1);last=now
 if(web)camera.pump(now)
 if(state==='canopy'){
  canopyTime+=delta
  view.render(f,'chase',stable,canopyTime)
  if(canopyTime>3.6)finish()
  return
 }
 if(state==='calibrate'){checkCalibration();return}
 if(state==='replay'){updateReplay(delta);record.frame(now);return}
 if(!['flight','ready','lost'].includes(state))return
 const control=read()
 if(state==='ready'&&departure<0){summitTime+=delta;audio.update(posed(),!muted)}
 if(state==='ready'||state==='lost'){
  if(web){
   countdown=control.ready?countdown+delta:0
   if(state==='lost')$('progress').value=countdown
   else if($('#msg small'))$('#msg small').textContent=countdown?'Despegue en '+Math.max(1,Math.ceil((1.45-countdown)*2)):'Mantené el centro'
   if(countdown>1.45)fly()
  }
 }else{
  if(control.lost){lost();return}
  acc+=delta
  while(acc>=dt&&departure<0){
   departure++;acc-=dt
   if(!muted&&departure===-Math.round(free/dt))audio.pushOff()
  }
  while(acc>=dt&&!f.done){
   const old=f.reset
   inputs.push([control.turn,control.dive]);step(f,control);history.push(frame(f));pass.add(f);acc-=dt
   if(f.reset&&!old&&!muted)audio.note(true)
  }
  if(f.done){
   if(!muted)audio.note()
   if(id==='valley'){record.stop();unhook();canopyTime=0;page('canopy');if(!muted)audio.deploy()}
   else finish()
   return
  }
  audio.update(posed(),!muted&&!f.reset)
  lag=delta>.023?lag+1:Math.max(0,lag-1)
  if(quality==='auto'&&!adaptive&&lag>65){adaptive=true;view.resize('lite')}
  syncHUD()
 }
 const ghost=state==='flight'&&departure===0&&show&&duel?atTime(opponent,f.t+f.penalty):null
 view.render(posed(),mode,stable,0,{ghost});record.frame(now)
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='flight')pause();toast('Se interrumpió la imagen 3D.')})
canvas.addEventListener('webglcontextrestored',()=>toast('Imagen recuperada. Podés continuar.'))
home();requestAnimationFrame(animate)
if(location.search.includes('qa=1'))window.__flight={get current(){return {f,view,state,departure,history,inputs,mode,pose:camera.pose,web,stable,quality,replay,opponent,duel}},act,start,step,highlight,frame,dt,prepare,fly,read,finish,
 show(flight,m){view.render(flight,m,stable)}}
