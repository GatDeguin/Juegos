import { world } from './world.js'
import { Pose } from './camera.js'
import { race, advance, time, gates, cones, BONUS, LENGTH, sectors } from './route.js'
import { Audio } from './audio.js'
import { replay, snapshot } from './replay.js'

const $=id=>document.getElementById(id)
const show=(id,yes)=>$(id).hidden=!yes
const write=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const icon=(id,name,label)=>{
  $(id).querySelector('use').setAttribute('href','#'+name)
  $(id).setAttribute('aria-label',label)
}
const audio=new Audio()
const activeKeys=new Set(), held=new Map()
const touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches
if(touch){
  icon('manual','touch','Jugar con controles táctiles')
  $('manual').querySelector('span').textContent='Control táctil'
}
const panels=['instructions','calibration','pauseMenu','result','unavailable','setup']
let replayReturn='result'
const reel=replay($('game'),$,()=>{
  if(replayReturn==='pauseMenu'){view.draw(r);pause()}
  else change('result')
},audio)
function volume(value){
  const n=Math.min(100,Math.max(0,Math.round(value)))
  $('volume').value=n
  write('volumeText',n+' %')
  audio.level(n/100)
  const audible=audio.enabled&&n>0
  icon('audio',audible?'sound':'muted',audible?'Silenciar':'Activar sonido')
}
const volumeKey='peralte:volume'
try{
  const value=localStorage.getItem(volumeKey)
  if(+value>0&&Number.isFinite(+value))volume(+value)
}catch{}
$('volume').oninput=()=>{
  if(!audio.enabled&&+$('volume').value>0)audio.toggle()
  volume(+$('volume').value)
  try{localStorage.setItem(volumeKey,$('volume').value)}catch{}
}
$('volume').onchange=()=>{
  if(audio.enabled&&audio.volume){audio.start();audio.cue('pass')}
}
const setup=['format','quality','tracing','response','stability','guidance','pilot1','pilot2']
const defaults=Object.fromEntries(setup.map(id=>[id,$(id).value]))
let preferences={...defaults}
try{
  const saved=JSON.parse(localStorage.getItem('peralte:settings'))
  for(const k of ['quality','tracing','response','stability','guidance']){
    if([...$(k).options].some(a=>a.value===saved?.[k]))preferences[k]=saved[k]
  }
}catch{}
const turns=[]
const practice=()=>preferences.format==='practice'
const duel=()=>preferences.format==='duel'
const maxGates=()=>practice()?8:gates.length
const name=i=>preferences['pilot'+(i+1)]
function describe(){
  show('pilots',$('format').value==='duel')
  write('modeHelp',({solo:'1,8 km · 24 puertas. Mejorá tu tiempo con cada pasada limpia.',
    duel:'Dos personas, una bajada cada una. Gana el menor tiempo con bonificaciones. La webcam se calibra en cada turno.',
    practice:'Los últimos 600 m · 8 puertas. Practicá la llegada sin afectar tu récord.'})[$('format').value])
}
$('format').onchange=describe
$('configure').onclick=()=>{
  for(const k of setup)$(k).value=preferences[k]
  describe();change('setup')
}
$('apply').onclick=()=>{
  for(const k of setup)preferences[k]=$(k).value.trim()||defaults[k]
  const {quality,tracing,response,stability,guidance}=preferences
  try{localStorage.setItem('peralte:settings',JSON.stringify({quality,tracing,response,stability,guidance}))}catch{}
  write('currentMode',duel()?'Duelo · 2 turnos':practice()?'Práctica · 600 m':'')
  show('currentMode',duel()||practice());home()
}
const key='peralte:punta-dorada:v1'
let best=0
try{best=Number(localStorage.getItem(key))||0}catch{}
let state='home',view,r,mode='manual',helpReturn='home',lost=false
let then=0,wait=0,notice=0,resuming=false,count=0,loop=0,readyAt=null

function clearKeys(){
  activeKeys.clear()
  for(const button of held.values())button.classList.remove('held')
  held.clear()
}
function change(next){
  state=document.body.dataset.state=next
  const playing=state==='run'||state==='countdown'
  document.body.toggleAttribute('data-game',!!r&&state!=='unavailable')
  show('home',state==='home')
  show('shade',panels.includes(state))
  for(const panel of panels)show(panel,panel===state)
  $('hud').classList.toggle('minimal',preferences.guidance==='road')
  show('hud',playing);show('start',state==='countdown');show('stop',playing)
  show('tools',playing||state==='home')
  show('tracking',mode==='camera')
  show('touchpad',mode==='manual'&&touch)
  show('record',!!best)
  if(best)write('record','Récord  ·  '+time(best))
  clearKeys()
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  if(!playing){audio.update(null);cancelAnimationFrame(loop)}
  if(state==='home')$('game').style.visibility=''
}
function home(){
  pose.stop()
  turns.length=0
  r=null;mode='manual';change('home')
}
function pause(reason='',broken=false){
  if(!r&&!broken)return
  change('pauseMenu')
  write('pauseTitle',reason?'Webcam':'Pausa')
  write('problem',reason);show('problem',!!reason)
  show('resume',!broken);show('again',!!r&&!broken)
  show('photo',!!r&&!broken)
  show('reviewFall',!!r&&!broken&&reel.hasFall())
  show('retry',mode==='camera')
  write('retry',broken?'Reintentar webcam':'Recalibrar webcam')
  show('switch',mode==='camera');write('switch',r?'Continuar sin cámara':'Jugar sin cámara')
}
function help(){
  helpReturn=state;change('instructions')
}
function notify(msg,bad=false,seconds=1.04){
  write('message',msg)
  $('message').classList.toggle('bad',bad)
  notice=seconds
}
function finish(){
  const total=r.t-BONUS*r.hits
  const record=!practice()&&(!best||total<best)
  if(record){
    best=total
    try{localStorage.setItem(key,String(best))}catch{}
  }
  pose.stop()
  reel.remember(r);show('watch',reel.ready())
  show('lastFall',reel.hasFall())
  if(duel())turns.push({name:name(turns.length),total})
  const next=duel()&&turns.length===1
  show('standings',duel())
  if(duel()){
    const rows=turns.slice().sort((a,b)=>a.total-b.total)
    const winner=next?'Sigue '+name(1):time(rows[0].total)===time(rows[1].total)?'Empate':'Ganó '+rows[0].name
    write('standings',winner+'\n'+rows.map((item,i)=>(i+1)+'. '+item.name+'   '+time(item.total)).join('\n'))
  }
  write('finishTitle',practice()?'¡Práctica lista!':next?'Primer turno':duel()?'Resultado':'¡Llegaste!')
  $('replay').querySelector('span').textContent=next?'Siguiente turno':duel()?'Revancha':'Otra bajada'
  write('finalTime',time(total))
  write('best',practice()?'La caleta · 600 m':record?'¡Nuevo récord personal!':'Tu récord · '+time(best))
  $('summary').innerHTML=[
    ['Tiempo de bajada',time(r.t)],['Puertas',r.hits+' / '+maxGates()],['Mejor racha',r.longest],['Pasos centrados',r.centers],
    ['Bonificación','−'+(BONUS*r.hits).toFixed(1).replace('.',',')+' s'],
    ['Velocidad máxima',Math.round(r.peak*3.6)+' km/h'],['Conos tocados',r.strikes],['Caídas',r.falls]
  ].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')
  change('result')
}
function event(type,hit){
  if(type==='fall')notify(r.fall.kind==='edge'?'¡Caída en la banquina!':'¡Caída!',true,1.29)
  if(type==='land'||type==='palm')audio.touch(type,hit)
  if(type==='recover')notify('De vuelta en pista',false,.83)
  if(r.fall)return
  if(type==='sector')notify(sectors[r.sector],false,1.6)
  if(type==='edge'){notify('Volvé al asfalto',true);audio.cue('edge',.3+.42*r.shake,Math.sign(r.x))}
  if(type==='miss')notify('Puerta perdida',true,.7)
  if(type==='crash'){
    const hit=r.impacts.get(r.cone)
    notify(hit.power<.55?'Roce':'¡Cono!',true)
    audio.cue('crash',hit.power,hit.side)
  }
  if(type==='pass'){
    const gate=gates[r.gate-1]
    notify(r.chain>1?'Racha ×'+r.chain+'   −1,5 s':'−1,5 s')
    audio.cue('pass',1,(r.x-gate.x)/gate.half)
  }
  if(type==='finish'){audio.cue('finish');finish()}
}
function start(newRace=true){
  if(lost){pose.stop();change('unavailable');return}
  audio.start()
  if(newRace||!r){
    r=race();reel.reset()
    if(practice())Object.assign(r,{s:1200,sector:2,gate:16,cone:cones.findIndex(c=>c.s>=1200)})
  }
  try{
    view??=world($('game'))
    view.configure(preferences);view.resize();view.draw(r)
  }catch(e){
    console.error(e);pose.stop();change('unavailable');return
  }
  resuming=!newRace
  change('countdown')
  count=0;wait=resuming?2:3
  write('hint',resuming?'Retomá el descenso':mode==='camera'?'Inclinate para girar  ·  Pasá entre las banderas turquesas':
    touch?'Mantené las flechas para girar  ·  Buscá las banderas turquesas':'←  →  para girar     ·     ↑  para acelerar     ·     ↓  para frenar')
  notify('')
  if(duel())write('hint',name(turns.length)+' · '+$('hint').textContent)
  updateHud()
  then=performance.now()
  readyAt=then
  cancelAnimationFrame(loop)
  loop=requestAnimationFrame(frame)
}
const pose=new Pose(document.querySelector('video'),(msg,f)=>{
  write('status',msg)
  $('calProgress').style.transform='scaleX('+f+')'
  if(f===1&&state==='calibration')start(!r)
},error=>pause(error,true))
function webcam(){
  mode='camera'
  pose.sensitivity=Number(preferences.response)
  audio.start()
  change('calibration')
  if(pose.stream&&pose.base)pose.calibrate()
  else pose.start()
}
function manual(){
  pose.stop();mode='manual';start(!r)
}
function readInput(){
  if(mode==='camera'&&performance.now()-pose.seen>250)return {steer:0,brake:0,tuck:0}
  const has=(a,b)=>activeKeys.has(a)||activeKeys.has(b)||(held.size>0&&[...held.values()].some(btn=>btn.dataset.key===a))
  const steering=+has('ArrowRight','KeyD')-has('ArrowLeft','KeyA')
  return {steer:steering||pose.input.steer,brake:+(has('ArrowDown','KeyS')||activeKeys.has('Space'))||pose.input.brake,
    tuck:+has('ArrowUp','KeyW')||pose.input.tuck}
}
function updateHud(){
  write('speed',String(Math.round(r.v*3.6)))
  write('timer',time(r.t))
  write('distance',Math.max(0,Math.ceil(LENGTH-r.s)).toLocaleString('es-AR')+' m')
  write('score',r.hits+' / '+maxGates())
  write('pace',r.fall?(r.t-r.fall.t<1.55?'Caída':'Recuperando'):r.edge?'Banquina':r.slide>.22?'Derrape':r.brake>.25?'Frenando':r.launch>0&&r.launch<.8?'Impulso':r.tuck>.36?'Aerodinámica':'')
  $('progress').style.transform='scaleX('+(practice()?(r.s-1200)/600:r.s/LENGTH)+')'
  if(mode==='camera'){
    $('lean').style.left=(50+pose.input.steer*48)+'%'
    write('pose',performance.now()-pose.seen>500?'Buscando…':pose.input.brake?'Freno':pose.input.tuck>.4?'Impulso':'')
  }
}
function frame(now){
  if(!['countdown','run'].includes(state))return
  // Compilar mapas y programas puede retener el primer cuadro. El detector
  // tiene que entregar una postura reciente antes de descontar la largada.
  if(now<readyAt){loop=requestAnimationFrame(frame);return}
  if(mode==='camera'&&now-Math.max(readyAt,pose.seen)>1750){
    pause('Perdí de vista tus hombros. Volvé al centro y continuá o recalibrá la cámara.')
    return
  }
  if(state==='run')view.budget(now-then)
  let dt=Math.max(0,Math.min(.16,(now-then)*.001))
  then=now
  if(state==='countdown'){
    if(count!==Math.ceil(wait)){
      count=Math.ceil(wait)
      write('count',String(count));audio.cue('count')
    }
    if(mode!=='camera'||now-pose.seen<500)wait-=dt
    if(wait<=0){
      state=document.body.dataset.state='run';show('start',false)
      audio.cue('start');notify(resuming?'¡Vamos!':'¡Ya!',false,.65)
    }
  }else{
    const input=readInput()
    notice-=dt
    if(notice<=0)write('message','')
    advance(r,input,dt,event)
    if(r.finish)return
    reel.remember(r)
    audio.update(r)
  }
  if(state==='run')view.draw(r)
  updateHud()
  loop=requestAnimationFrame(frame)
}
$('manual').onclick=manual
$('webcam').onclick=webcam
$('resume').onclick=()=>start(false)
$('again').onclick=()=>start(true)
$('retry').onclick=webcam
$('replay').onclick=()=>{if(turns.length===2)turns.length=0;r=null;mode==='camera'?webcam():manual()}
function watch(fall){
  replayReturn=state
  change('cinema');reel.play(view,r,fall)
}
$('watch').onclick=()=>watch(false)
$('lastFall').onclick=$('reviewFall').onclick=()=>watch(true)
$('photo').onclick=()=>snapshot($('game'),view,r)
$('stop').onclick=()=>pause()
for(const button of document.querySelectorAll('[data-action]')){
  button.onclick={exit:home,how:help,back:()=>change(helpReturn),switch:manual}[button.dataset.action]
}
$('audio').onclick=()=>{
  if(!audio.volume){
    volume(80)
    try{localStorage.setItem(volumeKey,'80')}catch{}
    audio.enabled=false
  }
  audio.toggle()
  icon('audio',audio.enabled?'sound':'muted',audio.enabled?'Silenciar':'Activar sonido')
}
show('fullscreen',document.fullscreenEnabled)
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{}
}
document.onfullscreenchange=()=>icon('fullscreen',document.fullscreenElement?'small':'full',document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa')
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(['run','countdown'].includes(state)){
    if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)){
      e.preventDefault();activeKeys.add(e.code);return
    }
    if(!e.repeat&&['Escape','KeyP'].includes(e.code))pause()
  }else if(!e.repeat&&e.code==='Escape'){
    if(state==='cinema')reel.close()
    else if(state==='instructions')change(helpReturn)
    else if(state==='pauseMenu'&&!$('resume').hidden)start(false)
    else home()
  }else if(state==='home'&&e.key==='?')help()
  else if(!e.repeat&&e.code==='Enter'&&e.target===document.body){
    if(state==='home')manual()
    else if(state==='pauseMenu'&&!$('resume').hidden)start(false)
    else if(state==='result')$('replay').click()
  }
})
window.addEventListener('keyup',e=>activeKeys.delete(e.code))
for(const btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    held.set(e.pointerId,btn)
    btn.classList.add('held')
  }
  btn.onlostpointercapture=e=>{held.delete(e.pointerId);btn.classList.remove('held')}
}
window.addEventListener('blur',clearKeys)
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  if(['run','countdown'].includes(state))pause()
  if(state==='calibration')home()
  if(state==='cinema')reel.close()
})
window.addEventListener('pagehide',()=>{pose.stop();audio.update(null)})
window.addEventListener('pageshow',e=>{if(e.persisted)home()})
window.addEventListener('resize',()=>{
  if(r&&view&&!lost){view.resize();view.draw(r)}
})
$('game').addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;pose.stop();change('unavailable')
})
$('game').addEventListener('webglcontextrestored',()=>{lost=false;home()})
change('home')
