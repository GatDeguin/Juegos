import {advance,fresh,step,length,score,gates,sections,drops,clamp,speedOf} from './course.mjs'
import {lastRun,photo,record} from './review.js'
import {world} from './world.js'
import {camera} from './camera.js'
import {soundscape} from './audio.js'
import {artwork,icon} from './graphics.js'

const $=id=>document.getElementById(id),body=document.body
const touch=matchMedia('(pointer: coarse)').matches
const audio=soundscape(),cam=camera(cameraError)
const main=document.querySelector('main'),keys=new Set()
const videoMode=()=>mode==='ride'||mode==='start'
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem('torrente-'+k))??def}catch{return def}}
const write=(k,v)=>{try{localStorage.setItem('torrente-'+k,JSON.stringify(v))}catch{}}
const settings={rays:read('rays',true),color:read('color',0),vibrate:read('vibrate',false),sound:true,eco:read('eco',false),still:read('still',matchMedia('(prefers-reduced-motion: reduce)').matches),hud:read('hud',true)}
let mode='home',f=fresh(),view,loading,webcam=false,holding=false,disconnected=false
let pointer=0,drag=null,shotUntil=0,endNotice=0,elapsed=0,last=0,count=3,back='home'
// Preserve records from the former speed scale without comparing different races.
const recordKey='current-v3-'
let best=read(recordKey+'best',0),wasRecord=false
artwork(touch)
const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(s=>String(s).padStart(2,'0')).join(':')+','+Math.floor(t*10)%10
const button=(id,label,cls='action')=>'<button data-action="'+id+'" class="'+cls+'">'+label+'</button>'
const primary=(id,label)=>button(id,label,'action primary')
const link=(id,label)=>button(id,label,'text')
const row=(a,b)=>'<div class="row">'+a+'<strong>'+b+'</strong></div>'
const head=(s,caption='Torrente')=>'<div class="eyebrow"><i></i>'+caption+'</div><h2>'+s+'</h2>'
const options=()=>Object.entries({sound:'Sonido del río',eco:'Gráficos ligeros',rays:'Trazado de rayos en el agua',still:'Reducir movimiento',hud:'Mostrar indicadores',...(navigator.vibrate?{vibrate:'Vibración en impactos'}:{})}).map(([key,label])=>'<label>'+label+'<input type="checkbox" name="'+key+'" '+(settings[key]?'checked':'')+'></label>').join('')
const tape=lastRun()
const labels=['Contrarreloj','Práctica','Copa local']
let kind=0,practice=0,players=['Piloto 1','Piloto 2'],pilot=0,ranking=[]
let startAt=0,endAt=length,target=27,returnMode,returnHTML,reviewT=0,slow=true,writer
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function choice(id,label,items,index){
 return '<label>'+label+'<select id="'+id+'">'+items.map((x,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+safe(x)+'</option>').join('')+'</select></label>'
}
function format(){
 show('format',head('Modalidad')+choice('kind','Desafío',labels,kind)+'<div id="rules"></div>'+primary('confirm','Elegir modalidad')+link('back','Cancelar'))
 const names=players.slice()
 function explain(){
  const k=Number($('kind').value)
  const count=Number($('size')?.value??players.length-2)+2
  $('rules').innerHTML=k===0?'<p>2,4 km a contrarreloj. Cada puerta perdida suma 2 segundos. Encadená aciertos para ganar velocidad.</p>':k===1?
    choice('section','Tramo',sections.map(([s,name])=>name),practice)+'<p>Entrená un tramo con indicaciones de dirección. Podés repetirlo sin afectar tu récord.</p>':
    choice('size','Participantes',['2 pilotos','3 pilotos','4 pilotos'],count-2)+Array.from({length:count},(_,i)=>'<label>Turno '+(i+1)+'<input type="text" maxlength="16" value="'+safe(names[i]||'Piloto '+(i+1))+'"></label>').join('')+'<p>Un descenso por persona. Gana el menor tiempo con penalizaciones. La cámara se calibra en cada turno.</p>'
  $('rules').querySelectorAll('input').forEach((el,i)=>el.oninput=()=>names[i]=el.value)
  if($('size'))$('size').onchange=explain
 }
 $('kind').onchange=explain;explain()
}
function confirmFormat(){
 kind=Number($('kind').value)
 if(kind===1)practice=Number($('section').value)
 if(kind===2)players=Array.from($('rules').querySelectorAll('input'),(el,i)=>el.value.trim()||'Piloto '+(i+1))
 home()
}
function selectRun(){
 startAt=kind===1?sections[practice][0]:0
 endAt=kind===1?(sections[practice+1]?.[0]??length):length
 // Include the landing and its runout when a fast jump overshoots a section.
 if(kind===1)for(const [lip] of drops)if(lip>=startAt&&lip<endAt){
  endAt=Math.max(endAt,Math.min(gates.find(g=>g.s>lip).s-2,lip+82))
 }
 target=gates.filter(g=>g.s>=startAt&&g.s<endAt).length
 f=fresh(startAt);elapsed=0;tape.clear()
}
function media(){
 return '<div class="media">'+button('photo','Guardar foto','text')+(tape.duration>.26?button('watch','Repetición','text')+('MediaRecorder' in window&&$('world').captureStream?button('export','Guardar video','text'):''):'')+'</div>'
}
function picture(){view.render(f,0,false);photo($('world'),f.s)}
function playback(exporting=false){
 if(tape.duration<=.26)return
 returnMode=mode;returnHTML=$('content').innerHTML
 show('replay')
 $('cover').hidden=main.hidden=true
 $('review').hidden=false
 $('reviewLabel').textContent=exporting?'Grabando':'Repetición'
 reviewT=0;rewindAt=-1;slow=!exporting
 $('rate').hidden=exporting
 $('rate').textContent='½×'
 $('stop').textContent=exporting?'Cancelar':'Volver'
 last=performance.now()
 audio.open();audio.run(true)
 if(exporting){
  const fail=()=>{stopReview();toast('No se pudo exportar el video en este navegador.')}
  try{writer=record($('world'),audio,fail)}catch{fail()}
 }
}
function stopReview(save=false){
 if(mode!=='replay')return
 writer?.(save);writer=null
 $('review').hidden=true
 show(returnMode,returnHTML)
 view.render(f,0,false)
 if(save)toast('Repetición completa')
}
function toast(text){
 $('alert').textContent=text;$('alert').hidden=false
 setTimeout(()=>$('alert').hidden=true,2100)
}
function pad(){
 let gamepad
 try{gamepad=navigator.getGamepads?.()[0]}catch{return}
 if(!gamepad)return
 const axis=gamepad.axes[0]||0,b=gamepad.buttons
 return {turn:b[14]?.pressed?-1:b[15]?.pressed?1:Math.abs(axis)>.14?axis:0,paddle:b[0]?.pressed,brake:b[1]?.pressed,pause:b[9]?.pressed}
}
let pausedButton=false,rewindAt=-1,brakePointer=null
function resetInputs(){keys.clear();brakePointer=null;pointer=0;drag=null;shotUntil=0}
function show(state,html=''){
 mode=body.dataset.mode=state
 resetInputs()
 const running=videoMode()
 $('home').hidden=state!=='home'
 $('cover').hidden=running||['paused','result'].includes(mode)||(holding&&!['error','lost'].includes(mode))
 $('hud').hidden=!running
 $('pause').hidden=!running
 $('calibration').hidden=state!=='calibrate'
 $('content').innerHTML=html
 main.hidden=running||state==='home'
 main.scrollTop=0
 audio.run(running,state==='result')
 if(running||state==='home')document.activeElement?.blur()
 if(!running)$('notice').textContent=''
}
function home(){
 cam.stop();webcam=false;holding=false;f=fresh();pilot=0;ranking=[]
 $('currentMode').textContent=kind===1?labels[kind]+' · '+(practice+1):kind===2?labels[kind]+' · '+players.length:labels[kind]
 $('keyText').textContent=touch?'Jugar con pantalla táctil':'Jugar con teclado'
 show('home')
}
function help(){
 back=mode
 show('help',head('Cómo jugar')+
 '<p>Llegá al Lago Austral en el menor tiempo posible. La corriente te lleva. Esquivá las piedras y cruzá entre las <b>boyas amarillas</b>. Cada puerta que te saltees suma 2 segundos.</p>'+
 '<p>Si caés al agua, <b>usá el control de remar</b> al salir a la superficie para tirar de la cuerda. Cuanto más fuerte el golpe, más cuesta subir. Si esperás, recibís ayuda.</p>'+
 '<p><b>Webcam</b> · Bajá el hombro del lado al que querés girar. Bajá una mano desde el hombro para remar de ese lado. Una palada rápida da más impulso. Sostené ambas manos a la altura de los hombros para frenar. Podés jugar sentado.</p>'+
 '<p><b>Teclado</b> · Girá con ← → o A y D. Espacio rema en automático. Q y E reman a izquierda y derecha. Frená con S o ↓. Esc abre la pausa, la foto y la repetición.</p>'+
 '<p><b>Mando</b> · Usá la palanca izquierda, A para remar y B para frenar.</p>'+
 '<p><b>Pantalla táctil</b> · Mantené pulsado un lado para girar. Tocá el centro para remar. Apoyá dos dedos para frenar.</p>'+
 primary('back','Volver'))
}
function setup(){
 back=mode
 show('setup',head('Ajustes')+choice('paint','Gomón',['Naranja','Azul glaciar','Amarillo','Rojo'],settings.color)+options()+'<p class="fine">Los gráficos ligeros desactivan los reflejos y el trazado de rayos. Reducir movimiento suaviza las caídas y quita las gotas del lente.</p>'+primary('back','Listo'))
 syncRays()
}
function syncRays(){
 const box=main.querySelector('[name="rays"]')
 if(box){box.disabled=settings.eco;box.checked=settings.rays&&!settings.eco}
}
function apply(){
 const state=settings.sound
 $('sound').innerHTML=icon(state?'sound':'mute')
 $('sound').title=state?'Silenciar':'Activar sonido'
 $('sound').setAttribute('aria-label',$('sound').title)
 syncRays()
 view?.settings(settings.eco,settings.still,settings.color,settings.rays)
 for(const id of ['speed','clock','track'])$(id).hidden=!settings.hud
}
function set(key,v){
 settings[key]=v;if(key!=='sound')write(key,v)
 if(key==='sound')audio.set(v)
 apply()
 const box=document.querySelector('input[name="'+key+'"]')
 if(box)box.checked=v
}
function cameraError(reason){
 cam.stop()
 show('error',head('Sin cámara')+'<p>'+reason+'</p>'+primary('retry','Reintentar con webcam')+button('keyboard',holding?'Seguir sin cámara':'Jugar sin cámara')+link('home','Volver al inicio'))
}
function ready(){
 if(!loading)loading=world($('world'),()=>{
  cam.stop();disconnected=true
  show('lost',head('Se perdió la imagen')+'<p>El navegador interrumpió los gráficos 3D. Recargá el juego para volver a empezar.</p>'+primary('reload','Recargar'))
 }).then(v=>{
  view=v;apply()
  // Compile and submit all passes behind the calibration screen. A cold
  // driver can otherwise stall the first shoulder sample during countdown.
  if(mode==='calibrate')v.render(f,0,false)
  return v
 })
 return loading
}
async function begin(useCam,keep=false){
 if(disconnected)return location.reload()
 audio.open()
 webcam=useCam;holding=keep
 if(!keep)selectRun()
 cam.stop()
 if(useCam){
  show('calibrate')
  $('tip').textContent='Esperando permiso de cámara…';$('progress').style.width='0'
  cam.start()
 }else show('load',head('Preparando el río')+link('home','Cancelar'))
 try{
  await ready()
  if(!useCam&&mode==='load')countdown()
 }catch(e){
  console.error(e);cam.stop()
  show('lost',head('Gráficos no disponibles')+'<p>El juego necesita WebGL 2. Activá la aceleración gráfica en Chrome o Edge y recargá.</p>'+primary('reload','Recargar'))
 }
}
function countdown(){
 show('start');count=holding?2:3;last=0;elapsed=0;holding=true
 $('count').textContent=count
 $('notice').textContent=webcam?'Inclinate para girar · Subí y bajá la mano para remar':touch?'Tocá los lados para girar · Centro para remar':'← → para girar · Espacio para remar'
 $('lean').hidden=!webcam||!settings.hud
 drawUI()
 view.render(f,.016,false)
}
function pause(lost=false){
 if(!videoMode()&&mode!=='setup'&&mode!=='help'&&mode!=='calibrate')return
 if(webcam)cam.stop()
 holding=true
 show('paused',head('Pausa',sections[f.zone][1])+
  (lost?'<p>Perdí de vista tus hombros. Volvé al centro o seguí sin cámara.</p>':'')+
  primary('continue','Continuar')+button('restart','Reiniciar descenso')+
  (webcam?button('retry','Recalibrar webcam')+button('keyboard','Seguir sin cámara'):button('retry','Activar webcam'))+
  media()+'<div class="line">'+link('help','Cómo jugar')+link('setup','Ajustes')+link('home','Inicio')+'</div>')
}
function goBack(){
 if(mode==='calibrate'&&holding){cam.stop();webcam=false;pause();return}
 if((mode==='help'||mode==='setup')&&back==='paused'){pause();return}
 home()
}
function finish(){
 cam.stop();holding=false
 const result=score(f),pen=2*(target-f.passed)
 const maximum=row('Máxima en el río',Math.round(f.waterTop*3.6)+' km/h')+
  (f.top>f.waterTop+.5&&drops.some(([lip])=>lip>=startAt&&lip<f.s)?row('Con caída libre',Math.round(f.top*3.6)+' km/h'):'')
 const stats=row('Tiempo en el río',fmt(f.t))+row('Puertas cruzadas',f.passed+' / '+target)+row('Penalización','+'+pen+' s')+row('Mejor racha',f.streak)+row('Choques',f.hit)+maximum
 const time='<div class="result">'+fmt(result)+'</div>'
 let html
 if(kind===2){
  ranking.push({name:players[pilot],time:result})
  const next=pilot+1,final=next===players.length
  const table=ranking.slice().sort((a,b)=>a.time-b.time).map(({name,time},i)=>row((i+1)+' · '+safe(name),fmt(time))).join('')
  html=head(final?'Clasificación':'Turno completo','Copa local')+table+
   (final?primary('again','Revancha'):primary('next','Sigue '+safe(players[next])))
 }else if(kind===1){
  const key=recordKey+'practice-'+practice,record=read(key,0)
  if(!record||result<record)write(key,result)
  html=head(f.passed===target?'Tramo limpio':'Tramo completo',sections[practice][1])+time+
    row('Puertas',f.passed+' / '+target)+row('Choques',f.hit)+maximum+row('Mejor tiempo',fmt(read(key,result)))+
    primary('restart','Repetir tramo')+button('choose','Elegir tramo')
 }else{
  wasRecord=!best||result<best
  if(wasRecord){best=result;write(recordKey+'best',best)}
  html=head('Lago Austral',wasRecord?'Nuevo récord personal':'Descenso completo')+time+stats+row('Mejor tiempo',fmt(best))+primary('restart','Otra bajada')
 }
 show('result',html+media()+link('home','Volver al inicio'))
}
function nextPilot(restart){
 pilot=restart?0:pilot+1
 if(restart)ranking=[]
 show('handoff',head(safe(players[pilot]),'Turno '+(pilot+1)+' de '+players.length)+primary('webcam','Jugar con webcam')+button('keys','Jugar sin cámara')+link('home','Salir de la copa'))
}
function notice(text,life=1.1){
 if(!settings.hud&&mode==='ride')return
 if($('notice').textContent!==text)$('notice').textContent=text
 endNotice=f.t+life
}
function cue(key,state,slowMotion=false){
 const hit=key==='rock'||key==='bank'||key==='land'
 const side=key==='splash'||key==='surface'?state.spillSide*.73:key==='stroke'?state.side*.68:hit?state.impactSide*.81:state.turn
 const energy=key==='stroke'?state.effort:hit?.46+.54*state.force:1
 audio.effect(key,side,energy,slowMotion)
}
function event(key,n){
 if(key!=='zone')f.sound=key
 const hit=key==='rock'||key==='bank'||key==='land'
 cue(key,f)
 if(hit&&settings.vibrate)navigator.vibrate?.(Math.round(25+52*f.force))
 if(key==='finish')return
 if(key==='rock'||key==='bank')notice(key==='rock'?'¡Roca!':'¡Orilla!',.86)
 if(key==='gate')notice('Puerta '+(f.next-f.first)+'  ✓'+(n>=2?'   ·   Racha ×'+n:''),.69)
 if(key==='miss')notice('Puerta perdida   +2 s',.94)
 if(key==='splash')notice('¡Al agua!',.58)
 if(key==='jump')notice('Salto de '+n+' m',.95)

}
function drawUI(){
 $('value').textContent=Math.round(3.6*speedOf(f))
 $('value').style.color=f.power>.4?'var(--acid)':'white'
 $('time').textContent=fmt(score(f))
 $('points').textContent=f.passed+' / '+target
 $('metres').textContent=Math.floor(f.s)+' m'
 $('zone').textContent=sections[f.zone][1]
 $('track').querySelector('i').style.width=(f.s-startAt)/(endAt-startAt)*100+'%'
 $('lean').firstChild.style.left=50+f.turn*49+'%'
 if(mode==='ride'&&f.t>endNotice)$('notice').textContent=''
 if(kind===1&&mode==='ride'&&!f.spill&&settings.hud&&f.t>endNotice){
  const gate=gates[f.next]
  if(gate&&gate.s<endAt&&gate.s-f.s<Math.max(54,f.speed*4.6)){
   const diff=gate.u-f.u-.2*f.vel
   notice(Math.abs(diff)<gate.w*.66?'Mantené la línea':diff<0?'←  Girá a la izquierda':'Girá a la derecha  →',.13)
  }
 }
 const next=drops.find(([s])=>s>=f.s&&s-f.s<Math.max(38,f.speed*3.8))
 if(mode==='ride'&&f.spill>=1.065&&settings.hud){
  const control=webcam?'Remá':touch?'Mantené el centro':pad()?'Mantené A':'Mantené Espacio'
  const progress=Math.floor(clamp((f.spill-1.065)/.725)*20)*5
  const action=f.assist>.5&&f.haul<.3?'Subiendo con ayuda':control+' para subir'
  notice(progress===100?'¡A bordo!':action+' · '+progress+'%',.14)
 }else if(mode==='ride'&&!f.spill&&next&&settings.hud)notice('Cascada   ·   '+Math.ceil(next[0]-f.s)+' m',.1)
 else if(mode==='ride'&&f.braking>.56&&settings.hud)notice('Frenando',.16)
 $('splash').style.opacity=String(1-f.impact*.45)
}
function frame(now){
 requestAnimationFrame(frame)
 const dt=clamp((now-last)/1000,0,.1)
 last=now
 if(mode==='replay'){
  reviewT+=dt*(slow?.5:1)
  const state=tape.at(reviewT)
  $('review').querySelector('progress').value=reviewT/tape.duration
  for(let i=rewindAt+1;i<=Math.min(Math.floor(reviewT*120),Math.round(tape.duration*120)-1);i++){
   const a=tape.at((i+.1)/120)
   if(a.sound)cue(a.sound,a,slow)
   rewindAt=i
  }
  view.render(state,dt,false);audio.frame(state)
  if(reviewT>=tape.duration)stopReview(!!writer)
  return
 }
 const game=pad()
 if(game?.pause&&!pausedButton){
  if(videoMode())pause()
  else if(mode==='paused')actions.continue()
 }
 pausedButton=!!game?.pause
 if(mode==='calibrate'||videoMode())cam.pump(now)
 const sample=cam.rower.read(now)
 if(mode==='calibrate'){
  $('progress').style.width=(sample.visible?cam.rower.progress*100:0)+'%'
  if(cam.active)$('tip').textContent=!cam.ready?'Iniciando detector…':!sample.visible?'Ubicá ambos hombros en el cuadro':!sample.ready?'Mantené los hombros quietos…':'¡Listo!'
  if(sample.ready&&view)countdown()
  return
 }
 if(!videoMode())return
 if(webcam&&sample.lost){pause(true);return}
 if(mode==='start'){
  count-=dt
  $('count').textContent=Math.max(1,Math.ceil(count))
  if(count<=0){
   body.dataset.mode=mode='ride'
   $('count').textContent=''
   $('notice').textContent=''
   notice(kind===2?'Turno de '+players[pilot]:kind===1?'Seguí la línea entre boyas':'Pasá entre las boyas amarillas',1.35)
  }
  audio.frame(f)
  // Keep the river moving with the raft held at the start.
  // Keep the wave and spray clocks frozen when resuming a paused run.
  view.render(f.t>0?f:{...f,t:-count},dt,false)
  return
 }
 const left=keys.has('ArrowLeft')||keys.has('KeyA'),right=keys.has('ArrowRight')||keys.has('KeyD')
 const turn=Number(right)-Number(left)||pointer||game?.turn||(webcam?sample.turn:0)
 const gesture=webcam&&sample.paddle
 const side=keys.has('KeyQ')?-1:keys.has('KeyE')?1:gesture?sample.side:0
 const brake=brakePointer!==null||keys.has('KeyS')||keys.has('ArrowDown')||game?.brake||(webcam&&sample.brake)
 const pullCenter=f.spill&&drag!==null&&!pointer&&brakePointer===null
 const paddle=pullCenter||side!==0||keys.has('Space')||keys.has('ArrowUp')||now<shotUntil||game?.paddle
 const input={turn,paddle,side,strength:gesture?sample.strength:1,brake}
 elapsed+=dt
 while(elapsed>=step&&!f.done){
  f.sound=''
  advance(f,input,step,event);elapsed-=step
  if(f.s>=endAt&&kind===1){f.s=endAt;f.done=true}
  tape.add(f)
 }
 audio.frame(f);view.render(f,dt);drawUI()
 if(f.done)finish()
}
const actions={
 format,confirm:confirmFormat,photo:picture,watch:()=>playback(),export:()=>playback(true),stop:()=>stopReview(),
 rate:()=>{slow=!slow;$('rate').textContent=slow?'½×':'1×'},
 next:()=>nextPilot(false),again:()=>nextPilot(true),choose:format,
 webcam:()=>begin(true),keys:()=>begin(false),keyboard:()=>begin(false,holding),setup,how:help,help,home,back:goBack,
 pause:()=>pause(),continue:()=>webcam&&(!cam.active||!cam.rower.read(performance.now()).ready)?begin(true,true):countdown(),
 retry:()=>begin(true,holding),restart:()=>begin(webcam),reload:()=>location.reload(),
 sound:()=>set('sound',!settings.sound),
 full:async()=>{try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{$('alert').textContent='Pantalla completa no disponible';$('alert').hidden=false;setTimeout(()=>$('alert').hidden=true,2300)}}
}
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement
 $('full').innerHTML=icon(full?'exit':'full')
 $('full').title=full?'Salir de pantalla completa':'Pantalla completa'
 $('full').setAttribute('aria-label',$('full').title)
})
if(!document.fullscreenEnabled)$('full').hidden=true
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(btn)actions[btn.dataset.action||btn.id]?.()
})
main.addEventListener('change',e=>{if(e.target.id==='paint')set('color',Number(e.target.value));if(e.target.type==='checkbox')set(e.target.name,e.target.checked)})
window.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.target.matches?.('input[type=text],select')&&e.code!=='Escape')return
 if(e.code==='Escape'||e.code==='KeyP'){
  if(mode==='replay'){stopReview();return}
  if(videoMode())pause()
  else if(mode==='paused')actions.continue()
  else if(mode!=='home'&&mode!=='lost')goBack()
  return
 }
 if(e.code==='KeyM'){actions.sound();return}
 if(e.code==='KeyF'){actions.full();return}
 if(mode==='home'&&e.code==='Enter'&&document.activeElement===body){begin(false);return}
 if(mode==='home'&&e.key==='?'){help();return}
 if(!videoMode())return
 if(['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD','KeyS','ArrowDown','KeyQ','KeyE'].includes(e.code)){
  e.preventDefault();keys.add(e.code)
  if(e.code==='Space')shotUntil=performance.now()+190
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function steer(x){
 const ratio=x/innerWidth-.5
 pointer=Math.abs(ratio)<.129?0:clamp(ratio*3.25,-1,1)
}
window.addEventListener('pointerdown',e=>{
 if(!videoMode()||e.target.closest('button'))return
 if(drag!==null){brakePointer=e.pointerId;return}
 steer(e.clientX);drag=e.pointerId
 if(!pointer)shotUntil=performance.now()+340
})
window.addEventListener('pointermove',e=>{if(e.pointerId===drag)steer(e.clientX)})
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{if(e.pointerId===drag){drag=null;pointer=0;brakePointer=null}
 if(e.pointerId===brakePointer)brakePointer=null})
window.addEventListener('blur',resetInputs)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&mode==='replay')stopReview()
 if(document.hidden&&videoMode())pause()
 if(document.hidden&&mode==='calibrate')goBack()
 if(document.hidden&&cam.active)cam.stop()
})
window.addEventListener('pagehide',()=>cam.stop())
window.addEventListener('resize',()=>{if(view&&['result','paused'].includes(mode))view.render(f,0,false)})
if(location.hash==='#qa')window.torrente={
 get rays(){return view?.rays},get state(){return f},get mode(){return mode},get camera(){return cam},get stats(){return view?.stats},
 seek(s){f=fresh(s);f.t=s/20;view.render(f,0,false);drawUI()}
}
apply()
if(!settings.sound)audio.set(false)
requestAnimationFrame(frame)
