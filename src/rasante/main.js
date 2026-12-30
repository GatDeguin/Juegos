import {crossing,signText} from './signals.mjs'
import {SplitScreen} from './split-screen.mjs'
import {daily,challenge,cutFloor} from './variants.mjs'
import {labMenu,trialCue,resultFor} from './fieldbook.js'
import {approachStep,launchCanopy,landingFrame} from './landing.mjs'
import {trackHeight,lakeLevel} from './flight.mjs'
import {moonlight} from './luna.js'
import {Lines,logbook,statusOf,mission,advice,warning,presets,segment,whole,low} from './lines.mjs'
import {lodge,ghostName,drills,meters} from './lodge.js'
import {team,nickname,sessionBook,exportFlight,importFlight,maxBytes,palette} from './league.mjs'
import {cupBook,sections,tasks,secrets,lesson,examples} from './course.mjs'
import {pilots,personalStorage} from './turns.mjs'
import {challenges,ribbons,goals} from './precision.mjs'
import {newCanopy,steer,finalTick,sailSample,underCanopy} from './parachute.mjs'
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
const lastTick=()=>history.length-1+(replay.cut?0:Math.max(0,canopyFrames.length-1))
const playback=()=>{
 const i=replay.at-history.length+1
 if(i>0&&canopyFrames.length){
  const brake=sailSample(canopyFrames,i)
  return {...underCanopy(f,i*dt,brake),brake}
 }
 return replay.at<0?summit(history[0],replay.at):replaySample(history,replay.at)
}
const $=s=>document.querySelector(s)
const canvas=$('#world'),main=$('main'),ui=$('#ui'),aside=$('aside')
const flag='<i class="flag"></i>'
const mark='<svg viewBox="0 0 78 40" width="42" height="24" fill="currentColor"><path d="M0 1h26l13 18L52 1h26L39 39Z"/><path d="M1 12l18 2 8 10zm76 0-18 2-8 10z"/></svg>'
const ico=key=>`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${{cam:'M2 7h13v11H2zM15 10l7-4v13l-7-4z',key:'M1 5h22v14H1zM4 9h2m2 0h2m2 0h2m2 0h3M4 12h2m2 0h2m2 0h2m2 0h3M7 15h10',pause:'M8 4v16M16 4v16',vol:'M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8m3-11q7 7 0 14',full:'M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6',play:'M6 4v16l14-8z',arrow:'M2 12h19m-7-7 7 7-7 7'}[key]}"/></svg>`
const keys=new Set(),audio=air()
let storage
try{storage=localStorage}catch{}
storage=sessionBook(storage)
let book,chains,cup,lines,bookState,goal={},targetLine='',category='time',guest=null,lessonRun=null
let signalState={last:-1}
let touchMode=false,difficulty=1,comfort=matchMedia('(prefers-reduced-motion: reduce)').matches
let tandem=null,trial=null,autoLanding=false,codeDay=daily(),canvasFocus=false
let wide=false,angle=0,celebrate=true,breath=false,eyes=false
let previewPose=0,previewAngle=.73,previewTilt=.69,previewActive=false
let seats=[],duelType='duel',objective='',inCup=false,portrait=false,previousCalibration=null
let highlightType='best',sensitivity=1,manualGaze={yaw:0,pitch:0,x:0,y:0,depth:0}
const slots=()=>Array.from({length:2},(_,i)=>{const dye=(selected+i)%pilots.length;return {name:pilots[dye].name,dye}})
const config=()=>trial?.version||'classic'
const currentGuest=()=>guest?.id===id&&guest.config===config()
function loadOpponent(){
 if(category==='guest'){
  if(currentGuest())return guest
  category='time'
 }
 if(category==='chain'){
  const ahead=chains.get(id)
  if(ahead)return ahead
  category='time'
 }
 return races.get(id)
}
const cleanId=id=>id==='ice'||id==='valley'
function goalFor(){
 if(match)return match.objective?mission({},0,match.objective):{text:match.kind==='coop'?'Sumen metros':'Mejor racha'}
 if(trial)return {text:trial.key==='today'?'Código '+trial.code+' · '+trial.line:trial.name,line:trial.line}
 if(inCup)return {text:tasks[id]||'Final · completá los 4 km sin chocar'}
 if(drills[id])return {text:drills[id]}
 return mission(book.read(),scores.load(id).distance,targetLine)
}
let badges,scores,races,match,selected=0
function profile(){
 const bucket=trial?personalStorage(storage,config()):storage
 const slot=personalStorage(bucket,match?(match.kind==='duel'?seats[match.index].dye:'seat-'+match.index):null)
 badges=challenges(slot);scores=records(slot);races=ghosts(slot);chains=ghosts(slot,'chain');book=logbook(slot,id);cup=cupBook(storage)
}
let opponent,duel=true
const diffText=value=>Math.abs(value)<.005?'0,00 s':(value<0?'−':'+')+Math.abs(value).toFixed(2).replace('.',',')+' s'
function toggleGhost(){
 duel=!duel
 if(state==='paused')pause()
 else if(state==='home')home()
 else if(state==='replay'&&$('[data-do=ghost]'))$('[data-do=ghost]').textContent=duel?'Fantasma activo':'Fantasma apagado'
}
let pass,coach=true,cueDelay=0
let state='home',mode='chase',id='ice',f,view,loading,web=false,stable=false,assist=false,show=true,preview=true,muted=false,quality='auto',timer,session=0
let countdown=0,last=0,acc=0,history=[],inputs=[],replay={at:0},recap,adaptive=false
let raysWanted=true
const toast=text=>{const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3250)}
const record=recorder(canvas,msg=>{
 toast(msg)
 if(!record.href)return
 main.querySelector('.download')?.remove()
 if(state==='paused')main.querySelector('[data-do=resume]').insertAdjacentHTML('beforebegin',downloads())
 if(state==='finish')main.querySelector('.footButtons').insertAdjacentHTML('beforeend',downloads())
},()=>muted?null:audio.recording())
const camera=tracker(msg=>{
 const active=ending()||state==='flight'||state==='lost'||state==='paused'||state==='calibrate'&&hasStarted()
 unhook()
 usingCamera=false;touchMode=matchMedia('(pointer:coarse)').matches
 previousCalibration=null
 // In-flight failures keep the simulation paused. During loading prepare()
 // will finish the same route in manual mode once the view is ready.
 if(active)pause()
 else if(state==='ready'||state==='calibrate')ready()
 toast(msg+' Podés seguir con teclado o táctil.')
})
const km=v=>Math.round(v*3.6)
const btn=(key,label,kind='',icon='')=>`<button data-do="${key}" class="${kind}"${key==='full'||key==='sound'?' aria-label="'+label+'"':''}>${icon?ico(icon):''}<span>${label}</span>${kind==='primary'?ico('arrow'):''}</button>`
const brand=()=>`<a class="brand" href="${libraryPath}">${mark} Arcade en casa</a>`
const screens=lodge({btn,mark,brand,opts:()=>opts()})
const opts=()=>`<div class="opts">${btn('sound',muted?'Sonido apagado':'Sonido activo','mini','vol')}${btn('full','Pantalla completa','mini fit','full')}</div>`
const downloads=()=>record.href?`<a class="download" href="${record.href}" download="Rasante.webm">Descargar clip ↓</a>`:''
function setVertical(on){
 if(!view||canvas.dataset.portrait===String(on))return
 canvas.dataset.portrait=String(on);view.resize(adaptive?'lite':quality)
}
const decorations=()=>cup.read().secrets.map((found,i)=>+(found&&storage.getItem('rasante-trim-'+i)!=='off'))
function updateView(){view?.configure({wide,angle,eyes,decor:decorations(),comfort,gates:difficulty===2||!!goal.line||inCup,focus:goal.line||'',difficulty})}
function unhook(){record.stop();camera.stop();web=false;aside.hidden=true}
function page(name,html=''){
 if(name!=='split'&&tandem){tandem=null;view?.resize(adaptive?'lite':quality)}
 if(name!=='replay'&&canvas.dataset.portrait==='true')setVertical(false)
 state=name;delete main.dataset.screen;main.className=name;main.innerHTML=html;main.scrollTop=0;document.body.dataset.state=name
 ui.hidden=!['flight','ready','replay'].includes(name)
 aside.hidden=!web||!(name==='calibrate'||preview&&show&&(name==='flight'||name==='ready'))
 if(name!=='flight'&&name!=='canopy')touch=null
 if(name!=='flight'&&name!=='pull'&&name!=='canopy')audio.silence()
}
function home(){
 match=null;trial=null;previousCalibration=null;inCup=false;targetLine='';lessonRun=null
 if(!cleanId(id))id='ice'
 profile()
 const best=scores.load(id)
 opponent=loadOpponent()
 session++;unhook();history=[];inputs=[];keys.clear()
 page('home',screens.home({id,best,opponent,category,night:moonlight.value,mode,duel,pilot:selected,book:book.read(),goal:goalFor(),persistent:storage.available,level:difficulty}))
}
function sheet(title,contents,back='home'){
 page('help',`<div class="sheet lounge"><div class="tag">${flag} RASANTE · PATAGONIA</div><h2>${title}</h2>${contents}${btn(back,'Volver','plain')}</div>`)
}
function settings(){
 const choice=(k,label,on)=>`<button data-do="${k}" aria-pressed="${on}">${label}</button>`
 sheet('Ajustes',`<div class="levels">${presets.map((p,k)=>choice('level'+k,p,difficulty===k)).join('')}</div>
 <p class="hint">${['Horizonte fijo y avisos anticipados.','Guía de inercia y desafíos clásicos.','Puertas de precisión y menos indicaciones.'][difficulty]} Misma física y marcas.</p>
 <div class="settings">
 ${choice('comfort',comfort?'Movimiento reducido':'Reducir movimiento',comfort)}${choice('stable',stable?'Horizonte fijo':'Horizonte libre',stable)}
 ${choice('eyes',eyes?'POV · ojos del piloto':'POV · cámara de acción',eyes)}${choice('wide',wide?'Seguimiento amplio':'Seguimiento cercano',wide)}${choice('fov','Gran angular · '+(angle?'sí':'no'),!!angle)}
 ${choice('assist',assist?'Solo hombros':'Brazos y hombros',assist)}${choice('look',tracking?'Mirada activa':'Mirada fija',tracking)}
 ${btn('gain','Sensibilidad · '+Math.round(sensitivity*100)+' %')}${choice('preview',preview?'Vista previa activa':'Vista previa oculta',preview)}
 ${btn('mode',label(mode))}${btn('moon',moonlight.value?'Luna llena':'Atardecer')}
 ${choice('breath','Respiración en casco',breath)}${choice('celebrate','Festejo breve',celebrate)}
 ${btn('quality','Calidad · '+({auto:'Auto',high:'Alta',lite:'Baja'})[quality])}${choice('coach',coach?'Guía activa':'Guía apagada',coach)}
 </div><p class="hint">Podés volar sentado. En Solo hombros girás con el torso y podés picar con ↑ o el botón táctil. Movimiento reducido fija el horizonte, quita el balanceo y limita el desenfoque. En POV, elegí cámara de acción o la vista desde los ojos. Con J y L mirás a los lados, con K hacia abajo e I vuelve al centro.</p>`)
 main.dataset.screen='settings'
}
function explore(){
 unhook();match=null;trial=null;inCup=false;targetLine=''
 if(!cleanId(id))id='ice'
 profile()
 page('help',screens.explore(logbook(storage,'ice').read(),guest,id))
}
const returnFromRivals=()=>trial||inCup||!cleanId(id)||targetLine?preflight():home()
function rivals(){
 const time=races.get(id),dist=chains.get(id)
 sheet('Fantasmas',`<p>${routes[id].name} · Elegí una referencia. La diferencia compara el tiempo en el mismo lugar del recorrido.</p>
 ${time?btn('refTime','Mejor tiempo · '+clock(time.time),'secondary'):''}
 ${dist?btn('refChain','Mejor racha · '+whole(dist.chain)+' m','secondary'):''}
 ${currentGuest()?btn('refGuest','Invitado · '+clock(guest.time),'secondary'):''}
 ${btn('import','Importar rival','primary')}<input type="file" accept=".json,application/json" hidden id="traceFile">
 <p class="hint">Exportá tu rival al terminar un vuelo limpio. El archivo lleva solo movimientos del traje. Se recalcula sin tocar tus marcas y se descarta al cerrar.</p>`,'backRivals')
 $('#traceFile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  const expected=id
  try{
   if(file.size>maxBytes)throw Error()
   const text=await file.text()
   if(id!==expected||!$('#traceFile'))return
   guest={...importFlight(text,id,config(),key=>start(key,trial)),id,config:config()}
   category='guest';duel=true;returnFromRivals();toast('Rival verificado · '+clock(guest.time))
  }catch{toast('Archivo incompatible. Elegí un vuelo limpio del mismo recorrido.');e.target.value=''}
 }
}
function course(){
 unhook();inCup=true;match=null
 const v=cup.read(),open=sections.every(k=>v[k]),unlocks=v.secrets.filter(Boolean).length
 sheet('Copa patagónica',`<p>Completá cada misión sin reinicios para abrir el descenso final. Se guarda la mejor marca de cada etapa.</p>
 <div class="linesMenu">${sections.map((k,i)=>btn('stage'+k,(v[k]?'◆ ':'')+routes[k].name+' <small>'+tasks[k]+(v[k]?' · '+v[k].score+' pts':'')+'</small>','secondary')).join('')}
 ${open?btn('stagevalley','Final · 4 km'+(v.final?' · '+v.final+' pts':''),'primary'):'<p class="hint">Final bloqueada · '+sections.filter(k=>v[k]).length+' / 3</p>'}</div>
 <h3>Huellas ocultas · ${unlocks} / 3</h3>${sections.map((k,i)=>'<p>'+(v.secrets[i]?'◆ '+secrets[k]:'◇ '+['Buscá la cornisa de La Aguja.','Mirate en el espejo.','Otra salida en el bosque.'][i])+'</p>').join('')}
 <p class="hint">${unlocks?'Desbloqueaste detalles para el casco y el traje.':'Encontrá una huella para personalizar tu traje.'}</p>${btn('pilots','Vestuario','secondary')}`,'explore')
}
function school(){
 sheet('Tres intentos',`<p>Repeticiones de entrenamiento a velocidad real. Mirá el control y el efecto que produce.</p><h3>Giro</h3>
  ${Object.entries(examples).map(([k,[label]])=>(k==='high'?'<h3>Picada</h3>':'')+btn('demo'+k,label,'secondary')).join('')}`,'explore')
}
async function demonstrate(name){
 const token=++session
 unhook()
 page('loading','<div class="tag">Preparando ejercicio</div>')
 try{await loadView()}catch{home();toast('No se pudo iniciar el 3D.');return}
 if(session!==token)return
 lessonRun={...lesson(name),at:0}
 const {title,caption}=lessonRun
 page('lesson',`<div class="example"><div class="tag">Repetición · ${title}</div><strong id="demoInput"></strong><p>${caption}</p><div class="footButtons">${btn('demo'+name,'Repetir','plain')}${btn('train'+(examples[name][2]===1480?'turn':'dive'),'Probar','plain')}${btn('examples','Volver','plain')}</div></div>`)
 view.suit(pilots[selected].suit)
 last=performance.now()
}
function showLesson(delta){
 const r=lessonRun
 if(!r||r.ended)return
 r.at=Math.min(r.frames.length-1,r.at+delta/dt)
 const a=r.frames[Math.floor(r.at)]
 view.render(a,'chase',true)
 $('#demoInput').textContent=a.reset?'Impacto · '+a.hit.part:(a.turn?'Giro →':a.dive?'↑ Picada':'Planeo')+' · '+meters(a.gap)+' de paso'
 if(!muted){if(a.reset&&!r.hit){audio.note(true,a);r.hit=true}audio.update(a,!a.reset)}
 if(r.at===r.frames.length-1){r.ended=true;audio.silence()}
}
function beginDuel(variant=false){
 if(!variant)trial=null
 unhook();seats=slots();duelType='duel';objective=trial?.line||'';inCup=false;id=trial?.id||'ice';targetLine=''
 match=team(seats,duelType,objective);exchange()
}
function family(){
 match=null;inCup=false;id='ice';targetLine=''
 if(!seats.length)seats=slots()
 page('help',screens.family(seats,duelType,objective))
 main.dataset.screen='family'
}
function rememberSeats(){
 main.querySelectorAll('[data-seat]').forEach((input,i)=>seats[i].name=nickname(input.value,i))
}
function wardrobe(){
 const pilot=pilots[selected],second=pilots[(selected+1)%pilots.length]
 const earned=cup.read().secrets,wear=decorations(),title=['Planeo','Giro','Picada','Apertura'][previewPose]
 const decor=['Casco · Aguja','Parche · Hielo','Ribete · Lengas']
 const wearButtons=earned.some(Boolean)?'<div class="dress">'+decor.map((label,i)=>earned[i]?btn('trim'+i,(wear[i]?'◆ ':'◇ ')+label,'plain'):'').join('')+'</div>':'<p class="hint">Desbloqueá detalles en la copa patagónica.</p>'
 const turntable=previewActive?`<div class="turntable"><input type="range" min="-314" max="314" value="${Math.round(Math.atan2(Math.sin(previewAngle),Math.cos(previewAngle))*100)}" id="suitAngle" aria-label="Girar piloto"><input type="range" min="-151" max="151" value="${Math.round(previewTilt*100)}" id="suitTilt" aria-label="Altura de cámara"><div class="footButtons">${btn('suitPose',title,'plain')}${btn('suitBack','Girar 180°','plain')}</div></div>`:''
 page(previewActive?'fitting':'help',`<div class="sheet lounge"><div class="tag">${flag} ${routes[id].name}</div>
 <h2>Pilotos</h2><p>Elegí tu traje para volar en solitario o para el primer turno.</p>
 <div class="swatches">${pilots.map((p,i)=>`<button data-do="color${i}" aria-pressed="${selected===i}" style="--dye:${p.color}"><i></i>${p.name}</button>`).join('')}</div>
 ${wearButtons}
 ${btn('suitView',previewActive?'Cerrar vista 3D':'Ver traje en 3D','secondary')}
 ${inCup?btn('cup','Volver a la copa','secondary'):''}
 ${btn('home','Usar traje · '+pilot.name,'secondary')}
 <h3>Duelo local</h3>
 <p>Un vuelo por persona. Sumás un punto por metro de tu mejor racha bajo 2 m. Cada reinicio resta 30 puntos. Desempata el mejor tiempo.</p>
 ${btn('pair',pilot.name+' vs. '+second.name,'primary','play')}${btn('home','Menú','plain')}</div>${turntable}`)
 if(previewActive){
  const paint=()=>{
   if(state!=='fitting'||!view)return
   updateView();view.suit(pilot.suit)
   view.preview(previewPose,previewAngle,previewTilt)
  }
  $('#suitAngle').oninput=e=>{previewAngle=+e.target.value/100;paint()}
  $('#suitTilt').oninput=e=>{previewTilt=+e.target.value/100;paint()}
  if(!view)toast('Preparando el traje…')
  loadView().then(()=>{if(state==='fitting'){view.resize(adaptive?'lite':quality);paint()}}).catch(()=>{previewActive=false;if(state==='fitting')wardrobe();toast('No se pudo abrir la vista 3D.')})
 }
}
function exchange(){
 unhook();profile();opponent=null;category='time'
 page('help',screens.exchange(match,id))
}
function help(){
 page('help',`${brand()}<div class="sheet"><div class="tag">${flag} CONTROL DE VUELO</div><h2>Cómo volar</h2>
 <p>En el vuelo completo, saltá con Espacio o un toque. Con webcam, nivelá los hombros y mantené los pies en el piso.</p>
 <p>El paso es el margen más cercano entre el cuerpo y cualquier superficie. Si el suelo está a 20 m y el guante a 1 m de una pared, suma racha. A 2 m se corta. El último medio segundo se confirma si no chocás.</p>
 <p>En el arco, encadená 80 m tras cruzar y bajá de 60 cm en esa misma racha. Por fuera, pasá por las dos balizas a la izquierda. Sumá 30 m entre 60 cm y menos de 2 m de la pared y volvé al centro. Ambas insignias exigen vuelo limpio.</p>
 <p>Es un arcade. El traje recupera gradualmente su planeo. Al picar ganás velocidad, perdés altura y doblás menos. Abrí las alas con tiempo. La guía nunca mueve al piloto.</p>
 <dl><dt>Girar</dt><dd>Bajá un hombro o usá ← →</dd><dt>Picar</dt><dd>${assist?'Usá Picar o ↑ con Solo hombros':'Recogé los dos codos o mantené ↑'}</dd>
 <dt>Planear</dt><dd>Abrí los brazos o soltá ↑</dd><dt>Cámara</dt><dd>C cambia la vista · H oculta datos · J y L miran a los lados, K abajo, I recentra</dd>
 <dt>Vuelo</dt><dd>P para pausar · R para volver al control</dd><dt>Luz</dt><dd>T alterna el trazado de rayos en calidad Auto o Alta. También podés cambiarlo en la pausa.</dd><dt>Fantasma</dt><dd>G muestra tu rival. En Desafíos elegí el vuelo más rápido, la mejor racha o un archivo local. Un tiempo en verde indica ventaja.</dd><dt>Clip</dt><dd>M activa el sonido. E guarda 12 s sin webcam, con el audio del juego si está activo.</dd></dl>
 <p>Al final, llevá una mano a cualquier hombro, pulsá Espacio o tocá Abrir. Al abrirse la vela se ocultan los indicadores. Incliná los hombros, usá ← → o arrastrá para girar. Mové la cabeza para mirar. Con la vela abierta, ${assist?'':'recogé los dos codos, '}pulsá ↓ o arrastrá hacia abajo para frenar. Tocá una vez o pulsá P para pausar.</p>
 <p>Los tres desafíos de cada ruta se ganan sin reinicios. Primero completá el vuelo, después encadená 80 m rasantes y, por último, combiná 130 m con un paso a menos de 60 cm en la misma partida.</p>
 <p>En pantalla táctil arrastrá a los lados para girar y hacia arriba para picar. Cada reinicio suma 2 s.</p>
 <details class="sources"><summary>Créditos de montaña y hielo</summary>
 <p>Relieve al pie del Fitz Roy adaptado a un recorrido ficticio. Datos SRTM y GMTED2010 del U.S. Geological Survey, vía <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a>.</p>
 <p><a href="https://commons.wikimedia.org/wiki/File:Mount_Fitz_Roy_at_Sunset.jpg" target="_blank" rel="noopener">Mount Fitz Roy at Sunset</a> de Masa Sakano. La proyección sobre relieve con luz y color adaptados se comparte bajo <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a>.</p>
 <p><a href="https://commons.wikimedia.org/wiki/File:Closeup_of_cracks_in_ice_Perito_Moreno_Glacier_Los_Glaciares_National_Park_Argentina.jpg" target="_blank" rel="noopener">Grietas del Perito Moreno</a> de amanderson2. Relieve y microdetalle derivados de la fotografía con licencia <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>.</p></details>${btn('home','Volver','primary')}</div>`)
}
function loadView(split=false){
 if(!loading)loading=makeView(canvas,split||adaptive?'lite':quality).then(v=>view=v).catch(e=>{loading=null;throw e})
 return loading
}
async function prepare(cam,quick=false){
 if(!muted)audio.start()
 profile()
 const token=++session
 const warm=cam&&quick&&!match&&previousCalibration?.assist===assist?previousCalibration:null
 unhook()
 web=cam;show=true;foldHeld=false;keys.clear()
 opponent=match?null:loadOpponent();goal=goalFor();lines=new Lines();bookState=book.read();signalState={last:-1}
 sail=null;canopyFrames=[];pullAt=0
 f=start(id,trial);departure=minTick();summitTime=0;recap=null;pass=new Pass();history=[frame(f)];inputs=[];countdown=0
 page('loading',`<div class="tag">${flag} PREPARANDO EL VUELO</div>`)
 if(cam)camera.open(assist,warm)
 try{await loadView()}catch(e){console.error(e);home();toast('No se pudo iniciar el 3D. Verificá WebGL y la aceleración gráfica.');return}
 if(session!==token)return
 updateView();highlightType='best';manualGaze.yaw=manualGaze.pitch=0
 view.suit((match?.pilot||pilots[selected]).suit)
 view.resize(adaptive?'lite':quality)
 view.render(posed(),mode,stable)
 camera.pose.gain=sensitivity
 if(web)calibration()
 else if(quick&&!cam)fly()
 else ready()
}
const prompts=['Abrí las alas','Hacia la izquierda','Hacia la derecha']
function calibration(){
 page('calibrate',`${brand()}<div class="setup"><div id="stage" class="tag"></div><h2 id="gesture">Buscando cámara</h2><p id="info">Permití el acceso para calibrar la postura.</p><progress max="1" value="0"></progress>
 ${btn('assist',assist?'Modo de hombros activo':'Usar solo hombros','secondary')}${btn('recalibrate','Recalibrar','plain')}${btn('keys','Seguir con teclado','plain')}</div>
 <p class="privacy">Tu imagen se procesa en este equipo. Podés jugar sentado o de pie.</p>`)
}
function checkCalibration(){
 if(!camera.ready)return
 const {stage,hold}=camera.pose
 if(camera.blocked){
  $('#stage').textContent='CALIBRACIÓN EN PAUSA'
  $('#gesture').textContent='Revisá el encuadre'
  $('#info').textContent=camera.hint+' Cuando estés a solas, elegí Recalibrar.'
  $('progress').value=0
  return
 }
 if(stage===3){ready();return}
 $('#stage').innerHTML=flag+' CALIBRACIÓN · 0'+(1+stage)+' / 03'
 $('#gesture').textContent=assist&&!stage?'Nivelá los hombros':prompts[stage]
 $('#info').textContent=stage?'Bajá un poco el hombro '+(stage===1?'izquierdo.':'derecho.'):assist?'Mirá al frente y nivelá los hombros.':'Mirá al frente. Dejá los hombros y las manos a la vista.'
 if(camera.hint)$('#info').textContent=camera.hint
 $('progress').value=hold/(stage?.46:.84)
}
function hud(){
 ui.innerHTML=`<div class="meter"><div class="tag" id="sector"></div><div id="clock"></div><div class="routeLine"><i></i></div>
 <div id="split" hidden><span>FANTASMA</span><b></b></div></div>
 <div class="flybuttons">${btn('mode','','cam')}${btn('pause','','','pause')}</div>
 <div class="speed"><div><strong id="speed"></strong> KM/H</div><div class="ticks"></div><div class="gap">PASO <b id="gap"></b> · SUELO <b id="floor"></b></div></div>
 ${id==='landing'?'<button id="openIsland" data-do="release">Abrir · Espacio</button>':''}<div id="statusLine"><span></span><b></b></div><div id="contact" hidden></div><div id="danger" hidden></div>
 <div id="turnGoal" hidden></div><div id="branch" hidden></div><div id="controlHint" hidden></div>
 ${web&&assist?'<button class="holdDive" data-do="fold">Picar ↑</button>':''}
 <div id="signal" hidden></div><div id="chain" hidden><span>RACHA RASANTE</span><b></b></div><div id="msg"></div><div id="rec" hidden>● GRABANDO</div>`
 $('.flybuttons button:last-child').setAttribute('aria-label','Pausa')
 ui.hidden=!show
}
function ready(){
 page('ready');hud();countdown=0
 $('#msg').innerHTML=screens.launch({id,goal,body:web,assist,touch:touchMode,level:difficulty,match,mode})
 syncHUD()
}
function fly(){
 if(f.done){if(f.exhausted||routes[id].drill){finish();return}if(!pullAt)pullAt=performance.now();finalHUD();return}
 page('flight');hud();keys.clear();last=performance.now();acc=0;countdown=0
 cueDelay=web?camera.cueDelay:0
 if(!f.ticks)flightStart=last
 if(!muted&&departure===0&&!f.ticks)audio.note()
}
function pause(){
 if(!f||!view)return
 record.stop();keys.clear();foldHeld=false
 const rtAvailable=view.canTrace&&quality!=='lite'&&!adaptive
 const rtLabel=!view.canTrace?'No disponible':!rtAvailable?'Requiere Auto o Alta':view.rayTracing?'Sí':'No'
 page('paused',`<div class="sheet"><div class="tag">${flag} ${routes[id].name}</div><h2>En pausa</h2>
 <div class="settings">${btn('mode',mode==='pov'?'POV':'3.ª persona')}${btn('stable',stable?'Horizonte fijo':'Horizonte libre')}${btn('moon',moonlight.value?'Luna llena':'Atardecer')}
 ${opponent?btn('ghost',duel?'Fantasma activo':'Fantasma apagado'):''}${btn('quality','Calidad · '+({auto:'Auto',high:'Alta',lite:'Baja'})[quality])}${btn('sound',muted?'Sonido apagado':'Sonido activo')}
 <button data-do="rays" aria-pressed="${view.rayTracing}" ${rtAvailable?'':'disabled'}>Ray tracing · ${rtLabel}</button>
 ${web?btn('recalibrate','Recalibrar')+btn('look',tracking?'Mirada activa':'Mirada fija')+btn('preview',preview?'Ocultar webcam':'Ver webcam')+btn('switch','Usar teclado')+btn('assist',assist?'Usar brazos':'Solo hombros')+btn('personal','Grabar 12 s con mi imagen'):''}
 ${btn('eyes',eyes?'POV · ojos del piloto':'POV · acción')}${btn('wide',wide?'Seguimiento amplio':'Seguimiento cercano')}${btn('comfort',comfort?'Movimiento reducido':'Reducir movimiento')}${btn('fov',angle?'Gran angular':'Ángulo normal')}${btn('gain','Sensibilidad · '+Math.round(sensitivity*100)+' %')}${btn('switchTouch','Control táctil')}${btn('coach',coach?'Guía activa':'Guía apagada')}${btn('record','Grabar 12 s sin webcam')}${btn('full','Pantalla completa')}</div>
 <p class="hint">${sail?'Girá con los hombros o ← →. Para frenar, '+(web&&!assist?'recogé los codos, ':'')+'pulsá ↓ o arrastrá hacia abajo.':'← → Giro · ↑ Picada · C Cámara · H Indicadores'}</p>${downloads()}
 ${btn('resume','Continuar','primary')}${sail&&storage.getItem('rasante-vela-vista')?btn('skip','Omitir planeo','secondary'):''}${btn('restart','Reiniciar vuelo','secondary')}${btn('home','Menú principal','plain')}</div>`)
}
function lost(){
 record.stop()
 page('lost',`<div class="sheet"><div class="tag">${flag} VUELO EN PAUSA</div><h2>Volvé al centro</h2><p>${camera.blocked?'Hay otra persona o cambió el encuadre. Dejá el cuadro libre y recalibrá.':'Nivelá los hombros'+(assist?'':' y abrí los brazos')+' para retomar.'}</p><progress value="0" max="1"></progress>${btn('recalibrate','Recalibrar','secondary')}${btn('switch','Usar teclado','secondary')}${btn('home','Salir','plain')}</div>`)
 countdown=0;keys.clear()
}
function finish(){
 const arrival=!recap
 record.stop()
 if(web){
  const {stage,zero,L,R,range}=camera.pose
  previousCalibration=stage===3&&!match&&!camera.blocked?{zero,L,R,range:[...range],assist}:null
  unhook()
 }
 if(!recap){
  pass.close()
  const special=id==='landing'||f.exhausted
  const pb=scores.load(id).distance
  recap=special?{time:f.t,medal:{best:0,before:0}}:scores.finish(f,pass.best)
  if(!special)recap.medal=badges.finish(f,pass.best)
  if(!match&&!special&&pb>0){
   const diff=whole(pass.best)-whole(pb)
   recap.personal=diff===0?'Igualaste tu marca de '+whole(pb)+' m':diff>0?'Nueva racha · +'+diff+' m':'A '+(-diff)+' m de tu mejor racha'
  }
  recap.book=special?{}:book.save(f,lines,pass)
  recap.feedback=lines.decision(f,pass,goal)
  recap.verdict=statusOf(f,lines)
  if(match){recap.feedback.hint=match.kind==='coop'?'Una racha por turno. Objetivo del equipo · '+match.goal+' m.':match.first?'Pasale el control al siguiente piloto.':'Gana la mejor marca. Desempata el menor tiempo.'}
  recap.stage=inCup&&!trial&&!match?cup.save(f,history,pass,lines):null
  if(trial&&!match)resultFor(f,recap,storage)
  if(inCup){
   const ok=id==='valley'?recap.stage.r.clean:recap.stage.r.passed
   recap.feedback.title=ok?id==='valley'?'Copa · '+recap.stage.v.final+' pts':'Etapa conquistada':'Probá otra línea'
   recap.feedback.hint=ok?'Tu marca quedó en la copa.':tasks[id]||'Volvé a probar sin reinicios.'
  }
  if(drills[id]&&!f.penalty){
   const ok=id==='turn'||(id==='leave'?canopyFrames.some(a=>a.brake>.25)&&canopyFrames.some(a=>Math.abs(a.bank)>.18):f.best<.6)
   recap.feedback.title=ok?'¡Maniobra limpia!':id==='leave'?'Probá los mandos':'Saliste alto'
   recap.feedback.hint=ok?'Pasá a la siguiente maniobra.':drills[id]
  }
  match?.submit(f,pass.best,recap.verdict.earned,lines.recovered)
  recap.delta=opponent?split(opponent,f):null
  if(!special){recap.saved=races.save(f,history);recap.chainSaved=chains.save(f,history,pass.best)}
  if(celebrate&&match&&!match.first&&!comfort)document.body.dataset.cheer='1'
  else delete document.body.dataset.cheer
 }
 const extra=trial?btn('lab','Otros experimentos','plain'):inCup?btn('cup','Tabla de la copa','plain'):drills[id]?btn('examples','Escuela de vuelo','plain'):''
 page('finish',screens.result({f,id,web,match,recap,pass,lines,opponent,category,goal,persistent:storage.available,extra}))
 if(record.href)main.querySelector('.footButtons').insertAdjacentHTML('beforeend',downloads())
 if(arrival&&!muted)audio.signal('result',f)
}
function creator(){
 unhook()
 const pick=(k,title)=>btn('pick'+k,(highlightType===k?'◆ ':'')+title)
 sheet('Tu clip',`<p>12 segundos de repetición a velocidad real. Incluye el sonido del juego si está activo. Tu cámara y micrófono quedan fuera.</p>
 <div class="settings">${pick('best','Mejor paso')}${lines.rescue?pick('save','Salvada'):''}${f.crashes?pick('crash','Choque'):''}${btn('portrait',portrait?'Vertical · 9 × 16':'Formato de pantalla')}</div>
 ${history.length>=1441&&window.MediaRecorder?btn('exportVideo','Grabar 12 s','primary'):'<p class="hint">Para grabar necesitás 12 s de vuelo y un navegador con grabación WebM. Podés guardar una foto.</p>'}
 ${btn('orbitPhoto','Órbita y foto','secondary')}${downloads()}`,'end')
}
function saveRival(){
 try{
  const text=exportFlight(f,inputs,config())
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download='Rasante-'+id+'-rival.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch{toast('El archivo requiere un vuelo limpio.')}
}
const initialOrbit=()=>({angle:1.12,lift:.31,radius:3.35})
function orbit(){
 if(state!=='replay'||replay.cut)return
 replay.mode='orbit'
 replay.running=false
}
function nextFrame(n){
 replay.running=false
 replay.at=clamp(Math.round(replay.at)+n,minTick(),lastTick())
}
function replayFrame(a){
 replay.ghost=a.t>=0&&duel?atTime(opponent,a.t+a.penalty):null
 if(a.brake)view.render(f,'chase',stable,a.brake.ticks*dt,{sail:a.brake})
 else view.render(a,replay.mode,stable,0,replay)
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
 <div class="timeline">${btn('prevFrame','‹','step')}<input type="range" aria-label="Tiempo" id="seek" min="${minTick()}" max="${lastTick()}" value="${replay.at}">${btn('nextFrame','›','step')}</div>
 <div class="buttons">${btn('play','Pausa')}${btn('rate','0,25×')}${btn('mode','Frontal')}${btn('orbit','Órbita')}${btn('best','Mejor paso')}${btn('photo','Foto')}${btn('clip','Clip 12 s')}${btn('end','Volver')}</div></div>`
 $('[data-do=prevFrame]').setAttribute('aria-label','Cuadro anterior')
 $('[data-do=nextFrame]').setAttribute('aria-label','Cuadro siguiente')
 $('#seek').oninput=e=>{delete replay.to;replay.at=+e.target.value;replay.running=false}
}
function review(which='replay'){
 unhook()
 last=performance.now()
 replay={at:Math.max(0,f.bestAt-115),mode:'front',rate:.25,running:true,orbit:initialOrbit()}
 if(which==='moment'){
  const {from,to}=segment(history,recap.feedback.tick)
  Object.assign(replay,{at:from,to,mode:'chase',rate:1})
 }
 if(which==='fullReplay')Object.assign(replay,{at:minTick(),mode:'chase',rate:1})
 if(which==='orbitPhoto'&&portrait)setVertical(true)
 if(which==='orbitPhoto')Object.assign(replay,{at:f.bestAt,mode:'orbit',running:false})
 replayUI()
}
function updateReplay(delta){
 if(replay.running)replay.at+=delta*replay.rate/dt
 if(replay.to&&replay.at>=replay.to){replay.at=replay.to;replay.running=false;delete replay.to}
 if(replay.at>=lastTick()){replay.at=lastTick();replay.running=false}
 const a=playback()
 if(replay.cut){
  const t=(replay.at-replay.from)*dt
  Object.assign(replay,highlight(a.s,t,replay.arch))
  if(!record.active||!replay.running){record.stop();replay.cut=false;replay.running=false;finish();return}
 }
 replayFrame(a)
 if(!muted&&replay.running){
  const previous=replay.soundTick
  if(a.steering){
   if(previous!=null&&previous*dt<a.approach.t)audio.deploy()
   audio.glide(a.steering.ticks*dt,4,a.steering.bank,a.s,undefined,a.steering.brake)
  }else if(a.brake){
   const {ticks,bank,brake}=a.brake
   if(previous!=null&&previous<=history.length-1)audio.deploy()
   audio.glide(ticks*dt,(finalTick-ticks)*dt,bank,f.s,undefined,brake)
  }else{
   if(previous*dt< -free&&replay.at*dt>=-free)audio.pushOff()
   if(previous!=null&&previous<replay.at&&replay.at-previous<30){
    for(let i=Math.max(0,Math.floor(previous)+1);i<=Math.floor(replay.at);i++){
     if(history[i]?.signal)audio.signal(history[i].signal,history[i])
    }
   }
   if(a.reset&&a.hit&&previous*dt<a.hit.t&&replay.at*dt>=a.hit.t)audio.note(true,a)
   audio.update(a,!a.reset,undefined,replay.mode)
  }
  replay.soundTick=replay.at
 }else if(replay.soundTick!=null){
  audio.silence();replay.soundTick=null
 }
 if(!replay.cut){
  $('#orbitHint').hidden=replay.mode!=='orbit'
  $('[data-do=orbit]').setAttribute('aria-pressed',replay.mode==='orbit')
  $('[data-do=orbit]').textContent=replay.mode==='orbit'?'Recentrar':'Órbita'
   $('#where').textContent=(a.reset?guide(a).label:a.brake||a.steering?'Paracaídas':trial?.name||names[sector(a.s)])+' · '+km(a.speed)+' km/h'
  $('#rtime').textContent=a.brake?clock(a.t+a.penalty):a.t<0?'SALTO · −'+clock(-a.t):clock(a.t+a.penalty)+' · '+meters(a.gap)
  $('#seek').value=Math.round(replay.at)
  $('[data-do=play]').textContent=replay.running?'Pausa':'Reproducir'
  $('[data-do=rate]').textContent=String(replay.rate).replace('.',',')+'×'
  $('[data-do=mode]').textContent=label(replay.mode)
 }
}
async function beginSplit(){
 const token=++session
 unhook();keys.clear()
 page('loading','<div class="tag">Preparando dos vistas</div>')
 try{await loadView(true)}catch{home();toast('No se pudo iniciar el 3D.');return}
 if(session!==token)return
 view.resize('lite');view.configure({comfort:true,wide:false,gates:false,angle:0,focus:''})
 tandem=new SplitScreen()
 page('split',`<div class="pane" id="one">Cóndor · A D y W<b></b></div><div class="pane" id="two">Puma · ← → y ↑<b></b></div>
 <div class="splitNav"></div>`)
 splitNav()
}
function splitNav(){
 keys.clear()
 const {done,running,started,title}=tandem
 if(!running)audio.silence()
 $('.splitNav').innerHTML=running?btn('splitPlay','Pausa','mini'):`<div><strong>${done?title:started?'Pausa':'Duelo simultáneo'}</strong>
 <p>${done?'Un punto por metro entero. Cada reinicio resta 30.':started?'P para seguir.':'Girá con A y D o con ← y →. W y ↑ pican. En táctil, arrastren cada uno en su mitad. Gana la mejor racha.'}</p>
 ${btn(done?'splitScreen':'splitPlay',done?'Revancha':started?'Seguir':'Volar juntos','primary')}${btn('lab','Volver','plain')}</div>`
 document.body.dataset.flying=String(running)
}
function splitUpdate(delta){
 const race=tandem
 const was=race.running,stacked=innerWidth<innerHeight
 race.advance(delta,keys)
 if(was&&race.done){splitNav();if(!muted)audio.note()}
 if(!muted&&race.running){
  const f=race.lanes.find(q=>!q.f.done)?.f
  if(f)audio.update(f,!f.reset)
 }
 view.splitScreen(race.lanes,stacked)
 $('#one b').textContent=race.label(0);$('#two b').textContent=race.label(1)
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])window.addEventListener(type,e=>{
 if(state==='split'&&tandem.running&&!e.target.closest('button'))tandem.input(e,innerWidth<innerHeight,innerWidth,innerHeight)
})
function laboratory(){
 unhook();trial=null;match=null;inCup=false;targetLine='';id='ice'
 profile()
 sheet('Experimentos',labMenu(btn,autoLanding,codeDay),'explore')
}
function release(){
 if(state!=='flight'||id!=='landing')return
 if(launchCanopy(f)&&!muted)audio.deploy()
}
const label=m=>({chase:'3.ª persona',pov:'POV',front:'Frontal',orbit:'Libre'})[m]
function bodyMap(i){
 const points=[[22,9],[22,20],[22,29],[17,38],[13,48],[10,18],[4,14],[27,38],[31,48],[34,18],[40,14]]
 const [x,y]=points[i]||points[1]
 return '<svg viewBox="0 0 44 54"><g stroke="#f4f8fd" stroke-linecap="round" fill="none"><circle cx="22" cy="9" r="4" fill="white"/><path d="M22 18v11" stroke-width="10"/><path d="M4 14L14 20 22 17 30 20 40 14M13 48L22 28 31 48" stroke-width="5"/></g><circle cx="'+x+'" cy="'+y+'" r="4" stroke="white" fill="#ff503d"/></svg>'
}
function syncHUD(){
 if(!show)return
 const s=sector(f.s),r=routes[id]
 const modeLine=$('#statusLine span'),missionLine=$('#statusLine b'),level=presets[difficulty]+(coach?'':' · sin guía')
 if(modeLine.textContent!==level)modeLine.textContent=level
 if(missionLine.textContent!==goal.text)missionLine.textContent=goal.text
 const sectorLabel=$('#sector')
 if(sectorLabel.dataset.sector!==String(s)){
  sectorLabel.dataset.sector=s
  sectorLabel.innerHTML=trial?flag+' '+trial.name:flag+' 0'+(s+1)+' <i></i> '+names[s].toUpperCase()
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
 $('.gap').hidden=departure<0||!!f.reset
 $('.ticks').style.setProperty('--v',clamp(km(speed)/265)*100+'%')
 $('#gap').textContent=meters(f.gap)
 const bed=id==='pass'?trackHeight(id,f.s)+cutFloor(f.x,f.s):id==='landing'?view.ground(f.x,f.s):id==='lake'?lakeLevel():floor(f.s,f.x)
 $('#floor').textContent=Math.max(0,Math.round(f.y-bed))+' m'
 $('#rec').hidden=!record.active
 if(state!=='flight'){if($('#openIsland'))$('#openIsland').hidden=true;return}
 const counter=$('#split')
 counter.hidden=departure<0||!opponent||!duel||!!f.reset
 if(!counter.hidden){
  counter.querySelector('span').textContent=ghostName(category).toUpperCase()
  const delta=split(opponent,f)
  counter.querySelector('b').textContent=diffText(delta)
  counter.dataset.sign=Math.abs(delta)<.005?'even':delta<0?'ahead':'behind'
 }
 const near=r.end-f.s<100&&!f.reset
 let text=departure<0?'':near&&!routes[id].drill&&!inCup?(web?assist?'Al cruzar · tocá Abrir o Espacio':'Al cruzar · mano al hombro':touchMode?'Al cruzar · tocá Abrir':'Al cruzar · Espacio para abrir'):(coach||f.hit)?advice(f,difficulty,lines,goal,web,touchMode,assist,cueDelay):''
 const warn=f.air?.warning&&!f.reset?'Viento '+(f.air.warning<0?'←':'→')+' · compensá':warning(f),danger=$('#danger')
 danger.hidden=!warn;danger.textContent=warn
 const turnGoal=$('#turnGoal')
 turnGoal.hidden=!match||!!f.reset
 if(match&&!turnGoal.textContent)turnGoal.textContent=match.pilot.name+' · '+match.target
 const impact=$('#contact')
 impact.hidden=!f.reset
 if(f.reset){
  const impactRun=lines.failures.at(-1)
  impact.innerHTML=bodyMap(f.hit.index)+'<span>'+f.hit.part+' · '+Math.floor(f.s)+' m<br>Racha perdida · '+whole(impactRun?.lost||0)+' m</span>'
 }
 const branch=$('#branch')
 const fork=cleanId(id)&&f.s>=1380&&f.s<1545&&!f.reset&&coach&&bookState.clean
 const wall=f.arc==='Exterior'&&f.s>=1790&&f.s<1890&&Number.isFinite(lines.side)&&(goal.line==='Exterior'||f.x< -13)
 branch.hidden=!(fork||wall)
 if(fork)branch.textContent='← Pared · 30 m     Arco · 80 m + 60 cm →'
 if(wall)branch.textContent='PARED '+meters(lines.side)+'  ·  '+whole(lines.wallMeters)+' / 30 m'
 const device=$('#controlHint')
 device.hidden=!touchMode||web||f.ticks>320||departure<0||!branch.hidden||!!f.reset
 if(!device.hidden)device.textContent='Arrastrá ← → para girar · ↑ para picar'
 if(f.hit&&f.reset>27)text='Impacto · +2 s'
 if(!f.hit&&f.tuck>.5&&!f.reset&&f.fall< -1.65)text='Alas recogidas · soltá para recuperar'
 if(trial&&!f.reset&&!f.hit){
  text=trialCue(f,autoLanding)||text
  if(id==='landing'){
   $('#chain').hidden=true
   $('#openIsland').hidden=!!f.opened
   $('#msg').classList.toggle('island',!f.opened)
  }
 }
 const msg=$('#msg')
 if(msg.textContent!==text)msg.textContent=text
 const signal=$('#signal')
 signal.hidden=!!f.reset||!signalState.text||f.t-signalState.at>.73||
  signalState.kind==='out'&&pass.length>0||signalState.kind==='in'&&f.gap>=2||signalState.kind==='open'&&f.tuck>.13
 if(!signal.hidden&&signal.textContent!==signalState.text)signal.textContent=signalState.text
 const chain=$('#chain')
 chain.hidden=id==='landing'||pass.length<1||!!f.reset
 if(!chain.hidden)chain.lastChild.textContent=Math.floor(pass.length)+' m'
 $('.gap').classList.toggle('close',!f.reset&&f.gap<2)
}
let touch,usingCamera=false
function actionMenu(k){
 if(k==='splitScreen'){beginSplit();return true}
 if(k==='splitPlay'&&tandem){tandem.toggle(!tandem.running);splitNav();return true}
 if(k==='release'){release();return true}
 if(k==='windDuet'){beginDuel(true);return true}
 if(k==='autoLanding'){autoLanding=!autoLanding;laboratory();return true}
 if(k.startsWith('exp-')){
  const key=k.slice(4)
  try{
   if(key==='today')codeDay=$('#seedCode').value
   trial=challenge(key,key==='today'?codeDay:daily())
   if(key==='landing')trial.version+=autoLanding?'-assisted':'-manual'
   id=trial.id;match=null;inCup=false;preflight()
  }catch{codeDay=daily();toast('Ingresá ocho cifras.')}
  return true
 }
 if(main.dataset.screen==='family')rememberSeats()
 if(k==='family'){if(duelType==='duel')duelType='cup';family();return true}
 if(k==='addSeat'){const i=seats.length;seats.push({name:palette[i].name,dye:i});family();return true}
 if(k==='removeSeat'){seats.pop();family();return true}
 if(k==='kind'){duelType=duelType==='coop'?'cup':'coop';objective='';family();return true}
 if(k==='goal'){objective=objective===''?'Arco':objective==='Arco'?'Exterior':'';family();return true}
 if(/^dye[0-3]$/.test(k)){const seat=seats[+k.at(-1)];seat.dye=(seat.dye+1)%4;family();return true}
 if(k==='startFamily'){
  if(new Set(seats.map(p=>p.name.toLowerCase())).size!==seats.length){toast('Elegí nombres distintos para reconocer el marcador.');return true}
  match=team(seats,duelType,objective);exchange();return true
 }
 if(k==='explore'){explore();return true}
 if(k==='cup'){course();return true}
 if(k==='examples'){school();return true}
 if(k.startsWith('demo')){demonstrate(k.slice(4));return true}
 if(k.startsWith('stage')||k.startsWith('train')){
  const key=k.slice(5)
  trial=null;inCup=k.startsWith('stage')
  targetLine=key==='Arco'||key==='Exterior'?key:''
  id=targetLine?'ice':key
  if(!Object.hasOwn(routes,id)){home();return true}
  match=null;lessonRun=null
  preflight();return true
 }
 if(k==='practice'){trial=null;inCup=false;match=null;id=lines.failures.at(-1)?.mark>1780?'dive':'turn';preflight();return true}
 if(k==='otherSide'){inCup=false;targetLine=f.arc==='Arco'?'Exterior':'Arco';prepare(usingCamera,true);return true}
 if(k==='settings'){settings();return true}
 if(k==='stopCamera'){unhook();usingCamera=false;finish();return true}
 if(k==='export'){saveRival();return true}
 if(k==='create'){creator();return true}
 if(k==='portrait'){portrait=!portrait;creator();return true}
 if(k.startsWith('pick')){highlightType=k.slice(4);creator();return true}
 if(k==='exportVideo'){review();act('clip');return true}
 if(k==='rivals'){rivals();return true}
 if(k==='backRivals'){if(trial||inCup||!cleanId(id)||targetLine)preflight();else explore();return true}
 if(k==='import'){$('#traceFile').click();return true}
 if(k.startsWith('ref')){category=k.slice(3).toLowerCase();duel=true;returnFromRivals();return true}
 if(k==='skip'&&f?.done&&storage.getItem('rasante-vela-vista')){finish();return true}
 if(k==='fold')return true
 if(k==='touchdownDone'&&state==='touchdown'){finish();return true}
 if(k==='lab'){laboratory();return true}
 const settingsPage=main.dataset.screen==='settings'
 const fromPause=state==='paused'
 if(!settingsPage&&!fromPause)return false
 if(k==='comfort'){comfort=!comfort;if(comfort){stable=true;tracking=false;angle=0}}
 else if(k==='eyes')eyes=!eyes
 else if(k==='wide')wide=!wide
 else if(k==='fov')angle=angle?0:9
 else if(k==='breath'){breath=!breath;audio.breath?.(breath)}
 else if(k==='celebrate')celebrate=!celebrate
 else if(k==='gain'){sensitivity=sensitivity===1?1.25:sensitivity>1?.75:1;camera.pose.gain=sensitivity}
 else if(!settingsPage)return false
 else if(k.startsWith('level')){difficulty=+k.at(-1);coach=true;if(!difficulty)stable=true}
 else if(k==='stable')stable=!stable
 else if(k==='coach')coach=!coach
 else if(k==='look')tracking=!tracking
 else if(k==='preview')preview=!preview
 else if(k==='assist')assist=!assist
 else if(k==='mode')mode=mode==='pov'?'chase':'pov'
 else if(k==='moon')moonlight.value=!moonlight.value
 else if(k==='quality'){quality={auto:'high',high:'lite',lite:'auto'}[quality];adaptive=false}
 else return false
 updateView()
 if(fromPause)pause()
 else settings()
 return true
}
function preflight(){
 unhook();profile();goal=goalFor()
 sheet(trial?.name||routes[id].name,(trial?'<p>'+trial.info+'</p>'+(trial.key==='today'?'<p>'+goal.text+'</p>':''):'<p>'+goal.text+'</p>')+'<p class="hint">'+(targetLine==='Exterior'?'Volá junto a las dos balizas. Sumá 30 m a una distancia lateral de 60 cm a menos de 2 m. Después volvé al centro.':targetLine==='Arco'?'Pasá por la derecha. Encadená 80 m bajo 2 m con un paso menor a 60 cm en la misma racha.':'')+'</p>'+btn('keys','Teclado','primary','key')+btn('touch','Táctil','secondary')+btn('camera','Webcam opcional','secondary','cam')+'<p class="hint">Postura local, sin micrófono. Menú apaga la cámara.</p>'+(id!=='landing'?btn('rivals','Fantasmas','secondary'):'')+(trial&&['wind','today','cloud'].includes(trial.key)?btn('windDuet','Duelo con el mismo viento','secondary'):''),inCup?'cup':trial?'lab':'explore')
}
function act(k){
 if(actionMenu(k))return
 if(k==='moon'){
  moonlight.value=!moonlight.value
  if(state==='paused'){pause();$('[data-do=moon]').focus()}
  else home()
  return
 }
 if(k==='pilots'){previewActive=false;wardrobe();return}
 if(k==='suitView'){previewActive=!previewActive;wardrobe();return}
 if(k==='suitPose'){previewPose=(previewPose+1)%4;wardrobe();return}
 if(k==='suitBack'){previewAngle+=Math.PI;wardrobe();return}
 if(/^trim[012]$/.test(k)){
  const i=Number(k.at(-1))
  if(cup.read().secrets[i])storage.setItem('rasante-trim-'+i,decorations()[i]?'off':'on')
  wardrobe();return
 }
 if(/^color[012]$/.test(k)){selected=Number(k.at(-1));wardrobe();return}
 if(k==='pair'||k==='duel'){beginDuel();return}
 if(k==='advance'&&match){delete document.body.dataset.cheer;match.advance();exchange();return}
 if(k==='openChute'){openChute();return}
 if(k==='home'){delete document.body.dataset.cheer;home();return}
 if(k==='valley'||k==='ice'){id=k;home();return}
 if(k==='help'){help();return}
 if(k==='ghost'){toggleGhost();return}
 if(k==='sound'){
  muted=!muted
  if(muted)audio.silence()
  else audio.start()
  if(state==='home')home()
  else if(state==='paused')pause()
  else if(!ending()&&!replay.cut)toast(muted?'Sonido apagado':'Sonido activo')
  return
 }
 if(k==='full'){if(!document.fullscreenEnabled){toast('Pantalla completa no disponible.');return}(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('Pantalla completa no disponible.'));return}
 if(k==='keys'&&state==='calibrate'&&hasStarted()){act('switch');return}
 if(['camera','keys','touch','restart'].includes(k)){
  if(k!=='restart'){usingCamera=k==='camera';touchMode=k==='touch'}
  if(k==='restart'&&state==='finish'&&!match&&recap?.verdict.earned===targetLine)targetLine=''
  prepare(usingCamera,k==='restart'&&state==='finish');return
 }
 if(k==='pause'){if(state==='flight'||ending())pause();else if(state==='paused')fly();else if(state==='ready')home();return}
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
 if(k==='switch'||k==='switchTouch'){unhook();usingCamera=false;previousCalibration=null;touchMode=k==='switchTouch';if(!hasStarted())ready();else fly();return}
 if(k==='recalibrate'&&web&&['calibrate','paused','lost','ready'].includes(state)){
  camera.recalibrate();calibration();return
 }
 if(k==='assist'){
  assist=!assist
  if(state==='calibrate'){camera.setAssist(assist);calibration();return}
  camera.setAssist(assist)
  if(state==='paused'&&!assist){act('recalibrate');return}
 }
 if(k==='coach')coach=!coach
 if(k==='look')tracking=!tracking
 if(k==='preview')preview=!preview
 if(k==='stable')stable=!stable
 if(k==='quality'){
  quality={auto:'high',high:'lite',lite:'auto'}[quality]
  adaptive=false;lag=0
  view.setRayTracing(raysWanted);view.resize(quality)
 }
 if(k==='rays'&&view?.canTrace&&!adaptive&&quality!=='lite'){
  raysWanted=!view.rayTracing
  view.setRayTracing(raysWanted);lag=0
  if(state==='paused'){pause();$('[data-do=rays]').focus()}
  return
 }
 if(k==='record'||k==='personal'){
  if(k==='personal'&&(!web||!window.confirm('¿Incluir tu imagen de webcam en este clip local de 12 segundos? Se guarda sin micrófono. Confirmá solo si todas las personas visibles están de acuerdo.')))return
  if(record.begin(k==='personal',portrait))fly();return
 }
 if(state==='paused'){pause();return}
 if(k==='end')finish()
 if(['replay','fullReplay','orbitPhoto','moment'].includes(k))review(k)
 if(k==='best'){delete replay.to;replay.running=false;replay.at=f.bestAt}
 if(k==='prevFrame'||k==='nextFrame'){nextFrame(k==='prevFrame'?-1:1);return}
 if(k==='orbit'){replay.orbit=initialOrbit();orbit();return}
 if(k==='photo'){savePhoto();return}
 if(k==='play'){
  if(replay.at>=lastTick())replay.at=minTick()
  replay.running=!replay.running
 }
 if(k==='rate')replay.rate=replay.rate===.25?.5:replay.rate===.5?1:.25
 if(k==='clip'){
  if(history.length<1441){toast('Grabá al menos 12 s de vuelo o guardá una foto.');return}
  setVertical(portrait)
  delete replay.to;replay.soundTick=null
  const entry=history.findLastIndex(v=>v.s>=1679&&v.s<1680&&!v.reset)
  const idx=highlightType==='save'?lines.rescue:highlightType==='crash'?lines.failures.at(-1)?.tick||f.bestAt:f.bestAt
  replay.arch=entry>=0&&Math.abs(idx-entry)<250
  replay.from=replay.at=Math.max(0,Math.min(idx-330,history.length-1441))
  replay.running=true;replay.rate=1;replay.cut=true;ui.hidden=true
  if(!record.begin(false,portrait)){setVertical(false);replay.cut=false;ui.hidden=false}
 }
}
document.addEventListener('click',e=>{
 const k=e.target.closest('[data-do]')?.dataset.do
 if(!muted)audio.start()
 if(k){
  const menu=state==='home'||state==='help'||state==='fitting'
  act(k)
  if(!muted&&menu&&!['full','exportVideo','import'].includes(k))audio.signal('menu')
 }else if(state==='ready'&&!web)fly()
})
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(!muted&&!e.repeat&&state==='home')audio.start()
 if(e.code==='Space'&&e.target.closest?.('button,a')&&document.activeElement?.matches(':focus-visible'))return
 const code=e.code
 if(e.target?.matches?.('[data-seat],#seedCode')&&code!=='Escape')return
 if(state==='replay'&&!replay.cut){
  if(code==='ArrowLeft'||code==='ArrowRight'){
   e.preventDefault();nextFrame((code==='ArrowLeft'?-1:1)*(e.shiftKey?12:1));return
  }
  if(code==='KeyO'){act('orbit');return}
 }
 if(e.target?.tagName==='INPUT'&&e.target?.id!=='seek')return
 if(e.target?.tagName==='INPUT'&&code.startsWith('Arrow'))return
 if(code.startsWith('Arrow')||code==='Space')e.preventDefault()
 keys.add(code)
 if(e.repeat)return
 if(state==='split'){
  if(code==='Escape')laboratory()
  else if(code==='Space'||code==='KeyP')act('splitPlay')
  else if(code==='KeyM')act('sound')
  return
 }
 if(code==='KeyM'&&['flight','ready','paused','replay','home','pull','canopy'].includes(state)){act('sound');return}
 if(code==='KeyT'&&['flight','ready','paused','replay','pull','canopy'].includes(state)){act('rays');return}
 if(ending()&&code==='Space'){openChute();return}
 if(state==='flight'&&id==='landing'&&code==='Space'){release();return}
 if(code==='Escape'){
  if(state==='replay')finish()
  else if(state==='flight'||state==='paused'||ending())act('pause')
  else home()
 }else if(code==='KeyC'&&['ready','flight','paused','replay','home'].includes(state))act('mode')
 else if(code==='KeyG'&&opponent&&['ready','flight','home','paused','replay'].includes(state))toggleGhost()
 else if(code==='KeyP'&&state==='replay')act('play')
 else if(code==='KeyP')act('pause')
 else if(code==='Space'){
  if(state==='home'){act('keys');if(!muted)audio.signal('menu')}
  else if(state==='ready'&&!web)fly()
  else if(state==='replay')act('play')
  else if(state==='paused')fly()
 }else if(state==='flight'){
  if(code==='KeyR'&&!f.reset&&departure===0&&id!=='landing'&&trial?.key!=='lives'){retry(f);lines.add(f,pass);pass.add(f);toast('Último control · +2 s')}
  if(code==='KeyH'){show=!show;ui.hidden=!show;aside.hidden=!web||!show||!preview}
  if(code==='KeyE'&&!record.active)record.begin(false)
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();touch=null;if(tandem?.running)act('splitPlay');if(state==='flight'||ending())pause()})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return
 if(tandem?.running)act('splitPlay')
 if(state==='flight'||ending())pause()
 if(state==='replay')replay.running=false
 if(state==='touchdown')finish()
 audio.silence()
})
window.addEventListener('pagehide',()=>{record.stop();unhook()})
window.addEventListener('resize',()=>{view?.resize(tandem||adaptive?'lite':quality);if(state==='fitting')view?.preview(previewPose,previewAngle,previewTilt)})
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
 if(e.target.closest('[data-do=fold]'))foldHeld=true
 if((state==='canopy'||state==='flight'&&!web)&&!e.target.closest('button'))touch={id:e.pointerId,x:e.clientX,y:e.clientY,turn:0,dive:0,tap:state==='canopy'&&e.button===0}
})
window.addEventListener('pointermove',e=>{
 if(touch&&touch.id===e.pointerId){
  if(Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>8)touch.tap=false
  touch.turn=clamp((e.clientX-touch.x)/85,-1,1)
  touch.dive=clamp((touch.y-e.clientY)/90)
  touch.brake=clamp((e.clientY-touch.y)/90)
 }
})
for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,e=>{
 foldHeld=false
 if(touch?.id!==e.pointerId)return
 const tap=touch.tap&&ev==='pointerup'&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<=8
 touch=null
 if(tap&&state==='canopy')pause()
})
let foldHeld=false
function read(){
 if(!web)return manual()
 const pose=camera.pose.take(performance.now())
 if(assist)pose.dive=+(foldHeld||keys.has('ArrowUp')||keys.has('KeyW'))
 return pose
}
function manual(){
 const key=(a,b)=>Number(keys.has(a)||keys.has(b))
 return touch||{turn:key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dive:key('ArrowUp','KeyW'),brake:key('ArrowDown','KeyS')}
}
let lag=0,sail=null,canopyFrames=[],pullAt=0
let tracking=true
function turnHead(delta){
 const side=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'))
 const down=-Number(keys.has('KeyK'))
 const gain=1-Math.exp(-delta*(comfort?6:12))
 manualGaze.yaw+=(side-manualGaze.yaw)*gain
 manualGaze.pitch+=(down-manualGaze.pitch)*gain
 if(keys.has('KeyI'))manualGaze.yaw=manualGaze.pitch=0
}
function gaze(){
 if(Math.abs(manualGaze.yaw)+Math.abs(manualGaze.pitch)>.005)return {...manualGaze,manual:true}
 return web&&tracking?camera.pose.take(performance.now()).gaze:null
}
const ending=()=>state==='pull'||state==='canopy'
const chuteIcon='<svg width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 18a17 15 0 0 1 34 0q-4-4-8 0q-4-4-9 0q-5-4-9 0q-4-4-8 0Zm0 0 15 13m19-13L22 31M11 18l8 13m10-13-8 13M20 4q-8 1-9 14M20 4q8 1 9 14"/><circle cx="20" cy="33" r="2"/></svg>'
function finalHUD(){
 last=performance.now();acc=0
 if(sail){
  // Keep tracking and recording. Only the clean scene stays on screen.
  page('canopy')
  return
 }
 const hint=web&&!assist?'Mano al hombro': 'Abrí el paracaídas'
 const cue=web&&!assist?'Mano a un hombro o Espacio':touchMode?'Tocá acá para abrir':'Pulsá Espacio o tocá acá'
 page('pull',`<div class="finishClock">${flag} META · ${clock(f.t+f.penalty)} <small>Tiempo fijado</small></div>
 ${storage.getItem('rasante-vela-vista')?btn('skip','Omitir planeo','skipFlight'):''}<div class="chutePause">${btn('pause','','','pause')}</div>
 <button type="button" class="pullCord" data-do="openChute">${chuteIcon}<span><b>${hint}</b><small>${cue}</small></span><i></i></button>`)
 $('.chutePause button').setAttribute('aria-label','Pausa')
 aside.hidden=!web||!preview||!show
}
function openChute(){
 if(state!=='pull'||sail||!f.done)return
 sail=newCanopy();canopyFrames=[{...sail}]
 finalHUD()
 if(!muted)audio.deploy()
}
function finalFlight(delta,now){
 const pose=web?camera.pose.take(now):null
 if(pose?.lost||web&&camera.blocked){lost();return}
 if(state==='pull'){
  // A recent reach can start while the cue is visible on final approach.
  // A wrist resting on the shoulder through the flight cannot release it.
  const progress=pose?.since!=null&&pose.since>=pullAt-1050?pose.pull:0
  $('.pullCord i').style.transform='scaleX('+progress+')'
  view.render(f,mode,stable,0,{gaze:gaze()})
  if(!muted)audio.update(f,true,undefined,mode)
  record.frame(now)
  if(progress>=1)openChute()
  return
 }
 const keysInput=manual()
 const turn=keysInput.turn||pose?.turn||0
 const brake=Math.max(keysInput.brake||0,pose?.dive||0)
 acc+=delta
 while(acc>=dt&&sail.ticks<finalTick){
  steer(sail,turn,brake);canopyFrames.push({...sail});acc-=dt
 }
 const time=sail.ticks*dt
 view.render(f,'chase',stable,time,{sail,gaze:gaze()})
 record.frame(now)
 if(!muted)audio.glide(time,(finalTick-sail.ticks)*dt,sail.bank,f.s,undefined,sail.brake)
 if(sail.ticks===finalTick){storage.setItem('rasante-vela-vista','1');finish()}
}
function tick(control){
 inputs.push([control.turn,control.dive])
 if(id==='landing'){
  if(web&&!f.opened&&control.pull>=1&&control.since>=flightStart)release()
  const opening=!!f.opened
  approachStep(f,{turn:control.turn,brake:web?control.dive:control.brake},autoLanding,view?.ground)
  if(!muted&&!opening&&f.opened)audio.deploy()
  history.push(landingFrame(f))
  return
 }
 step(f,control)
 if(trial?.key==='pass'&&Math.abs(f.s-2865)<1&&f.h< -4.45)f.tunnel=true
 if(trial?.key==='lives'&&f.crashes>=3&&f.reset===1){f.exhausted=true;f.done=true}
 lines.add(f,pass);pass.add(f)
 const signal=crossing(history.at(-1),f,pass.length,signalState)
 if(signal&&signText[signal]){signalState.at=f.t;signalState.text=signText[signal];signalState.kind=signal}
 history.push({...frame(f),chain:pass.length,wallMeters:lines.wallMeters,...signal&&{signal}})
}
let flightStart=0,landedAt=0
function animate(now){
 requestAnimationFrame(animate)
 const delta=clamp((now-last)/1000,0,.1);last=now
 turnHead(delta)
 if(web)camera.pump(now)
 if(state==='touchdown'){
  view.render(landingFrame(f),mode,stable);record.frame(now)
  if(now-landedAt>1200)finish()
  return
 }
 if(state==='split'){splitUpdate(delta);return}
 if(ending()){finalFlight(delta,now);return}
 if(state==='calibrate'){checkCalibration();return}
 if(state==='lesson'){showLesson(delta);return}
 if(state==='replay'){updateReplay(delta);if(state==='replay')record.frame(now);return}
 if(!['flight','ready','lost'].includes(state))return
 const control=read()
 if(state==='ready'&&departure<0){summitTime+=delta;audio.update(posed(),!muted&&!document.hidden,undefined,mode)}
 if(state==='ready'||state==='lost'){
  if(web){
   if(state==='ready'&&camera.blocked){calibration();return}
   countdown=control.ready&&!camera.blocked?countdown+delta:0
   if(state==='lost')$('progress').value=countdown
   else if($('#msg small'))$('#msg small').textContent=countdown?'Despegue en '+Math.max(1,Math.ceil((1.45-countdown)*2)):'Mantené el centro y mirá al frente'
   if(countdown>1.45)fly()
  }
 }else{
  if(control.lost||camera.blocked&&web){lost();return}
  acc+=delta
  while(acc>=dt&&departure<0){
   departure++;acc-=dt
   if(!muted&&departure===-Math.round(free/dt))audio.pushOff()
  }
  while(acc>=dt&&!f.done){
   const old=f.reset
   tick(control);acc-=dt
   if(!muted&&history.at(-1).signal)audio.signal(history.at(-1).signal,f)
   if(f.reset&&!old&&!muted)audio.note(true,f)
  }
  if(f.done){
   if(!muted)audio.note()
   if(f.exhausted||routes[id].drill||inCup&&id!=='valley'){
    if(id==='landing'&&f.landing){
     view.render(landingFrame(f),mode,stable)
     landedAt=now;record.frame(now);unhook()
     page('touchdown','<button class="landed" data-do="touchdownDone">'+(f.landing.dry?'Tierra':'Agua')+' · '+meters(f.landing.distance)+' del centro</button>')
    }else finish()
    return
   }
   pullAt=performance.now();keys.clear();finalHUD()
   view.render(f,mode,stable,0,{gaze:gaze()})
   return
  }
  if(id==='landing'&&f.opened){if(!muted)audio.glide(f.canopy.ticks*dt,4,f.canopy.bank,f.s,undefined,f.canopy.brake)}
  else audio.update(posed(),!muted&&!f.reset,undefined,mode)
  lag=delta>.023?lag+1:Math.max(0,lag-1)
  if(quality==='auto'&&!adaptive&&lag>65){
   lag=0
   if(view.rayTracing)view.setRayTracing(false)
   else{adaptive=true;view.resize('lite')}
  }
  syncHUD()
 }
 const ghost=state==='flight'&&departure===0&&show&&duel?atTime(opponent,f.t+f.penalty):null
 view.render(id==='landing'?landingFrame(f):posed(),mode,stable,0,{ghost,gaze:gaze()});record.frame(now)
 if(web)camera.presented(performance.now())
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='flight'||ending())pause();toast('Se interrumpió la imagen 3D.')})
canvas.addEventListener('webglcontextrestored',()=>toast('Imagen recuperada. Podés continuar.'))
home();requestAnimationFrame(animate)
if(location.search.includes('qa=1'))window.__flight={get current(){return {f,view,state,id,tandem,trial,goal,lines,pass,match,recap,category,touchMode,comfort,wide,angle,eyes,difficulty,departure,history,inputs,sail,canopyFrames,tracking,mode,pose:camera.pose,latency:camera.latency,cueDelay,assist,blocked:camera.blocked,web,stable,quality,replay,opponent,duel}},act,start,step,tick,syncHUD,landingFrame,finalHUD,highlight,frame,dt,prepare,fly,read,finish,
 show(flight,m){view.render(flight,m,stable)}}
