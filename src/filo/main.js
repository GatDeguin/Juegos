import {course,boards,routeLine,bestTurn,initial,simulate,dt,frameStep,clamp,mix,routes,zoneNames} from './mountain.js'
import {createView} from './view.js'
import {Coach,tracker,skeleton} from './pose.js'
import {RaisedHands} from '../vision/raised-hands.mjs'
import {sound} from './audio.js'
const $=id=>document.getElementById(id),ui=(id,fn)=>$(id).onclick=fn
const assets=JSON.parse($('assets').textContent)
for(const name of ['mapa','intro','alba','taller'])document.documentElement.style.setProperty('--'+name,'url("'+assets[name]+'")')
const saved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('filo.'+key))??fallback}catch{return fallback}}
const save=(key,v)=>{try{localStorage.setItem('filo.'+key,JSON.stringify(v))}catch{}}
const o={coat:'#d62e12',board:'#fff2d9',stance:'regular',seated:false,cam:0,stable:matchMedia('(prefers-reduced-motion:reduce)').matches,quality:innerWidth<700?'eco':'alta',assist:true,sens:100,...saved('options',{}),sound:true}
if(!Number.isInteger(o.shape)||!boards[o.shape])o.shape=0
const audio=sound()
const continueHands=new RaisedHands()
let endTimeout
const lineOptions=['Suave','Clara','Oculta']
if(!lineOptions.includes(o.lineHelp))o.lineHelp=lineOptions[0]
const waiting=()=>delay>.15
let page='intro',view,route=0,c,s,coach,cam=false,mode=o.cam,keys=new Set(),jump=false,bank=0,record=[],turn=0,delay=0,toast=0
let resumePage='controls',stopped=false,replayMode=2,rate=1,at=0,orbit=0,frame=0,fall='',ended=false,elapsed=0,penalty=0
let held={},noticeTimer,sequence=0,calibration=false,loadError=false
const guideCam='Inclinate para doblar. Levantá ambas manos para frenar. Flexioná y enderezate para saltar. En el aire, girá el torso o acercá una mano a la rodilla.'
const guideManual='← → girar · ↓ frenar · ↑ acelerar · Espacio cargar y soltar el salto · G agarrar · A/D rotar en el aire · V cambiar cámara · H ocultar o mostrar los datos · Esc pausa. Mando con palanca, A, B, X e Y.'
function notify(msg){
 $('notice').textContent=msg;$('notice').hidden=false;clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>$('notice').hidden=true,3600)
}
function labels(){
 save('options',o)
 $('camSelect').textContent='Vista · '+(o.cam?'POV':'Tercera persona')
 $('shape').hidden=route===5
 $('shape').textContent='Perfil · '+boards[o.shape].label
 $('stance').textContent='Pie adelante · '+(o.stance==='regular'?'Izquierdo':'Derecho')
 $('seated').textContent='Postura · '+(o.seated?'Sentado':'De pie')
 $('clean').textContent='Datos en pantalla · '+(o.clean?'No':'Sí')
 $('hud').classList.toggle('clean',!!o.clean)
 $('stable').textContent='Cámara · '+(o.stable?'Estable':'Dinámica')
 $('assist').textContent='Ayuda de giro · '+(o.assist?'Sí':'No')
 $('quality').textContent='Gráficos · '+o.quality
 $('sound').textContent=o.sound?'Sonido ✓':'Silencio'
 $('sens').value=o.sens
 $('lineHelp').textContent='Guía de Escuela · '+o.lineHelp
 for(const el of document.querySelectorAll('[data-color]'))el.setAttribute('aria-pressed',el.dataset.color===o[el.dataset.prop])
 $('guide').textContent=cam?guideCam:guideManual
 $('instructions').textContent=guideCam+' '+guideManual
}
function change(next){
 clearTimeout(endTimeout)
 page=next
 document.body.dataset.page=next
 for(const el of document.querySelectorAll('.page'))el.hidden=el.id!==next
 const game=['hud','pausePage','replay'].includes(page)||page==='settings'&&resumePage==='pausePage'
 $('world').hidden=!(game||page==='shop')
 $('top').hidden=game&&page!=='pausePage'&&page!=='settings'
 $('backdrop').hidden=game
 $('notice').hidden=true
 $('handsNext').hidden=!cam||next!=='pausePage'&&next!=='end'
 if(!$('handsNext').hidden){
  const label=next==='end'?'otra bajada':fall?'rebobinar':'seguir'
  const box=$(next).querySelector('.inner')
  box.insertBefore($('handsNext'),$(next==='end'?'watch':fall?'rewind':'resume'))
  $('handsLabel').textContent='Levantá las dos manos para '+label
  $('handsMeter').value=0
  // Give a solo rider time to launch another run without needing a mouse.
  if(next==='end')endTimeout=setTimeout(stopCam,30000)
 }
 if(next!=='hud'){keys.clear();jump=false;audio.play(null)}
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function clock(t){
 const n=Math.floor(t*100)
 return String(Math.floor(n/6000)).padStart(2,'0')+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
async function initView(){
 if(!view){
  view=createView($('world'),assets);view.resize(o)
  view.ready.catch(()=>loadError=true)
 }
 await view.ready
}
function mapLine(history){
 const dest=history?$('end'):$('map')
 dest.prepend($('itinerary'))
 const xy=routeLine(history?c:course(route),history)
 $('line').style.stroke=history?'#fff':'#ff4614'
 $('line').setAttribute('d','M'+xy.map(p=>p.join(',')).join(' L'))
 for(const [id,p] of [['origin',xy[0]],['dest',xy.at(-1)]]){
  $(id).setAttribute('cx',p[0]);$(id).setAttribute('cy',p[1])
 }
}
function pick(i){
 route=i
 for(const [j,b] of Array.from($('routes').children).entries())b.setAttribute('aria-pressed',j===route)
 const [name,d,h,sub]=routes[i]
 $('routeDetails').textContent=(d/1000).toLocaleString('es-AR')+' km   /   '+h+' m ↓   ·   '+sub
 $('picked').textContent=name
 mapLine()
}
function menu(){
 changing=false;sequence++;stopCam();change('map');pick(route)
}
function shop(){
 changing=false
 change('shop');turn=0;labels()
 initView().catch(()=>notify('No se pudo iniciar WebGL 2. Activá la aceleración gráfica y recargá.'))
}
routes.forEach(([name],i)=>{
 const b=document.createElement('button')
 b.textContent=name;b.onclick=()=>pick(i);$('routes').append(b)
})
for(const [id,prop,colors] of [
 ['coats','coat',{'Bermellón':'#d62e12',Marfil:'#e9dec6',Azul:'#1062bb',Grafito:'#273342'}],
 ['boards','board',{'Marfil':'#fff2d9',Bermellón:'#df371b',Agua:'#26c5c0',Negro:'#151f29'}]
])for(const [name,value] of Object.entries(colors)){
 const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name)
 b.dataset.color=value;b.dataset.prop=prop;b.style.background=value
 b.onclick=()=>{o[prop]=value;labels()};$(id).append(b)
}
ui('begin',()=>{audio.init(o.sound);audio.ping('start');menu()})
ui('mapHome',()=>change('intro'));ui('next',shop);ui('kit',shop)
ui('back',menu);ui('ready',()=>change('controls'))
ui('rotate',()=>turn+=Math.PI/2)
ui('shape',()=>{o.shape=(o.shape+1)%boards.length;labels()})
ui('stance',()=>{o.stance=o.stance==='regular'?'goofy':'regular';labels()})
ui('camSelect',()=>{o.cam=1-o.cam;labels()})
ui('lineHelp',()=>{o.lineHelp=lineOptions[(lineOptions.indexOf(o.lineHelp)+1)%lineOptions.length];labels()})
for(const k of ['stable','assist','seated','sound','clean'])ui(k,()=>{
 o[k]=!o[k];labels()
 if(k==='sound'){audio.init(o.sound);audio.ping('gate')}
})
ui('full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Pantalla completa no disponible')}})
if(!document.fullscreenEnabled)$('full').hidden=true
for(const id of ['config','pauseConfig'])ui(id,()=>{resumePage=page;change('settings')})
ui('quality',()=>{o.quality=({eco:'alta',alta:'ultra',ultra:'eco'})[o.quality];view?.resize(o);labels()})
$('sens').oninput=e=>{o.sens=+e.target.value;save('options',o)}
ui('done',()=>change(resumePage))
let stamp=0,changing=false
function feedCamera(points,now){
 if(!cam)return
 if(page==='cal')skeleton($('bones'),points)
 coach.feed(points,now)
 const action=page==='pausePage'?(fall?'rewind':'resume'):page==='end'?'again':null
 const live=now===coach.last&&!coach.recovering
 const fire=continueHands.feed(action&&!live?null:points,now,action,performance.now())
 if(action){
  $('handsMeter').value=continueHands.progress
  if(fire){
   if(action==='again')begin(true)
   else $(action).click()
  }
  return
 }
 if(page==='cal'){
  const ok=coach.last===now
  $('ask').textContent=ok?['Quedate en el centro','Inclinate a la derecha →','← Inclinate a la izquierda','¡Listo!'][coach.step]:'Entrá en cuadro'
  $('guidance').textContent=ok?'Mantené la posición un instante.':o.seated?'Mostrá los hombros y los brazos.':'Mostrá los hombros, la cadera y las rodillas.'
  $('calProgress').value=coach.step+clamp(coach.stable/(coach.step?.34:1.05))
  if(coach.step===3&&!calibration){
   calibration=true;const id=sequence
   setTimeout(()=>{if(sequence===id&&page==='cal')begin(true)},550)
  }
 }
}
const device=tracker(feedCamera,()=>{
 if(page==='end'){stopCam();return}
 if(page==='hud'||page==='pausePage'||page==='settings'&&resumePage==='pausePage')changing=!fall
 stopCam();change('controls');notify('No pude iniciar el seguimiento. Revisá el permiso de cámara o usá el modo manual.')
})
function stopCam(){
 clearTimeout(endTimeout);continueHands.reset();$('handsNext').hidden=true
 cam=false;device.stop();coach=null
}
function controls(){
 sequence++;stopCam();change('controls')
}
function webcam(){
 sequence++;cam=true;coach=new Coach(o.seated);calibration=false
 $('calProgress').value=0;$('ask').textContent='Activando cámara'
 $('guidance').textContent='El video se procesa en este dispositivo.'
 skeleton($('bones'),null);change('cal');device.start()
}
ui('webcam',webcam);ui('cancelCam',controls);ui('swap',()=>{changing=!fall;controls()})
ui('manual',()=>begin(false))
function cameraLabel(){$('angle').textContent=mode?'3ª persona':'POV'}
ui('angle',()=>{mode=1-mode;cameraLabel()})
async function begin(withCam){
 const id=++sequence
 if(!withCam)stopCam()
 try{await initView()}catch{notify('Revisá WebGL 2 y la carga de los recursos.');return}
 if(sequence!==id)return
 audio.init(o.sound)
 if(!changing){
  c=course(route);s=initial();record=[{...s}];mode=o.cam
  ended=false;penalty=0;elapsed=0;fall='';toast=0;frame=0
 }
 changing=false;cameraLabel()
 document.body.classList.toggle('manual',!cam)
 change('hud');labels();countdown()
}
function countdown(){delay=3.15;stamp=0;bank=0;jump=false;keys.clear();if(coach){coach.v.jump=false;coach.armed=coach.flex=0}}
function pause(message='Pausa'){
 if(page!=='hud')return
 $('pauseTitle').textContent=message
 $('resume').hidden=!!fall
 $('rewind').hidden=record.length<2
 change('pausePage')
}
ui('pause',()=>pause())
ui('resume',()=>{if(fall)return;change('hud');countdown();delay=1.15})
ui('restart',()=>begin(cam));ui('quit',menu)
function rewind(){
 let idx=Math.max(0,record.length-92)
 while(idx>0&&(record[idx].airTime||record[idx].rail))idx--
 s={...record[idx]};record.length=idx+1
 s.v=Math.min(s.v,9);s.streak=0;penalty+=3;frame=idx*4
 fall='';toast=0;change('hud');countdown();delay=1.5
}
ui('rewind',rewind)
function event(msg,type,impact){
 if(type==='fall'){fall=msg;audio.ping(type,impact);return}
 if(msg){
  const [action,points]=msg.split(/\s+(?=\+)/)
  $('cue').textContent=action
  $('cue').dataset.value=points||''
  toast=s.t+1.04
 }
 audio.ping(type,impact)
}
function manualInput(){
 const k=key=>keys.has(key)
 const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)
 const b=i=>!!pad?.buttons[i]?.pressed
 const axis=pad?.axes[0]||0
 const now=[b(0),b(2),b(9)]
 if(held[0]&&!now[0])jump=true
 if(!held[1]&&now[1])$('angle').click()
 if(!held[2]&&now[2])pause()
 held=now
 const u={turn:(+k('ArrowRight')-k('ArrowLeft'))||(Math.abs(axis)>.13?axis:0),tuck:+(k('Space')||k('ArrowUp')||b(0)),brake:+(k('ArrowDown')||b(1)),spin:+k('KeyD')-k('KeyA')||(Math.abs(pad?.axes[2])>.24?pad.axes[2]:0),skid:+k('ShiftLeft'),grab:k('KeyG')||b(3),jump}
 jump=false;return u
}
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='Escape'){
  if(page==='hud')pause()
  else if(page==='pausePage'&&!fall)$('resume').click()
  else if(page==='settings')$('done').click()
  else if(page==='replay')$('return').click()
  else if(page==='cal')controls()
  else if(page==='shop')menu()
  else if(page==='controls')shop()
  else if(page==='map')change('intro')
  return
 }
 if(page==='hud'){
  if(e.code==='KeyH'&&!e.repeat)$('clean').click()
   if(e.code==='KeyV'&&!e.repeat)$('angle').click()
  if(e.code==='KeyR'&&!e.repeat&&record.length>2)rewind()
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
  keys.add(e.code)
 }else if(page==='replay'&&!e.repeat){
  if(e.code==='KeyV')$('orbit').click()
  if(e.code==='Space'){e.preventDefault();$('stop').click()}
 }else if(page==='map'&&['ArrowDown','ArrowUp'].includes(e.code)){
  e.preventDefault();pick((route+routes.length+(e.code==='ArrowDown'?1:-1))%routes.length)
 }else if(e.key==='Enter'&&e.target===document.body&&!e.repeat){
  const id=({intro:'begin',map:'next',shop:'ready',controls:'manual',pausePage:fall?'rewind':'resume',end:'again'})[page]
  if(id)$(id).click()
 }
})
function release(key){if(key==='Space'&&keys.has(key))jump=true;keys.delete(key)}
addEventListener('keyup',e=>release(e.code))
for(const el of document.querySelectorAll('[data-key]')){
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
 el.onlostpointercapture=()=>release(el.dataset.key)
}
addEventListener('blur',()=>{keys.clear();pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.play(null)}})
addEventListener('pagehide',stopCam)
addEventListener('resize',()=>view?.resize(o))
$('world').onwebglcontextlost=e=>{e.preventDefault();pause('Gráficos en pausa')}
$('world').onwebglcontextrestored=()=>{view.resize(o);notify('Gráficos recuperados')}

function status(now){
 const distance=c.length-s.d
 $('speed').firstElementChild.textContent=Math.round((delay&&s.t===0?0:s.v)*3.6)
 const finish=distance<30
 $('hud').classList.toggle('arrival',finish)
 $('hud').classList.toggle('gantry',distance<13.6)
 $('hud').classList.toggle('start',delay>0)
 $('hud').classList.toggle('tuition',c.school)
 const section=zoneNames[c.zone(s.d)]
 $('routeNow').textContent=c.name
 $('sectionNow').textContent=section!==c.name?'Tramo · '+section:''
 $('clock').textContent=clock(s.t+penalty)
 $('points').textContent=s.score?s.score+' pts':''
 $('progress').firstElementChild.style.transform='scaleX('+s.d/c.length+')'
 $('cue').hidden=s.t>toast||delay>0||toast===0
 if(s.last&&s.airTime){$('cue').textContent='Indy';$('cue').dataset.value='';$('cue').hidden=false}
 let n=c.features[s.next]
 const after=c.features[s.next+1]
 if(n?.kind==='gate'&&after&&after.kind!=='gate'&&after.d-s.d<Math.max(31,s.v*2.25))n=after
 const far=n?n.d-s.d:Infinity
 let tip=''
 if(delay>0){
  const num=waiting()?Math.ceil(delay-.15):0
  $('count').textContent=num>0?num:'¡Ya!'
  if(num!==stamp){stamp=num;audio.ping(num>0?'tick':'go')}
  tip=cam?'Inclinate para girar':matchMedia('(pointer:coarse)').matches?'Mantené las flechas para girar':'← →  Giro     ·     V  Cámara     ·     H  Datos     ·     Esc  Pausa'
 }else{
  $('count').textContent=''
  if(distance<42)tip='Meta  ·  '+Math.ceil(distance)+' m'
  else if(s.airTime)tip=s.last?'':s.grip>.18?'Sostené el agarre':cam?'Mano a la rodilla':'Indy  ·  G'
  else if(far<Math.max(31,s.v*2.25)){
    if(n.kind==='log')tip=cam?'Agachate':matchMedia('(pointer:coarse)').matches?'Mantené Salto':'Mantené ↑ para agacharte'
    else if(n.kind==='tree'||n.kind==='rock')tip=n.x>0?'← Pasá por la izquierda':'Pasá por la derecha →'
    else if(n.kind==='rail')tip='Cajón  ·  Alineate en el centro'
    else if(n.kind==='jump'&&n.d===c.finale)tip=cam?'Salto final · Flexioná y girá el torso':'Salto final · Espacio, A/D y G'
    else if(n.kind==='jump')tip=cam?'Flexioná para saltar':'Cargá y soltá el salto'
    else if(c.school||s.d<103&&c.id===0)tip=(n.x<s.x?'←  ':'')+(cam?'Inclinate':'Pasá entre las banderas')+(n.x>s.x?'  →':'')
    else if(n.kind==='gate'&&o.assist){
     const gap=n.x-s.x-s.vx*Math.min(.32,far/Math.max(s.v,1))
     if(Math.abs(gap)>n.w*.76)tip=(gap<0?'←  ':'')+'Puerta  ·  '+Math.ceil(far)+' m'+(gap>0?'  →':'')
    }
  }
 }
 $('hud').classList.toggle('tracking',!!cam&&now-coach.last>320)
 if(cam&&now-coach.last>320)tip='Buscando tu postura…'
 if(!delay&&c.school&&s.d<40&&!tip)tip=cam?'Incliná el cuerpo':'← →   Iniciá tu primera curva'
 if(s.rail&&tip.includes('Cajón'))tip=''
 $('hint').textContent=tip
}
function update(now,h){
 if(cam&&now-coach.last>1700){pause('Postura perdida');return}
 // Never coast into a tree or spend a jump during a camera dropout.
 if(cam&&(now-coach.last>260||coach.recovering)){
  bank=0;coach.v.jump=false;coach.armed=coach.flex=0;audio.play(null);status(now);return
 }
 if(delay>0){delay=Math.max(0,delay-h);bank=0;status(now);return}
 const u=cam?coach.read(now):manualInput()
 if(page!=='hud')return
 u.board=o.shape;u.assist=o.assist;u.turn*=o.sens/100
 bank+=h
 if(u.jump&&bank<dt){if(cam)coach.v.jump=true;else jump=true}
 while(bank>=dt&&!ended){
  simulate(c,s,u,dt,event)
  bank-=dt;u.jump=false;frame++
  if(frame%4===0)record.push({...s})
  if(fall){pause(fall);return}
  if(s.d>=c.length){ended=true;record.push({...s});audio.ping('end')}
 }
 status(now)
 audio.play(s,c.climate(s.d))
}
function results(){
 change('end')
 const key='best-'+route,old=saved(key,null),time=s.t+penalty
 if(!old||time<old)save(key,time)
 $('finishName').textContent=c.name+(penalty?'  ·  +'+penalty+' s':'')
 $('total').textContent=clock(time)
 $('result').textContent=(c.length/1000).toLocaleString('es-AR')+' km     |     '+Math.round(s.top*3.6)+' km/h     |     '+s.score+' pts'
 $('record').textContent=(c.gates.length?s.won+' de '+c.gates.length+' puertas   ·   ':'')+(old&&old<time?'Récord '+clock(old):'Mejor tiempo')
 mapLine(record)
}
ui('again',controls);ui('menu',menu)
const labelsReplay=['Seguimiento','POV','Cenital','Órbita']
ui('watch',()=>{
 stopCam()
 at=0;rate=1;stopped=false;orbit=0;replayMode=2
 $('orbit').textContent=labelsReplay[replayMode];$('seek').max=record.length-1;$('rate').textContent='1×';$('stop').textContent='Ⅱ'
 change('replay')
})
ui('bestTurn',()=>{
 at=bestTurn(c,record);replayMode=2;rate=.25;stopped=true
 $('seek').value=at;$('rate').textContent='0,25×';$('stop').textContent='▶'
 $('orbit').textContent=labelsReplay[replayMode]
})
ui('stop',()=>{
 if(at>=record.length-1)at=0
 stopped=!stopped;$('stop').textContent=stopped?'▶':'Ⅱ'
})
$('seek').oninput=e=>{at=+e.target.value;stopped=true;$('stop').textContent='▶'}
ui('orbit',()=>{replayMode=(replayMode+1)%4;$('orbit').textContent=labelsReplay[replayMode]})
ui('rate',()=>{rate=rate===1?.25:rate===.25?.5:1;$('rate').textContent=rate.toLocaleString('es-AR')+'×'})
ui('return',()=>change('end'))
function download(canvas,name){
 canvas.toBlob(blob=>{
  if(!blob){notify('No se pudo guardar la foto');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.png';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 },'image/png')
}
ui('photo',()=>download($('world'),'FILO-'+c.name+'-'+Math.round(at)))
ui('share',async()=>{
 try{
  const cv=document.createElement('canvas');cv.width=1672;cv.height=941
  const g=cv.getContext('2d'),img=new Image();img.src=assets.mapa;await img.decode()
  g.drawImage(img,0,0,cv.width,cv.height);g.save();g.scale(1.672,1.672)
  g.strokeStyle='white';g.lineWidth=2;g.shadowBlur=8;g.shadowColor='#ff4319';g.stroke(new Path2D($('line').getAttribute('d')));g.restore()
  g.fillStyle='#ff4614';g.font='italic 800 80px Cond';g.fillText('FILO //',86,262)
  g.fillStyle='white';g.font='italic 800 114px Cond';g.fillText(c.name.toUpperCase(),86,395)
  g.font='italic 800 149px Cond';g.fillText($('total').textContent,86,580)
  g.font='italic 800 50px Cond';g.fillText($('result').textContent.toUpperCase(),86,692)
  const file=new File([await new Promise(r=>cv.toBlob(r))],'FILO.png',{type:'image/png'})
  if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'FILO'})
  else download(cv,'FILO-mi-bajada')
 }catch(e){if(e.name!=='AbortError')notify('No se pudo compartir la imagen.')}
})
let prev=0,frozen=false
function tick(now){
 const h=frameStep(now-prev);prev=now
 if(page==='shop'&&view&&!loadError)view.shop(o,now*.001,turn+.22+(o.stable?0:.11*Math.sin(now*.001)))
 if(page==='hud'){
  if(frozen)status(now)
  else if(!ended)update(now,h)
  else if((elapsed+=h)>1.16){results();requestAnimationFrame(tick);return}
  if(c)view.draw(c,s,o,mode,record,record.length-1,0,waiting())
 }else if(page==='replay'){
  if(!stopped){
   at=Math.min(at+30*h*rate,record.length-1)
   if(at>=record.length-1){stopped=true;$('stop').textContent='▶'}
  }
  if(replayMode===3&&!o.stable)orbit+=h*.49
  $('seek').value=at
  const i=Math.floor(at),f={...record[i]},b=record[i+1]
  if(b){
   for(const k of ['d','x','air','lean','ang','tuck','t','grip','edge','v','vx','brake','land','rise','lookSide','align'])f[k]=mix(f[k],b[k],at-i)
   // A completed trick resets the angle. Never rewind a full spin during the last frame.
   if(f.airTime&&b.airTime){
    f.spin=mix(f.spin,b.spin,at-i)
    f.airTime=mix(f.airTime,b.airTime,at-i)
   }else if(f.airTime&&!b.airTime){
    f.land=0
    f.align=0
    const turns=Math.round((f.spin-b.align)/Math.PI)
    f.spin=mix(f.spin,b.align+turns*Math.PI,at-i)
   }
  }
  view.draw(c,f,o,replayMode,record,i,orbit)
 }
 requestAnimationFrame(tick)
}
labels()
requestAnimationFrame(tick)
if(location.hash==='#qa')window.filoTest={
 freeze(value){frozen=value},
 get state(){return {s,c,count:record.length,page,delay,mode,fall,replayMode,cam,step:coach?.step}},
 get renderer(){return view.r.info.render},
 // Run the same contact solver deterministically for browser regression captures.
 advance(seconds,inputs={}){
  delay=0
  for(let i=0;i<seconds*120&&!fall&&!ended;i++){
   simulate(c,s,{turn:0,tuck:0,brake:0,skid:0,spin:0,assist:true,board:o.shape,...inputs},dt,event)
   if(++frame%4===0)record.push({...s})
   if(s.d>=c.length){record.push({...s});ended=true}
  }
  if(fall)pause(fall)
 },
 feed(p,t){feedCamera(p,t)}
}
