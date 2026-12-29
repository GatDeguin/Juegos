import {session,lineup} from './session.mjs'
import {create,step,dt,tube,ramp,contact} from './surf.mjs'
import {highlights,shots,shotAt} from './director.mjs'
import {wipeout} from './wipeout.mjs'
import {between} from './exposure.js'
import {view} from './view.js'
import {openCamera} from './camera.js'
import {RaisedHands} from '../vision/raised-hands.mjs'
import {sound} from './sound.js'

import {photo,canRecord,record as capture} from './export.js'
let exporting=null
const $=id=>document.getElementById(id)
const canvas=$('world'),main=document.querySelector('main'),video=document.querySelector('video')
const keys=new Set(),touches=new Map()
const read=(key,d)=>{try{return JSON.parse(localStorage.getItem('brava.'+key))??d}catch{return d}}
function save(key,val){try{localStorage.setItem('brava.'+key,JSON.stringify(val))}catch{}}
let film=[]
let fromCam=false,first=0,final=0,cinema=false,cuts=[],replayPOV=false,replaySpeed=1
let game,cam,mode='home',pov=read('pov',false),reduced=read('reduce',matchMedia('(prefers-reduced-motion: reduce)').matches)
let mute=false,short=read('short',false),showCamera=read('preview',true),guides=read('guides',true)
let best=read('best',0),record=false,frame=create(),frames=[],replay=0,playing=false,clean=false
let missingSinceSample=null,staleMs=0,lost=false,hint='',last=0,lag=0,slow=0,perfCount=0,quality=1,trackTime=0
let match=null,active=null,entries=[],count=1,wind=false,profile=read('quality','auto')
let rayTracing=read('rayTracing',true)
let seated=read('seated',false),southpaw=read('southpaw',false),recover=false
const hand=()=>southpaw?'izquierda':'derecha'
const free=()=>southpaw?'derecha':'izquierda'
const duck=()=>seated?'Bajá los hombros':'Bajá la cadera'
const qa=location.hash==='#qa',latencies=[]
const raised=new RaisedHands()
let releaseCamera
const fmt=s=>Math.floor(s).toLocaleString('es-AR')
const score=s=>fmt(s.score)
const logo='<div class="brand">BRAVA</div>'
const icons={
 cam:'<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-3v10l-6-3"/>',
 keys:'<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.1m3.5 0h.1m3.5 0h.1m3.5 0h.1m3.5 0h.1M5 12h.1m3.5 0h.1m3.5 0h.1m3.5 0h.1m3.5 0h.1M8 15.4h8"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 eye:'<path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 wave:'<path d="M1 24C18 24 17 4 38 4C49 4 53 10 55 15C47 10 37 12 37 19C37 22 40 24 45 24H58M12 24C23 23 23 12 34 11M24 24H32" stroke-width="3.8"/>'
}
const icon=k=>'<svg viewBox="0 0 '+(k==='wave'?'60 28':'24 24')+'" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">'+icons[k]+'</svg>'
const btn=(id,html,cls='',label='')=>'<button id="'+id+'" class="'+cls+'" '+(label?'aria-label="'+label+'" title="'+label+'"':'')+'>'+html+'</button>'
const flip=()=>btn('swap','<kbd>C</kbd> '+(pov?'POV':'3.ª persona'),'view','Cambiar cámara')
const options=()=>'<div class="options">'+btn('sound',icon(mute?'mute':'sound'),'glass',mute?'Activar sonido':'Silenciar')+(document.fullscreenEnabled?btn('full',icon('full'),'glass','Pantalla completa'):'')+'</div>'
const back=()=>btn('home','← Inicio','back')
const check=(key,title,on)=>btn(key,(on?'● ':'○ ')+title,'check '+(on?'on':''))
const prefs=()=>'<div class="prefs">'+check('guides','Ayudas',guides)+check('reduce','Movimiento reducido',reduced)+(cam?check('preview','Ver webcam',showCamera)+check('short','Gestos cortos',short)+(mode==='cal'?check('seated','Sentado',seated)+check('southpaw','Zurdo',southpaw):''):'')+'</div>'
const manual=()=>btn('manual',icon('keys')+' Usar teclado o táctil','secondary')
const library='<a class="library" href="'+libraryPath+'">← Biblioteca</a>'
function display(page,html){
 clearTimeout(releaseCamera)
 if(exporting)finishClip(false)
 mode=page;main.dataset.page=page;main.innerHTML=html;main.scrollTop=0
 document.body.dataset.page=page
 video.hidden=!cam||!(page==='cal'||page==='ride'&&showCamera)
 keys.clear();touches.clear();last=performance.now();lag=0
 if(page!=='replay')main.classList.remove('clean')
 if(page!=='ride'&&page!=='replay'&&page!=='spill')sound.silence()
 if(cam&&['pause','fall','result'].includes(page))handsHint()
}
function stopCamera(){
 clearTimeout(releaseCamera);$('bothHands')?.remove();raised.reset()
 cam?.close();cam=null;video.hidden=true
}
function handsHint(){
 const label={pause:'seguir',fall:'reintentar el tramo',cal:'entrar al agua',result:'otra ola'}[mode]
 const target=$(({pause:'resume',fall:'retry',cal:'start',result:'restart'})[mode])
 if(!label||!target)return
 target.insertAdjacentHTML('beforebegin','<div id="bothHands">Levantá las dos manos para '+label+'<meter min="0" max="1" value="0" aria-label="Gesto de continuar"></meter></div>')
}
function setup(){
 count=read('players',1);wind=read('wind',false)
 entries=session(4,read('roster',[{southpaw,seated,short}]),wind).riders
 display('setup',options()+'<section>'+logo+'<div class="caption">Punta Aguja</div><h2>Tu sesión</h2><div class="settings"><label>Surfistas<select id="count"><option>1</option><option>2</option><option>3</option><option>4</option></select></label><label>Mar<select id="wind"><option>Atardecer</option><option>Sudestada</option></select></label><label>Calidad<select id="quality"><option value="auto">Auto</option><option value="eco">Eco</option><option value="high">Alta</option></select></label></div><label class="rays"><input type="checkbox" id="rayTracing">Ray tracing en el agua <small id="rayMode"></small></label><div id="entry"></div><p id="rules"></p>'+btn('begin','Prepararse →','primary')+'</section>'+back())
 function list(){
   $('entry').replaceChildren(lineup(entries.slice(0,count)))
   $('rules').textContent=(wind?'Ráfagas hacia mar abierto. Compensá el viento. ':'')+(count===1?'Una ola de 45 s. Podés reintentar desde la caída.':'Una ola por turno. Una caída vale cero. En empate deciden las líneas perfectas.')
 }
 $('count').value=count;$('count').onchange=()=>{count=+$('count').value;list()}
 $('wind').selectedIndex=+wind;$('wind').onchange=()=>{wind=!!$('wind').selectedIndex;list()}
 function lighting(){
   const eco=profile==='eco'
   $('rayTracing').disabled=eco
   $('rayTracing').checked=rayTracing&&!eco
   $('rayMode').textContent=eco?'Requiere Auto o Alta':profile==='auto'&&rayTracing?'Según rendimiento':''
 }
 $('quality').value=profile;$('quality').onchange=()=>{profile=$('quality').value;save('quality',profile);configure();lighting()}
 $('rayTracing').onchange=()=>{rayTracing=$('rayTracing').checked;save('rayTracing',rayTracing);configure();lighting()}
 lighting()
 list()
}
function configure(){
 quality=profile==='eco'?.7:1;slow=perfCount=0
 game?.quality(quality,rayTracing)
}
function begin(){
 save('roster',entries);save('players',count);save('wind',wind)
 match=session(count,entries,wind);handoff()
}
function handoff(){
 active=match.current;recover=false;stopCamera()
 ;({short,seated,southpaw}=active)
 display('handoff','<section><div class="caption">Ola '+(active.id+1)+' / '+count+' · '+(match.wind?'Sudestada':'Atardecer')+'</div><h2 id="rider"></h2><p>'+(active.cam?'Calibrá tu postura antes de salir.':'Usá el teclado, el mando o los controles táctiles.')+'</p>'+btn(active.cam?'cam':'keyboard',active.cam?'Calibrar webcam →':'Ver controles →','primary')+'</section>'+back())
 $('rider').textContent=active.name
}
function standings(){
 if(!active)return
 match.finish(frame);active=null
 if(match.current){handoff();return}
 const ranked=match.ranking(),top=ranked[0]
 const tied=ranked.filter(p=>p.score===top.score&&p.lines===top.lines)
 display('ranking','<section><div class="caption">Punta Aguja · Clasificación</div><h2 id="winner"></h2><ol id="places"></ol>'+btn('rematch','Revancha →','primary')+btn('setup','Editar sesión','secondary')+'</section>'+back())
 $('winner').textContent=ranked.every(p=>p.failed)?'Sin finalistas':tied.length>1?'Empate':top.name+' gana'
 for(const p of ranked){
   const row=document.createElement('li')
   row.textContent=p.name+' · '+(p.failed?'Caída':fmt(p.score)+' pts · '+p.lines+'/3')
   $('places').append(row)
 }
}
const contest=()=>match&&count>1
const nextTurn=()=>btn('next',active.id+1<count?'Siguiente turno →':'Clasificación →','primary')
function home(){
 match=active=null;short=read('short',false);southpaw=read('southpaw',false);seated=read('seated',false)
 configure()
 recover=false;stopCamera();frames=[];film=[];lost=false
 display('home',options()+'<div class="hero"><div class="caption">'+icon('wave')+' Punta Aguja</div><h1>BRAVA</h1><div class="sub">Surf con webcam</div><div class="stack">'+btn('cam',icon('cam')+'Jugar con webcam <b>→</b>','primary')+btn('keyboard',icon('keys')+' Teclado o táctil','secondary')+btn('setup','Personalizar · 1 a 4 jugadores','custom')+'</div></div>'+library+(best?'<div class="best">Récord local · '+fmt(best)+'</div>':''))
}
function init(){
 if(!game){
   try{game=view(canvas);configure()}catch(error){
     console.error(error)
     display('error','<section>'+logo+'<h2>Falta WebGL 2</h2><p>Activá la aceleración gráfica en Chrome o Edge y volvé a abrir el juego.</p>'+library+'</section>');return false
   }
 }
 return true
}
// Presentar cada etapa antes de entrar en la inicialización síncrona de
// WebGL. El tiempo de shaders y texturas no se cobra al primer intento.
let prepared=qa
async function prepare(next){
 const preview=create()
 preview.board=active?.board||0;preview.wind=!!match?.wind
 display('loading','<section>'+logo+'<h2>Preparando la ola</h2><p id="stage" role="status"></p><progress aria-labelledby="stage" max="3"></progress>'+back()+'</section>')
 const label=$('stage')
 async function stage(n,text){
   label.textContent=n+' / 3 · '+text
   main.querySelector('progress').value=n
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
   return label.isConnected
 }
 if(!await stage(1,'Armando la tabla y el mar')||!init())return
 if(!await stage(2,'Preparando las luces y los reflejos'))return
 try{game.draw(preview,pov,reduced)}catch(error){
   console.error(error)
   display('error','<section>'+logo+'<h2>No pudimos dibujar la ola</h2><p>Probá con calidad Eco en Personalizar.</p>'+btn('setup','Personalizar','primary')+back()+'</section>')
   return
 }
 if(!await stage(3,'Listo para entrar'))return
 prepared=true;next()
}
function guide(){
 stopCamera()
 display('guide',options()+'<section>'+logo+'<h2>Leé la ola</h2><p>Una línea perfecta combina 3 s en el tubo, 1 s de roce continuo y un aéreo con recepción limpia. Tenés tres intentos en 45 s.</p><ul><li><kbd>← →</kbd> Girá para subir o bajar la pared.</li><li><kbd>Espacio</kbd> Agachate para entrar al tubo.</li><li><kbd>M</kbd> Rozá la pared o agarrá la tabla en el aire.</li><li><kbd>C</kbd> Alterná la cámara. <kbd>Esc</kbd> Pausa. Mando · stick, A y X.</li></ul><p>Para un cutback, girá fuerte medio segundo a la izquierda y volvé a la derecha. En la rampa, soltá Espacio y volvé a apretarlo para caer.</p>'+prefs()+btn('start','Entrar al agua →','primary')+'</section>'+back())
}
function cameraError(){
 if(mode==='result'){stopCamera();return}
 if(mode==='ride'||mode==='pause'||mode==='fall'||mode==='spill'||mode==='replay'&&frame.failed)recover=true
 stopCamera()
 display('error','<section>'+logo+'<h2>Sin cámara</h2><p>No pudimos iniciar la webcam. Revisá el permiso de cámara y cerrá otras apps que la estén usando.</p>'+btn('cam','Reintentar','primary')+manual()+'</section>'+back())
}
function remember(k,v){
 if(!active){save(k,v);return}
 active[k]=v;entries[active.id][k]=v;save('roster',entries)
}
function resetPose(){
 cam.pose.reset()
 raised.reset()
 $('bothHands').hidden=true
 Object.assign(cam.pose,{seated,southpaw})
 $('start').disabled=true;main.querySelector('progress').value=0
 main.querySelector('section p').textContent=seated?'Sentate erguido. Mostrá hombros y caderas durante dos segundos.':'Mostrá hombros, caderas y rodillas durante dos segundos.'
 main.querySelector('.foot').textContent=duck()+'. Extendé la '+hand()+' para rozar. Levantá la '+free()+' para cambiar de vista. El video se procesa acá.'
}
function calibrate(){
 if(!prepared)return prepare(calibrate)
 stopCamera();if(!init())return
 display('cal',options()+'<section>'+logo+'<div class="caption">Calibración</div><h2>Buscá tu centro</h2><p>'+(seated?'Sentate erguido. Mostrá hombros y caderas durante dos segundos.':'Separá los pies. Mostrá hombros, caderas y rodillas durante dos segundos.')+'</p><strong id="detect">Iniciando la cámara…</strong><progress max="1" value="0"></progress><div class="meters" id="meters" hidden><span>Giro</span><meter min="-1" max="1" id="lean"></meter><span>Flexión</span><meter id="squat"></meter><span>Mano</span><meter id="arm"></meter></div><p class="foot">'+duck()+'. Extendé la '+hand()+' para rozar. Levantá la '+free()+' para cambiar de vista. El video se procesa acá.</p>'+prefs()+btn('start','Entrar al agua →','primary')+manual()+'</section>'+back())
 $('start').disabled=true
 cam=openCamera(video,(pose,m,flip,points,at)=>{
   const ready=mode!=='cal'||!!pose.base
   const action=ready?({cal:'start',pause:'resume',spill:'skip',fall:'retry',result:'restart'})[mode]:null
   const now=performance.now()
   const live=m&&!pose.recovering&&now-at<=180
   const proceed=ready&&raised.feed(action&&!live?null:points,at,action,now)
   const hint=$('bothHands')
   if(hint){
     hint.hidden=!ready
     hint.querySelector('meter').value=raised.progress
   }
   if(proceed){
     // The held free hand belongs to the menu, not to a camera cut.
     pose.latched=true;pose.hold=null
     if(action==='restart'||action==='start')start()
     else actions[action]()
     return
   }
   if(flip&&!raised.latched&&(mode==='ride'||mode==='replay'&&frame.failed))toggle()
   trackTime=m?pose.at:0
   if(mode!=='cal')return
   const out=pose.read(performance.now())
   $('meters').hidden=!pose.base
   $('lean').value=out.turn;$('squat').value=out.low;$('arm').value=out.reach
   $('start').disabled=!m||!pose.base
   $('detect').textContent=!m?'Entrá en cuadro':!pose.base?'Quedate así…':out.low>.47?'Agachado':out.reach>.55?'Mano extendida':Math.abs(out.turn)>.25?(out.turn>0?'Derecha':'Izquierda'):'Postura detectada'
   main.querySelector('progress').value=pose.progress
 },cameraError)
 handsHint();$('bothHands').hidden=true
 Object.assign(cam.pose,{short,seated,southpaw})
  main.querySelector('.prefs').outerHTML=prefs()
}
const touchPad=()=>'<div class="pad"><div><button data-key="ArrowLeft" aria-label="Izquierda">←</button><button data-key="ArrowRight" aria-label="Derecha">→</button></div><div><button data-key="KeyM">Mano</button><button data-key="Space">Bajar</button></div></div>'
function ride(){
 if(!init())return
 film=frames;staleMs=0;lost=false;record=false;clean=false;hint='';main.classList.remove('clean')
 display('ride','<div class="points"><div><span id="score"></span><i id="chain"></i></div><b id="move"></b><div id="goals" aria-label="Objetivos del tramo"></div></div><div id="time"></div><div id="hint"></div>'+btn('pause',icon('pause'),'glass','Pausa')+flip()+(cam?'':touchPad()))
 main.insertAdjacentHTML('beforeend','<div id="gap" aria-hidden="true" hidden></div>')
 if(cam)video.hidden=!showCamera
 draw();sound.set(!mute)
}
function start(){
 if(!prepared)return prepare(start)
 fromCam=!!cam
 if(recover){recover=false;frame.failed?wipe():ride();return}
 frame=create()
 frame.board=active?.board||0;frame.wind=!!match?.wind
 frames=[{...frame}];ride()
}
function pause(){
 if(mode!=='ride'&&mode!=='pause')return
 display('pause',options()+'<section>'+logo+'<h2>'+(lost?'Volvé al cuadro':'Pausa')+'</h2><p>'+(cam?'Incliná el torso para girar. '+duck()+' para el tubo. Extendé la '+hand()+' para rozar o agarrar la tabla. Levantá la '+free()+' para cambiar de vista.':'Flechas para girar, Espacio para agacharte, M para rozar el agua o agarrar la tabla en el aire.')+'</p>'+btn('resume','Seguir →','primary')+flip()+prefs()+'<div class="links">'+(cam?btn('recal','Recalibrar')+btn('manual','Usar teclado'):'')+(contest()?'':btn('restart','Reiniciar'))+btn('home','Inicio')+'</div></section>')
}
function plunge(){
 if(contest())stopCamera()
 film=wipeout(frames);replay=frame.tick;final=film.length-1
 display('spill',flip()+btn('skip','Omitir →','glass'))
 draw()
}
function leaveReplay(){frame.failed?wipe():result()}
function wipe(){
 if(contest())stopCamera()
 display('fall','<section><div class="caption">Caída</div><h2>'+frame.failed+'</h2><p>'+(frame.failed.includes('labio')?'Agachate antes del cierre o girá a la izquierda para pasar por afuera.':frame.failed.includes('dura')?'Flexioná las piernas y centrá el peso antes de tocar el agua.':'Volvé hacia la derecha antes de alejarte de la pared.')+'</p>'+(contest()?nextTurn():btn('retry','Reintentar tramo →','primary'))+btn('again','Ver caída','secondary')+btn('home','Inicio','secondary')+'</section>')
}
function retry(){
 if(contest()){standings();return}
 let tick=Math.max(0,frame.tick-180)
 while(tick>0&&(frames[tick].air||tube(tick/60)>.12))tick--
 frame={...frames[tick],chain:1,inside:0};frames.length=tick+1
 frames[tick]={...frame};ride()
}
function result(){
 if(contest())stopCamera()
 if(Math.floor(frame.score)>best){best=Math.floor(frame.score);save('best',best);record=true}
 display('result','<section><div class="caption">'+(record?'Nuevo récord':'Fin de la ola')+'</div><h2>'+score(frame)+' pts</h2><p class="summary">Líneas perfectas <b>'+frame.lines+' / 3</b><br>Tubos de 3 s <b>'+frame.tubes+'</b> · Roces de 1 s <b>'+frame.drags+'</b> · Aéreos <b>'+frame.landed+'</b> · Cutbacks <b>'+frame.cuts+'</b> · Grabs <b>'+frame.grabs+'</b><br>Mejor tubo <b>'+frame.best.toFixed(1).replace('.',',')+' s</b> · Mejor roce <b>'+(frame.longest/60).toFixed(1).replace('.',',')+' s</b><br>Récord local <b>'+fmt(best)+'</b></p>'+btn('best','Mejores 8 s →','primary')+btn('replay','Repetición completa','secondary')+(contest()?nextTurn():btn('restart',fromCam?'Otra ola con webcam':'Otra ola','secondary'))+btn('home','Inicio','secondary')+'</section>')
 if(cam)releaseCamera=setTimeout(stopCamera,30000)
}
function repeat(highlight=false){
 if(mode==='result')stopCamera()
 const range=frame.failed?{first:Math.max(0,frame.tick-90),final:film.length-1}:highlight?highlights(film):{first:0,final:film.length-1}
 first=range.first;final=range.final
 cinema=highlight&&!reduced;cuts=shots(film,first,final);replayPOV=pov;replaySpeed=1
 replay=first;playing=true;clean=false
 display('replay','<div class="replaybar">'+btn('play','Pausa')+'<input type="range" id="seek" aria-label="Recorrer repetición" min="'+first+'" max="'+final+'" value="'+first+'">'+flip()+btn('director','Cine','', 'Alternar montaje automático')+btn('rate','1×','', 'Cambiar velocidad')+btn('photo','Foto','', 'Guardar foto sin controles')+(highlight&&canRecord?btn('clip','Guardar 8 s'):'')+btn('clean',icon('eye'),'','Ocultar controles')+btn('exit','Salir')+'</div>')
 if(frame.failed)$('director').hidden=true
 sound.set(!mute);draw()
}
function finishClip(save){
 const stop=exporting
 exporting=null
 stop?.(save)
 main.classList.remove('saving')
 if($('clip'))$('clip').textContent='Guardar 8 s'
}
function clip(){
 if(exporting){finishClip(false);return}
 if(mode!=='replay'||final-first!==480)return
 replay=first;playing=true;replaySpeed=1;$('rate').textContent='1×';last=performance.now();lag=0
 $('play').textContent='Pausa'
 sound.set(!mute)
 draw()
 exporting=capture(canvas,()=>{
   finishClip(false)
   if($('clip'))$('clip').textContent='Reintentar'
 },()=>sound.track())
 if(exporting){
   main.classList.add('saving')
   $('clip').textContent='Cancelar'
 }
}
function reelView(){return cinema?shotAt(film[replay],cuts).pov:replayPOV}
function toggle(){
 if(mode==='replay'){
   replayPOV=!reelView();cinema=false;draw();return
 }
 pov=!pov;save('pov',pov)
 if($('swap'))$('swap').innerHTML='<kbd>C</kbd> '+(pov?'POV':'3.ª persona')
 draw()
}
function coaching(s){
 const cycle=s.t%13
 if(cam&&performance.now()-cam.pose.at>430)return 'Volvé al cuadro'
 if(!guides)return ''
 if(s.cutStart>=0&&s.cutX-s.x>.3)return 'Volvé fuerte a la derecha'
 if(s.cutPower>.1)return 'Cutback  ·  Impulso extra'
 if(s.t<3.3)return cam?'Incliná los hombros para girar':'←  →   Girá para tomar velocidad'
 const pad=!cam&&matchMedia('(pointer:coarse),(max-width:800px)').matches
 if(s.air>.06){
   if(s.up<-.85)return 'Flexioná para aterrizar'
   if(s.held)return 'Grab  ·  Ahora flexioná'
   return cam?'Extendé la '+hand()+' para el grab':pad?'Mantené Mano para el grab':'M  ·  Agarrá la tabla'
 }
 if(s.inside){
   if(s.touch)return s.streak>=60?'Roce logrado · Seguí agachado':'Roce · Mantené un segundo'
   const gap=contact(s).gap
   if(gap>.55*(1-s.reach)||s.reach>.96&&gap>0){
     const distance=s.reach>.75?' · Faltan '+Math.max(1,Math.ceil(gap*20)*5)+' cm':''
     return '→ Girá hacia la pared'+distance
   }
   return cam?'Extendé la '+hand():pad?'Mantené Mano':'M  ·  Rozá la pared'
 }
 if(cycle>4.9&&cycle<7.33)return cam?duck():pad?'Mantené Bajar':'Espacio  ·  Agachate'
 if(s.t>12&&s.t<41&&(cycle>12.15||cycle<1.31))return 'Agachate para tomar impulso'
 if(s.t>16.38&&s.t<17.93&&s.cuts===0&&!s.air)return 'Cutback · Izquierda fuerte y volvé'
 if(s.t>41.9&&s.lines===3)return 'Tres líneas perfectas'
 if(ramp(s.t)>.45&&!s.air&&s.low>.45&&cycle<2.1)return s.x<-.22?'Subí a la derecha':cam?(seated?'Enderezate':'Estirá las piernas'):pad?'Soltá Bajar':'Soltá Espacio'
 return ''
}
function draw(){
 if(!game)return
 const falling=mode==='spill'
 const s=mode==='replay'||falling?film[replay]:mode==='fall'?film.at(-1):frame
 const inReplay=mode==='replay'
 const current=inReplay?reelView():pov
 const pose=(falling||inReplay&&playing)&&replay<final?between(s,film[replay+1],lag/dt):s
 game.draw(pose,current,reduced,inReplay&&cinema)
 if(inReplay){
   const label=current?'POV':'3.ª persona'
   if($('swap').dataset.view!==label){
     $('swap').dataset.view=label;$('swap').innerHTML='<kbd>C</kbd> '+label
   }
   $('director').setAttribute('aria-pressed',String(cinema))
 }
 if(mode==='ride'){
   if(qa&&trackTime){latencies.push(performance.now()-trackTime);trackTime=0}
   $('score').textContent=score(s)
   $('chain').textContent='×'+s.chain
   const brushing=s.touch?' · Roce '+(Math.floor(s.streak/6)/10).toFixed(1)+' s':''
   $('move').classList.toggle('brush',s.touch)
   const gap=$('gap')
   gap.hidden=!(guides&&s.inside&&s.reach>.65&&!s.touch&&s.near>.05)
   if(!gap.hidden){
     const [a,b]=game.projectGap(s)
     const w=canvas.clientWidth/2,h=canvas.clientHeight/2
     const dx=(b.x-a.x)*w,dy=(a.y-b.y)*h
     gap.hidden=Math.max(Math.abs(a.x),Math.abs(a.y),Math.abs(a.z))>=1
     gap.style.width=Math.hypot(dx,dy)+'px'
     gap.style.transform='translate('+(1+a.x)*w+'px,'+(1-a.y)*h+'px) rotate('+Math.atan2(dy,dx)+'rad)'
   }
   $('move').textContent=s.air?(s.held?'Grab · ':'Aéreo · ')+s.air.toFixed(1)+' m':s.inside?'Tubo '+s.inside.toFixed(1)+' s'+brushing:s.t<s.until?s.label:Math.round(3.6*s.speed)+' km/h'
   $('time').textContent='0:'+String(Math.ceil(45-s.t)).padStart(2,'0')
   const goals=$('goals'),stamp=s.set+'-'+s.goals
   if(goals.dataset.value!==stamp){
     goals.dataset.value=stamp
     goals.innerHTML='<strong>Serie '+s.set+'/3</strong>'+['Tubo','Roce','Aéreo'].map((name,i)=>'<em class="'+(s.goals&(1<<i)?'won':'')+'">'+(s.goals&(1<<i)?'✓ ':'')+name+'</em>').join('')
     goals.hidden=!guides
   }
   showHint(s)
 }else if(mode==='replay')$('seek').value=replay
 if(falling||mode==='ride'||mode==='replay'&&playing)sound.update(s,current)
}
function showHint(s){
 const text=coaching(s)
 if(text!==hint){hint=text;$('hint').textContent=text}
}
function input(){
 if(cam)return cam.pose.read(performance.now())
 const pad=navigator.getGamepads?.()?.find(g=>g?.mapping==='standard')
 if(pad){
   const axis=pad.axes[0],turn=Math.abs(axis)>.15?Math.sign(axis)*(Math.abs(axis)-.15)/.85:0
   const low=+pad.buttons[0].pressed,reach=+pad.buttons[2].pressed
   if(turn||low||reach)return {turn,low,reach}
 }
 const down=k=>+(keys.has(k)||[...touches.values()].includes(k))
 return {turn:down('ArrowRight')-down('ArrowLeft'),low:down('Space'),reach:down('KeyM')}
}
function advance(control){
 step(frame,control,game.brush);frames.push({...frame})
 if(frame.failed)plunge()
 else if(frame.done){draw();result()}
}
function loop(now){
 requestAnimationFrame(loop)
 const elapsed=Math.max(0,now-last);last=now
 if(mode==='spill'){
   lag+=Math.min(.1,elapsed/1000)
   while(lag>=dt&&replay<final){lag-=dt;replay++}
   draw()
   if(replay===final)wipe()
   return
 }
 if(mode!=='ride'&&mode!=='replay')return
 if(mode==='replay'&&!playing)return
 const control=input()
 // Freeze before neutral input can release a charged jump. Count time with missing
 // samples only while rendering, so a single long browser stall cannot trigger a pause.
 if(mode==='ride'&&control.stale){
   // A recovering camera can deliver valid poses at irregular intervals.
   // Count only a continuous absence and leave the frozen frame on screen
   // so the tracker does not compete with identical WebGL draws.
   if(missingSinceSample!==cam.pose.at){
     missingSinceSample=cam.pose.at;staleMs=0
   }
   staleMs+=Math.min(elapsed,100);lag=0
   if(control.lost&&staleMs>=800){lost=true;pause()}
   else showHint(frame)
   return
 }
 missingSinceSample=null;staleMs=0
 lag+=Math.min(.1,elapsed/1000)*(mode==='replay'?replaySpeed:1)
 while(lag>=dt){
   lag-=dt
   if(mode==='ride'){
     advance(control)
     if(mode!=='ride')return
   }else if(replay<final)replay++
   else{if(exporting)finishClip(true);playing=false;$('play').textContent='Repetir';sound.silence();break}
 }
 draw()
 if(!qa&&profile==='auto'&&mode==='ride'){
   slow+=+(elapsed>24)
   if(++perfCount>=120){
     if(slow>30&&quality>.63){quality-=.15;game.quality(quality)}
     slow=perfCount=0
   }
 }
}
const actions={
 setup,begin,next:standings,rematch(){match=session(count,match.riders,match.wind);handoff()},
 home,keyboard:guide,cam:calibrate,recal(){recover=true;calibrate()},
 seated(){seated=!seated;remember('seated',seated);resetPose()},
 southpaw(){southpaw=!southpaw;remember('southpaw',southpaw);resetPose()},start,retry,replay:repeat,exit:leaveReplay,again:repeat,skip:wipe,
 restart(){if(mode==='result'&&fromCam)calibrate();else start()},
 best(){repeat(true)},
 resume(){if(cam&&cam.pose.read(performance.now()).lost){lost=true;pause()}else ride()},
 manual(){const resume=mode==='pause';fromCam=false;stopCamera();resume?ride():guide()},
 pause,swap:toggle,clip,
 director(){replayPOV=reelView();cinema=!cinema;draw()},
 rate(){if(exporting)return;replaySpeed=replaySpeed===1?.5:1;$('rate').textContent=replaySpeed===1?'1×':'0,5×'},
 photo(){draw();photo(canvas,replay,reelView())},
 play(){if(exporting)return;if(replay>=final)replay=first;playing=!playing;$('play').textContent=playing?'Pausa':'Seguir';if(playing)sound.set(!mute);else sound.silence()},
 clean(){if(exporting)return;clean=!clean;main.classList.toggle('clean',clean)},
 full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})},
 sound(){mute=!mute;$('sound').innerHTML=icon(mute?'mute':'sound');$('sound').title=mute?'Activar sonido':'Silenciar';$('sound').setAttribute('aria-label',$('sound').title);sound.set(!mute);if(mute)sound.silence()},
 guides(){guides=!guides;save('guides',guides)},
 reduce(){reduced=!reduced;save('reduce',reduced)},
 preview(){showCamera=!showCamera;save('preview',showCamera)},
 short(){short=!short;remember('short',short);if(cam)cam.pose.short=short}
}
main.addEventListener('click',e=>{
 if(clean&&mode==='replay'){actions.clean();return}
 const id=e.target.closest('button')?.id
 if(!id)return
 actions[id]?.()
 if(['guides','reduce','preview','short','seated','southpaw'].includes(id))main.querySelector('.prefs').outerHTML=prefs()
})
main.addEventListener('input',e=>{if(e.target.id==='seek'&&!exporting){replay=+e.target.value;lag=0;draw()}})
main.addEventListener('pointerdown',e=>{
 const key=e.target.dataset.key
 if(key){e.target.setPointerCapture(e.pointerId);touches.set(e.pointerId,key)}
})
for(const ev of ['pointercancel','pointerup','lostpointercapture'])main.addEventListener(ev,e=>touches.delete(e.pointerId))
addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return
 const k=e.code
 if(k==='Escape'&&!e.repeat){
   if(mode==='replay'){if(clean)actions.clean();else leaveReplay()}
   else if(mode==='spill')wipe()
   else if(mode==='pause')actions.resume()
   else if(mode==='ride')pause()
   else home()
   return
 }
 if(k==='KeyC'&&!e.repeat&&$('swap'))toggle()
 if(mode==='ride'&&['ArrowRight','ArrowLeft','KeyM','Space'].includes(k)){e.preventDefault();keys.add(k)}
 if(mode==='replay'&&k==='Space'&&!e.repeat){e.preventDefault();actions.play()}
 if(mode==='replay'&&k==='KeyH'&&!e.repeat)actions.clean()
 if(k==='Enter'&&!e.repeat&&document.activeElement===document.body){
   if(mode==='fall')retry()
   else if(mode==='guide'||mode==='cal'&&!$('start').disabled)start()
 }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{if(exporting)finishClip(false);keys.clear();touches.clear();if(mode==='ride')pause()})
addEventListener('pagehide',()=>{if(exporting)finishClip(false);stopCamera()})
addEventListener('resize',()=>{
 if(exporting)finishClip(false)
 if(!game)return
 // Resizing clears WebGL. Repaint still frames only after updating the canvas.
 game.resize()
 if(['pause','fall','result','replay','spill'].includes(mode)||mode==='ride'&&staleMs>0)draw()
})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='ride')pause()})
canvas.addEventListener('webglcontextrestored',()=>{if(game)draw()})
home()
if(qa&&init())window.brava={
 between,expose:(a,b,p,c=false)=>game.expose(a,b,p,c),
 draw:(s,p,c=false)=>game.draw(s,p,false,c),get state(){return frame},get mode(){return mode},get pov(){return pov},
 get history(){return frames},get film(){return film},get pose(){return cam?.pose},latencies,
 advance,paint:draw
}
requestAnimationFrame(loop)
