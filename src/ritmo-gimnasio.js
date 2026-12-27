import * as T from 'three'
import {boxer} from './boxer.js'
import {createTrainingRoom} from './training-room.js'

const {PI,sin,cos}=Math,clamp=x=>Math.max(0,Math.min(x,1))
// Los pulsos se miden con tiempo de juego, sin acumular error de cuadro en cuadro.
// En la soga el pulso es el despegue, un poco antes de que pase el cable.
const rounds={
 perita:[[66,8,'LR'],[80,12,'LLRR'],[96,16,'LRLLRLRR']],
 soga:[[78,12,'S'],[96,24,'S'],[116,40,'S']]
}
export function serieRitmo(modo,level){
 const [bpm,count,pattern]=rounds[modo][level],period=60/bpm
 const window=Math.min(modo==='soga'?.115:.19,period*.29),first=period*3
 const hand=i=>pattern[i%pattern.length],due=i=>first+i*period
 const goal=Math.ceil(count*.7)
 const s={level,bpm,count,period,window,goal,hand,due,time:0,index:0,hits:0,combo:0,best:0,extra:0,
  early:0,late:0,wrong:0,exact:0,abs:0,last:null,attempt:null,done:false}
 function mark(type,when,key,offset){
  const ok=type==='exact'||type==='early'||type==='late'
  s.last={type,when,key,offset,ok}
  if(ok){
   s.hits++;s[type]++;s.abs+=Math.abs(offset)
   s.best=Math.max(s.best,++s.combo)
  }else{
   s.combo=0
   if(type==='extra'||type==='wrong')s[type]++
  }
  if(type!=='extra')s.index++
 }
 s.advance=time=>{
  if(s.done)return
  s.time=Math.max(s.time,time)
  while(s.index<count&&s.time>due(s.index)+window)
   mark('miss',due(s.index)+window,hand(s.index),window)
  s.done=s.time>=due(count-1)+period*.94
 }
 s.press=(time,key)=>{
  s.advance(time)
  if(s.done||s.index===count||time<first-window||time-(s.attempt?.when??-1)<.1)return
  const dt=time-due(s.index)
  const type=dt<-window?'extra':key!==hand(s.index)?'wrong':Math.abs(dt)<.065?'exact':dt<0?'early':'late'
  mark(type,time,key,dt)
  s.attempt=s.last
  return s.last
 }
 return s
}

function apparatus(scene,bag){
 const mat=(color,metalness=.07,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const steel=mat(0x40516a,.68,.29),gold=mat(0xffbb28,.3),ink=mat(0x09152b),ivory=mat(0xffefd8)
 const add=(root,geo,paint,x,y,z)=>{
  const mesh=new T.Mesh(geo,paint)
  root.add(mesh);mesh.position.set(x,y,z)
  return mesh
 }
 const tube=(root,r,h,m,x,y,z)=>add(root,new T.CylinderGeometry(r,r,h,32),m,x,y,z)
 if(bag){
  // Plataforma de madera laminada, rótula y paneles de cuero cosidos.
  const y=2.09,z=.876
  tube(scene,.056,1.21,steel,0,y+.68,z)
  for(const [i,m] of [steel,mat(0xad6331),mat(0xf2bb78),mat(0x98542b),ink].entries())
   tube(scene,.47,i===0?.016:.019,m,0,y+.051+i*.018,z)
  tube(scene,.085,.035,steel,0,y+.029,z)
  for(let i=0;i<10;i++)tube(scene,.012,.012,steel,.41*cos(i*PI/5),y+.04,z+.41*sin(i*PI/5))
  const joint=new T.Group()
  scene.add(joint);joint.position.set(0,y,z)
  const shape=[[.001,-.379],[.046,-.37],[.082,-.344],[.101,-.316],[.109,-.279],[.103,-.248],[.08,-.197],[.044,-.141],[.025,-.079]]
  const curve=new T.SplineCurve(shape.map(([x,y])=>new T.Vector2(x,y))).getPoints(34)
  const dyes=[mat(0xb01f19,.07,.34),mat(0xf15b22,.04,.38)]
  for(let i=0;i<8;i++){
   const angle=i*PI/4
   add(joint,new T.LatheGeometry(curve,10,angle,PI/4),dyes[i%2],0,0,0)
   const line=new T.CatmullRomCurve3(curve.map(p=>new T.Vector3(p.x*sin(angle),p.y,p.x*cos(angle))))
   add(joint,new T.TubeGeometry(line,28,.0015,6,false),ink,0,0,0)
  }
  tube(joint,.027,.05,ink,0,-.073,0)
  tube(joint,.028,.011,gold,0,-.081,0)
  tube(joint,.01,.075,steel,0,-.022,0)
  add(joint,new T.SphereGeometry(.027,16,10),steel,0,0,0)
  return (elapsed,key,period,_,reduced)=>{
   // Tres contactos con la tabla, seguidos de una oscilación amortiguada.
   const p=Math.max(0,elapsed-.068)/period
   const angle=(reduced?.21:1.32)*Math.asin(sin(3*PI*p))*2/PI*Math.exp(-Math.max(0,p-1)*4)
   joint.rotation.set(-angle,(key==='L'?1:-1)*.115,0,'YXZ')
  }
 }
 // Cuerda continua de sección redonda. Los extremos siguen los mangos.
 const segments=60,sides=6,points=new Float32Array((segments+1)*sides*3),indices=[]
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(points,3)
 pos.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos)
 for(let j=0;j<segments;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides
  indices.push(a,b,a+sides,b,b+sides,a+sides)
 }
 geo.setIndex(indices)
 const cable=add(scene,geo,new T.MeshBasicMaterial({color:0xffcb3d,side:T.DoubleSide}),0,0,0)
 cable.frustumCulled=false
 const grips=[-1,1].map(d=>{
  const g=new T.Group()
  scene.add(g)
  tube(g,.024,.232,ink,0,0,0).rotation.z=PI/2
  for(const end of [-1,1])tube(g,.026,.018,gold,.096*end,0,0).rotation.z=PI/2
  const palm=add(g,new T.SphereGeometry(1,16,12),ivory,0,0,0)
  palm.scale.set(.059,.064,.068)
  for(let i=0;i<4;i++)tube(g,.016,.067,ivory,d*(i*.025-.04),0,.05)
  const thumb=add(g,new T.SphereGeometry(1,12,8),ivory,-d*.04,.036,.03)
  thumb.scale.set(.027,.029,.052)
  return g
 })
 return (elapsed,key,period,phase,reduced,actor)=>{
  const [left,right]=grips
  actor.root.updateMatrixWorld(true)
  for(let i=0;i<2;i++)actor.contacts[i+2].getWorldPosition(grips[i].position)
  const a=reduced?0:phase
  const h=(left.position.y+right.position.y)*.5
  const span=(right.position.x-left.position.x)*.5+.115
  for(let j=0;j<=segments;j++){
   const theta=PI*j/segments,dx=-cos(theta),radius=sin(theta)
   const width=(span+.08*radius)*dx
   const x=(left.position.x+right.position.x)*.5+width
   const y=h+dx*(right.position.y-left.position.y)*.5
   const z=(left.position.z+right.position.z)*.5+dx*(right.position.z-left.position.z)*.5
   for(let i=0;i<sides;i++){
    const k=2*PI*i/sides,thick=.009*cos(k),normal=.009*sin(k)
    const r=radius*(h-.012+thick)
    pos.setXYZ(j*sides+i,x+thick*dx,y-cos(a)*r-sin(a)*normal,z-.135*radius-sin(a)*r+cos(a)*normal)
   }
  }
  pos.needsUpdate=true
 }
}

function gym(canvas,bag,reduced){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.4))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.05,24)
 scene.background=new T.Color(0x111f36)
 scene.fog=new T.FogExp2(0x11243e,.115)
 scene.add(new T.HemisphereLight(0xfff5e7,0x8396b8,1.52))
 for(let i=0;i<3;i++)scene.add(new T.DirectionalLight())
 const rays={enabled:false,receive(){}}
 const room=createTrainingRoom({scene},{anchor:[0,2.64,(1.46-.876)/1.58]},rays)
 const actor=boxer(scene,true,rays),move=apparatus(scene,bag)
 if(!bag)for(const glove of actor.contacts.slice(2))glove.visible=false
 const shadow=new T.Mesh(new T.CircleGeometry(.37,32),new T.MeshBasicMaterial({color:0x061126,transparent:true,opacity:.48,depthWrite:false}))
 shadow.rotation.x=-PI/2;shadow.position.y=.006;shadow.scale.y=.55;scene.add(shadow)
 const local=(x,y,z)=>[-x/1.58,1.68+(y-1.86)/1.48,(1.46+z)/1.58]
 function draw(s,run){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(cam.userData.w!==w||cam.userData.h!==h){
   cam.userData={w,h};renderer.setSize(w,h,false);cam.aspect=w/h
   cam.fov=bag?Math.max(32,Math.min(65,42/cam.aspect)):Math.max(34,Math.min(64,20/cam.aspect))
   cam.position.set(...(bag?[1.53,1.78,-.44]:[1.2,1.48,4.27]))
   cam.lookAt(0,bag?1.69:1.08,bag?.51:0)
   cam.updateProjectionMatrix()
  }
  const t=s.time,elapsed=t-(s.attempt?.when??-20),key=s.attempt?.key
  const phase=run?(t-s.due(0)-.145)*2*PI/s.period:0
  const lift=bag||reduced?0:.112*4*clamp(elapsed/.29)*(1-clamp(elapsed/.29))
  const dip=reduced?0:bag?.01*sin(3*t):.035*Math.exp(-((elapsed-.30)**2)/.002)
  const punch=bag&&elapsed<.29?Math.min(1,elapsed/.068,(.29-elapsed)/.222):0
  const pose={
   hip:local(0,.94-dip,-.018),chest:local(0,1.54-dip,.018),head:local(0,1.865-dip,.09),
   yaw:bag?(key==='L'?1:-1)*punch*.18:0,face:[bag?-.11:.015,0,0],
   arms:[1,-1].map(side=>{
    const reach=(key==='L'?1:-1)===side?punch:0
    return {fist:bag?local(side*(.23-.18*reach),1.555+.245*reach,.37+.36*reach):
     local(side*.524,1.015-.035*cos(phase),.237+.045*sin(phase)),compression:reach**5*.45}
   })
  }
  const steps=bag?null:[-1,1].map(d=>({x:-d*.124/1.58,z:1.46/1.58,lift:0}))
  const frame=t*60
  actor.root.rotation.y=PI
  actor.pose(pose,{duel:{travel:{steps}},frame,player:{action:'idle',stamina:100,hp:100,maxHp:100}},0,reduced)
  actor.root.rotation.y=0;actor.root.position.y+=lift
  shadow.material.opacity=.53-lift*1.8
  move(elapsed,key,s.period,phase,reduced,actor)
  room({frame,elapsed:frame},reduced,1,0,false)
  renderer.render(scene,cam)
 }
 // Los materiales de Vega también los usa el ring. Solo se destruye este contexto.
 return {draw,close(){renderer.dispose();renderer.forceContextLoss()}}
}

function impacts(volume){
 let ac,noise
 function start(){
  if(!volume()||!window.AudioContext)return
  if(!ac){
   ac=new AudioContext()
   noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.13),ac.sampleRate)
   const data=noise.getChannelData(0)
   for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
  }
  ac.resume().catch(()=>{})
 }
 function hit(freq,duration,strength){
  if(!ac||!volume())return
  const t=ac.currentTime,b=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
  b.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=1
  g.gain.setValueAtTime(.0001,t)
  g.gain.exponentialRampToValueAtTime(.36*strength*volume(),t+.005)
  g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  b.connect(f).connect(g).connect(ac.destination);b.start();b.stop(t+duration)
 }
 return {start,hit,close(){ac?.close().catch(()=>{})}}
}

const style=`
#ritmoGimnasio {padding:0;margin:auto;border:1px solid #526884;background:#080f21;color:#f6f8ff;
 width:min(96vw,130vh);max-width:none;max-height:96dvh;overflow:auto;
 font:700 clamp(14px,2.27vh,25px)/1.18 Barlow,sans-serif;box-shadow:0 18px 72px #0009}
#ritmoGimnasio::backdrop {background:#020610d9}
#ritmoGimnasio .mat {display:grid;grid-template-columns:54% 46%;min-height:min(69vh,58vw)}
#ritmoGimnasio .view {position:relative;background:#0b182c;min-height:180px}
#ritmoGimnasio canvas {display:block;position:absolute;inset:0;width:100%;height:100%}
#ritmoGimnasio .notes {position:relative;padding:1.2em 1.55em;display:flex;flex-direction:column;gap:.86em;
 background:linear-gradient(125deg,#192c48,#080f21 62%)}
#ritmoGimnasio .nav,#ritmoGimnasio .pads,#ritmoGimnasio .score {display:flex;align-items:center;gap:.65em}
#ritmoGimnasio .nav {justify-content:space-between}
#ritmoGimnasio h2,#ritmoGimnasio p {margin:0}
#ritmoGimnasio h2 {font-size:1.85em;line-height:1;font-style:italic;text-transform:uppercase}
#ritmoGimnasio small {display:block;color:#b6cbe7;font-size:.82em;text-transform:uppercase;letter-spacing:.05em}
#ritmoGimnasio .score {justify-content:space-between;border-block:1px solid #63769469;padding:.55em 0}
#ritmoGimnasio .score b {font-size:1.47em;color:#ffe068}
#ritmoGimnasio .tip {min-height:3.5em;line-height:1.25;color:#e0eaff}
#ritmoGimnasio .meter {position:relative;overflow:hidden;height:2.95em;flex:none;
 background:linear-gradient(90deg,#141e34,#27426a,#141e34)}
#ritmoGimnasio .meter:before {content:"";position:absolute;inset:0 auto 0 50%;border-left:.16em solid #ffd12e}
#ritmoGimnasio .band {position:absolute;inset:0 auto 0 50%;transform:translateX(-50%);background:#ffda3924}
#ritmoGimnasio i {position:absolute;top:50%;transform:translate(-50%,-50%);background:#c0d7f8;
 color:#061128;display:grid;place-items:center;border-radius:50%;font-size:1.22em;width:1.8em;height:1.8em}
#ritmoGimnasio .cue {font-size:1.12em;min-height:1.32em;color:#ffde64}
#ritmoGimnasio .track {height:.32em;background:#32496c;position:relative}
#ritmoGimnasio .track span {display:block;background:#ffd12e;height:100%}
#ritmoGimnasio .track b {position:absolute;top:-.23em;bottom:-.23em;width:.12em;background:white}
#ritmoGimnasio .pads {margin-top:auto}
#ritmoGimnasio button {justify-content:center;cursor:pointer;font:inherit;min-height:2.35em;
 padding:.35em .7em;background:#263f61;color:#fff;border:1px solid #6581a7;touch-action:manipulation}
#ritmoGimnasio button:focus-visible {outline:2px solid white;outline-offset:2px}
#ritmoGimnasio .pads button {flex:1;min-height:2.7em;font-size:1.1em;font-style:italic;transform:skewX(-6deg)}
#ritmoGimnasio .pads .go,#ritmoGimnasio button[data-now="1"] {color:#081126;background:#ffd12e;border-color:#ffdf64}
#ritmoGimnasio button:hover {border-color:#fff}
#ritmoGimnasio .pads button:active {background:#fff;color:#070f21}
#ritmoGimnasio [hidden] {display:none!important}
@media(max-aspect-ratio:1/1){
 #ritmoGimnasio .mat {grid-template-columns:1fr;grid-template-rows:min(39dvh,65vw) auto}
 #ritmoGimnasio .notes {padding:.85em 1.25em;gap:.58em}
 #ritmoGimnasio .tip {min-height:auto}
}
@media(max-height:520px) and (orientation:landscape){
 #ritmoGimnasio {width:98vw;font-size:clamp(11px,3vh,14px)}
 #ritmoGimnasio .notes {gap:.35em;padding:.7em 1.2em}
 #ritmoGimnasio .mat {min-height:0}
}
`

export function abrirRitmo({modo,volver,lang=0,reduced=false,volume=()=>0}){
 if(document.getElementById('ritmoGimnasio'))return
 const bag=modo==='perita',tr=(es,en)=>lang?en:es
 const dialog=document.createElement('dialog')
 dialog.id='ritmoGimnasio';dialog.setAttribute('aria-labelledby','ritmoNombre')
 const $=q=>dialog.querySelector(q)
 const title=bag?tr('Pera de velocidad','Speed bag'):tr('Soga','Jump rope')
 const pads=bag?[['L','J · '+tr('Izq.','Left')],['R','K · '+tr('Der.','Right')]]:[['S',tr('Espacio · Saltar','Space · Jump')]]
 const stat=(id,label)=>'<div><small>'+label+'</small><b class="'+id+'"></b></div>'
 dialog.innerHTML=`<style>${style}</style><div class="mat">
  <div class="view"><canvas aria-hidden="true"></canvas></div>
  <section class="notes">
   <div class="nav"><button class="exit">‹ ${tr('Volver','Back')}</button><button class="pause" hidden>${tr('Pausa','Pause')} · P</button></div>
   <h2 id="ritmoNombre">${title}</h2>
   <div class="score">${stat('stage',tr('Serie','Set'))}${stat('rate',tr('Por min','Per min'))}${stat('tally',tr('Aciertos','Hits'))}${stat('chain',tr('Racha','Streak'))}</div>
   <div class="track" aria-hidden="true"><span></span><b></b></div>
   <p class="tip"></p>
   <div class="meter" aria-hidden="true"><span class="band"></span><i></i><i></i><i></i></div>
   <div class="cue" role="status"></div>
   <div class="pads"><button class="go" autofocus></button>
    ${pads.map(([key,label])=>'<button hidden data-key="'+key+'">'+label+'</button>').join('')}
   </div>
  </section>
 </div>`
 document.body.append(dialog);dialog.showModal()
 const sound=impacts(volume),go=$('.go'),pause=$('.pause'),buttons=[...dialog.querySelectorAll('[data-key]')]
 const marks=[...dialog.querySelectorAll('i')],cue=$('.cue'),tip=$('.tip')
 const labels={L:'J',R:'K',S:'↑'}
 const texts={miss:tr('Se pasó','Missed'),early:tr('Un poco antes','Slightly early'),
  late:tr('Un poco tarde','Slightly late'),exact:tr('¡A tiempo!','On time!'),
  wrong:tr('Otra mano','Wrong hand'),extra:tr('Esperá la marca','Wait for the mark')}
 const set=(el,text)=>{if(el.textContent!==String(text))el.textContent=text}
 let s=serieRitmo(modo,0),state='ready',origin=0,raf=0,closed=false,rebound=0,view
 const close=()=>{
  if(closed)return
  closed=true
  cancelAnimationFrame(raf)
  document.removeEventListener('visibilitychange',visibility)
  window.removeEventListener('resize',paint)
  sound.close();view?.close();dialog.close();dialog.remove();volver?.()
 }
 const visibility=()=>{if(document.hidden&&state==='running')toggle()}
 const explain=()=>bag?
  tr('Tocá J o K con la mano indicada al llegar al centro. Dejá tres rebotes entre golpes.',
   'Press J or K at the center mark. Let the bag rebound three times between hits.'):
  tr('Saltá con Espacio cuando la flecha llegue al centro. Mantené el ritmo toda la serie.',
   'Jump with Space as each arrow reaches the center. Keep the pace through the set.')
 function display(){
  const active=state==='running',paused=state==='paused',done=state==='done'
  const success=s.hits>=s.goal,finished=success&&s.level===2
  pause.hidden=!active;go.hidden=active
  buttons.forEach(b=>{b.hidden=!active})
  $('.stage').textContent=(s.level+1)+'/3'
  $('.rate').textContent=s.bpm
  $('.band').style.width=2*s.window/s.period*20+'%'
  $('.track b').style.left=100*s.goal/s.count+'%'
  go.textContent=paused?tr('Seguir','Resume'):done?
   (finished?tr('Volver a empezar','Start over'):success?tr('Siguiente serie','Next set'):tr('Reintentar','Retry')):
   tr('Empezar','Start')
  tip.textContent=done?
   tr('Mejor racha de ','Best streak of ')+s.best+' · '+s.exact+tr(' al centro',' on target')+
    (s.hits?' · '+Math.round(1000*s.abs/s.hits)+tr(' ms de desvío medio',' ms average error'):'')+
    (s.wrong?' · '+s.wrong+tr(' de otra mano',' wrong hand'):'')+
    (s.extra?' · '+s.extra+tr(' de más',' extra'):''):
   explain()
  cue.textContent=done?(finished?tr('¡Completaste las tres series!','Three sets complete!'):
   success?tr('¡Serie superada!','Set complete!'):tr('Objetivo de ','Target of ')+s.goal+tr(' aciertos',' hits')):
   paused?tr('En pausa','Paused'):tr('Objetivo de ','Target of ')+s.goal+tr(' aciertos',' hits')
  if(active)buttons[0].focus()
  else go.focus()
  paint()
 }
 function paint(){
  const running=state==='running',demo=state==='ready'
  set($('.tally'),s.hits+'/'+s.count)
  set($('.chain'),s.combo)
  $('.track span').style.width=100*s.hits/s.count+'%'
  const dt=s.due(s.index)-s.time,now=Math.abs(dt)<=s.window
  for(const [i,m] of marks.entries()){
   const j=s.index+i
   m.hidden=j>=s.count||!(demo||running)
   if(m.hidden)continue
   set(m,labels[s.hand(j)])
   m.style.left=(50+20*(i+(demo||reduced?0:dt/s.period)))+'%'
   m.style.background=i===0&&(demo||now)?'#ffd12e':''
  }
  if(running){
   const recent=s.last&&s.time-s.last.when<Math.min(.36,s.period*.48)
   for(const b of buttons)b.dataset.now=Number(s.index<s.count&&s.hand(s.index)===b.dataset.key&&now)
   set(cue,recent?texts[s.last.type]:s.index===s.count?tr('Fin de serie','Set over'):
    now?tr('¡Ahora!','Now!'):s.index===0?tr('Prepará','Get ready')+' · '+Math.ceil(dt/s.period):
     tr('Sigue','Next')+' · '+(bag?labels[s.hand(s.index)]:tr('Salto','Jump')))
  }
  view.draw(s,running||state==='paused')
 }
 function advance(){
  s.advance((performance.now()-origin)/1000)
  if(bag&&s.attempt&&rebound<3&&s.time-s.attempt.when>.068+s.period*(rebound+.5)/3){
   sound.hit(780,.062,.8-rebound*.12);rebound++
  }else if(!bag&&s.attempt&&!rebound&&s.time-s.attempt.when>.29){
   sound.hit(180,.105,.65);rebound++
  }
  if(s.done){state='done';display()}
 }
 function frame(){
  if(closed||state!=='running')return
  advance()
  if(!s.done){paint();raf=requestAnimationFrame(frame)}
 }
 function begin(){
  if(state==='running')return
  if(state==='done')s=serieRitmo(modo,s.hits<s.goal?s.level:(s.level+1)%3)
  sound.start()
  state='running';origin=performance.now()-1000*s.time
  display();raf=requestAnimationFrame(frame)
 }
 function toggle(){
  if(state==='paused'){begin();return}
  if(state!=='running')return
  cancelAnimationFrame(raf);advance()
  if(!s.done){state='paused';display()}
 }
 function press(key){
  if(state!=='running')return
  const result=s.press((performance.now()-origin)/1000,key)
  if(!result)return
  rebound=0
  sound.hit(bag?280:2400,bag?.08:.126,result.ok?1:.48)
 }
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab')return
  if(e.code==='Escape'){e.preventDefault();close();return}
  const k=bag?({KeyJ:'L',KeyK:'R',ArrowLeft:'L',ArrowRight:'R'})[e.code]:e.code==='Space'?'S':null
  if(k&&state==='running'){e.preventDefault();if(!e.repeat)press(k)}
  else if(e.code==='KeyP'){e.preventDefault();if(!e.repeat)toggle()}
  else if(e.repeat)e.preventDefault()
 })
 for(const kind of ['keyup','click','pointerdown','pointerup'])dialog.addEventListener(kind,e=>e.stopPropagation())
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
 for(const b of buttons){
  b.onpointerdown=e=>{if(e.button===0)press(b.dataset.key)}
  b.onclick=e=>{if(!e.detail)press(b.dataset.key)}
 }
 go.onclick=begin;pause.onclick=toggle;$('.exit').onclick=close
 try{view=gym($('canvas'),bag,reduced);display()}
 catch(error){close();throw error}
 window.addEventListener('resize',paint)
 document.addEventListener('visibilitychange',visibility)
}
