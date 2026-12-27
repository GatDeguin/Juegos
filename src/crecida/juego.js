import {scene3d} from './escena.js'
import {ambiente} from './audio.js'
import {contact} from './apoyos.js'
import {lesson} from './practica.js'
import {controls,webcam,calibration,profiles} from './control.js'
import {ride,ended,left,titles,tick,clamp,destination} from './trayecto.js'
const $=id=>document.querySelector(id)
const on=(id,fn)=>$(id).onclick=fn
const write=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
const bar=(id,n)=>$(id).style.transform='scaleX('+clamp(n)+')'
const visible=(id,yes)=>$(id).hidden=!yes
const sound=ambiente(),neutral=()=>({x:0,down:false,fast:false,slow:false})
let world,g=ride(),mode='inicio',time=0,input=neutral(),previous=performance.now(),controller,stop
let lastFace,lock,center,ctxLost=false,ready=false,sensitivity=1,practice=false
let missing=false,cause='',back=0,backCount=0,dim=false,interruptions=0,recovered=0,resetCause=''
let gaps=[],holding=false
let drill=lesson(),probe=null,lastGap=0,delays=[],lastProblem=''
const summary=()=>interruptions?'Cortes de seguimiento '+interruptions+' · Último aviso · '+lastProblem+
  (lastGap?' · '+(lastGap/1000).toFixed(1)+' s':''):'Seguimiento sin cortes registrados'
function stopListen(){
  if(probe)sound.fade()
  probe=null
  $('#listen').setAttribute('aria-pressed','false')
  write('#listen','Probar sonido');write('#sampleLabel','Sin activar la cámara')
}
function listen(){
  if(probe)return stopListen()
  if(!sound.report().enabled)$('#sound').click()
  sound.arm()
  probe={since:performance.now(),index:-1,beat:-1,game:ride(g.mission)}
  $('#listen').setAttribute('aria-pressed','true');write('#listen','Detener')
}
function audition(now){
  const a=probe.game,elapsed=Math.max(0,(now-probe.since)/1000)
  const sequence=a.dry?['polvo','arena','alto']:['barro','charco','madera','alto']
  const index=Math.floor(elapsed/2.3)
  if(index>=sequence.length){stopListen();return}
  const surface=sequence[index]
  if(index!==probe.index){
    probe.index=index;probe.beat=-1
    write('#sampleLabel',({barro:'Paso en barro',charco:'Trote en charcos',madera:'Tablas del puente',polvo:'Trote en tierra seca',arena:'Arena suelta',alto:'Frenada y resoplido'})[surface])
  }
  a.speed=surface==='alto'?0:surface==='polvo'||surface==='charco'?5.2:2.18
  a.s=surface==='madera'?192:40
  a.clock=elapsed;a.effort=.79-.048*elapsed
  sound.set(a,time,false)
  const local=elapsed-index*2.3,pace=a.speed?local*(a.speed>4?1.46:.88):0
  a.pace=pace+index*3.4
  const beat=Math.floor(pace*2)*2+Number(pace%.5>=(a.speed>4?.04:.25))
  if(probe.beat!==beat){
    probe.beat=beat
    sound.emit(a,a.speed?'casco':'alto',(a.speed>4?[2,1,3,0]:[2,0,3,1])[beat%4],surface)
  }
}
const reasons={rostro:'Buscando tu rostro',luz:'Imagen oscura · Buscá luz de frente',video:'Sin imágenes de la webcam',demora:'El análisis está demorado',borde:'Volvé al centro del encuadre',espera:'Esperando una postura actual'}
const faceDesc=()=>input.down?'Cabeza baja':input.fast?'Galope':input.slow?'Paso':'Trote'
const direction=()=>input.x<-.085?'Izquierda':input.x>.085?'Derecha':'Centro'
const feedback=()=>direction()+' · '+faceDesc()
const active=()=>mode==='play'||mode==='practica'
function setLevel(i){
  sensitivity=profiles[i]
  document.querySelectorAll('#sense button').forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))
  write('#senseHint',['Movimientos amplios. Más margen en el centro.','Alta requiere movimientos más cortos.','Con movimientos cortos ya podés girar y cambiar de ritmo.'][i])
}
document.querySelectorAll('#sense button').forEach((btn,i)=>btn.onclick=()=>setLevel(i))
const qa=new URLSearchParams(location.search).has('qa')
let debug=false
function emit(type,n){
  const surface=type==='casco'?contact(g,n):null
  if(surface)world.hit(g,surface)
  sound.emit(g,type,n,surface?.material)
}
function choose(mission){
  stopListen()
  g=ride(mission)
  for(const m of Object.keys(titles))$('#'+m).setAttribute('aria-pressed',m===mission)
  write('#story',g.dry?'Cruzá el desierto y entregá las medicinas en la casa del cañadón antes de que anochezca.':'En Misiones, el agua está subiendo. Buscá a quien quedó en la casa del monte y volvé con él al puesto antes de la crecida.')
  write('#clock small',g.dry?'Anochece en':'Crecida en')
  write('.eyebrow',g.dry?'El cañadón · Desierto':'Misiones · Bajo la tormenta')
  write('#how span:last-child',g.dry?'Bajá la cabeza para entregar':'Agachate bajo las ramas')
}
function show(view,title='',desc='',primary='',action=null){
  mode=view;document.body.dataset.view=view
  const play=view==='play',home=view==='inicio',cal=view==='calibrar'
  visible('.library',!play);visible('#inicio',home);visible('#panel',!play&&!home)
  visible('#how',home||cal||view==='pausa');visible('#ride',play);visible('#pause',play)
  visible('#clock',play);visible('#hud',play);visible('#preview',cal||view==='practica')
  visible('#settings',cal||view==='pausa'||view==='practica')
  visible('#feedback',view==='practica')
  visible('#health',view==='practica'||view==='pausa'||view==='fin'||view==='perdida')
  if(view!=='practica')write('#health',summary())
  $('#primary').disabled=false
  if(!play&&!home){
    write('#kicker',titles[g.mission]+' · '+(g.dry?'Desierto':'Misiones'))
    write('#title',title);write('#desc',desc);write('#primary',primary)
    visible('#primary',!!primary);on('#primary',action)
    visible('#retry',view==='pausa'||view==='practica')
    visible('#home',view!=='fallo')
    write('#home',cal?'Cancelar':'Misiones')
  }
  if(play){document.activeElement?.blur();previous=performance.now();hud()}
}
function release(){stop?.();stop=null;input=neutral();controller=null;debug=false}
function home(){release();practice=false;choose(g.mission);show('inicio')}
function pause(){
  if(mode!=='play')return
  show('pausa','Pausa','Tu caballo espera. '+(g.dir===-1?'Volvé al puesto con el pasajero.':g.dry?'En la arena suelta, bajá al paso.':'Guiate por los faroles. Entrá al puente por el centro y cruzá al paso.'),'Continuar',resume)
}
function resume(){
  if(!stop||performance.now()-lastFace>530||missing)return calibrate()
  show('play')
}
function lostFace(){
  resetCause=cause
  release()
  show('perdida','Sin señal',reasons[cause]+'. Apagamos la webcam. El recorrido y el reloj están detenidos. Retomá desde el mismo lugar.','Retomar con webcam',calibrate)
}
function warn(reason){
  cause=reason;back=backCount=0
  if(mode==='calibrar'){
    $('#preview').classList.remove('found')
    write('#desc',reasons[cause]+'. Centrá la cara y mirá al frente.')
  }
}
function sample(p,t,frame,light){
  dim=light!=null&&light<30
  const reason=t-frame>210?'demora':!p?(dim?'luz':'rostro'):
    p.size<.061||p.size>.74||Math.abs(p.x-.5)>.465||Math.abs(p.y-.5)>.46?'borde':''
  if(reason){
    drill.follow(null,t)
    warn(reason)
    if(mode==='calibrar')bar('#lock',lock(null,t).progress)
    return
  }
  if(mode==='calibrar'){
    const {progress,guide,found,center:origin}=lock(p,t)
    $('#preview').classList.toggle('found',!!found)
    write('#desc',guide||(dim?'Poca luz. Si podés, iluminá la cara de frente.':practice?'Quedate quieto un instante para practicar sin reloj.':'Quedate en tu postura cómoda. Salís al trote al completar la barra.'))
    bar('#lock',progress)
    if(origin){
      lastFace=frame;center=origin;controller=controls(center);input=neutral()
      if(practice){
        show('practica','Probá los gestos',drill.read().text,'Salir al camino',()=>{
          if(missing||holding||performance.now()-lastFace>210)return
          practice=false;show('play')
        })
      }else show('play')
    }
    return
  }
  if(!controller)return
  if(mode==='practica'){
    delays.push(t-frame)
    if(delays.length>24)delays.shift()
  }
  if(holding&&!missing){
    holding=false;previous=t
    if(qa)gaps.push({ms:Math.round(t-lastFace),cause:cause||'espera',s:g.s,brief:true})
  }
  if(missing){
    if(!back){back=t;controller=controls(center)}
    backCount++
    if(t-back<310||backCount<4)return
    if(qa)gaps.push({ms:Math.round(t-lastFace),cause,s:g.s,brief:false})
    lastGap=t-lastFace;lastProblem=reasons[cause]||reasons.espera
    missing=holding=false;recovered++;previous=t
    if(g.stage==='casa')g.needLift=true
  }
  lastFace=frame;cause=''
  input=controller(p,frame,sensitivity)
  if(mode==='practica'){
    drill.follow(input,t)
    const d=drill.read()
    write('#desc',d.text);bar('#lock',d.progress)
    write('#health',summary()+' · Análisis '+Math.round(delays.reduce((a,x)=>a+x,0)/delays.length)+' ms')
  }
}
function calibrate(){
  if(!ready||ctxLost)return
  release();sound.arm();lock=calibration();lastFace=0
  cause='';missing=holding=false;back=backCount=0
  $('#preview').classList.remove('found');bar('#lock',0)
  show('calibrar','Mirá al frente','Permití la webcam y centrá el rostro. Dejá espacio para acercarte y alejarte.')
  stop=webcam($('video'),sample,reason=>{
    release();show('error','Webcam',reason+(g.clock?' Tu recorrido quedó en pausa.':''),'Reintentar',calibrate)
  },warn)
}
function start(){
  stopListen();drill=lesson();lastGap=0;delays=[];lastProblem=''
  practice=$('#practice').checked
  interruptions=recovered=0;resetCause='';gaps=[]
  sound.start();$('#sound').setAttribute('aria-pressed','true');calibrate()
}
function restart(){g=ride(g.mission);start()}
const duration=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0')
function result(){
  release()
  const victory=g.stage==='ganada'
  const reason=g.dry?'Anocheció antes de la entrega. Alterná el galope en terreno firme con el paso en la arena.':
    'La crecida alcanzó el puesto. Galopá en los tramos despejados y cruzá el puente al paso.'
  show('fin',victory?(g.dry?'Medicinas entregadas':'Los dos a salvo'):(g.dry?'Cayó la noche':'Llegó la crecida'),
    victory?(g.dry?'El botiquín llegó a la casa.':'Volvieron juntos al puesto de Misiones.')+' '+(g.dry?g.finish:2*g.finish)+' m en '+duration(g.clock)+' · '+g.skips+(g.skips===1?' frenada o resbalón.':' frenadas o resbalones.'):reason,'Otra cabalgata',restart)
}
function hud(){
  const turning=g.stage==='giro'
  write('#goal',g.dry?'Medicinas':g.stage==='sube'?'Rescate':g.dir===1&&!turning?'A la casa':'Al puesto')
  write('#meters',Math.ceil(turning?g.finish:destination(g))+' m')
  bar('#route',turning?0:1-destination(g)/g.finish)
  const remain=left(g);write('#seconds',duration(Math.ceil(remain)))
  $('#clock').style.color=remain<20?'#ff986d':''
  write('#speed',Math.round(g.speed*3.6)+' km/h')
  write('#gait',g.speed<.1?'Quieto':g.speed<3?'Al paso':g.speed<6.4?'Trote':'Galope')
  bar('#energy',g.effort)
  let tip=g.tip||(g.clock<4.3?'Acercate para galopar':g.until>g.clock?g.notice:'')
  if(g.stage==='viaje'&&g.blocked)tip='Frenó · '+tip
  else if(g.until>g.clock&&g.notice.startsWith('Camino')&&g.guide?.safe)tip=g.notice
  if(g.stage==='casa'&&input.down&&!g.needLift)tip='Mantené la cabeza baja'
  const zone=g.guide
  const lane=zone&&['tronco','roca','puente'].includes(zone.kind)
  const band=$('#lane b')
  band.hidden=!lane
  if(lane)band.dataset.side=zone.side||0
  $('#hint').dataset.safe=zone?.safe?'yes':'no'
  write('#distance',zone&&zone.d>3&&!g.blocked?Math.ceil(zone.d)+' m':'')
  visible('#hint',!!tip);write('#hint span',tip)
  visible('#hint .track',g.stage==='casa');bar('#hold',g.hold)
  $('#lane i').style.left=50+g.x*g.dir*23+'%'
  $('#lane em').style.left=50+input.x*48+'%'
  write('#readout',direction()+' · '+(input.down?'Cabeza baja':input.fast?'Cerca':input.slow?'Lejos':'Neutral'))
  write('#signal',debug?'Vista de prueba':dim?'Luz baja':'Rostro detectado')
}
function simulate(dt){
  while(dt>0&&!ended(g)){
    const step=Math.min(dt,1/90);dt-=step;time+=step;tick(g,input,step,emit)
  }
  hud()
  if(ended(g))result()
}
function frame(now){
  requestAnimationFrame(frame)
  const dt=clamp((now-previous)*.001,0,.105)
  previous=now
  if(ctxLost||document.hidden)return
  if(!debug&&active()){
    const gap=now-lastFace
    // Se congela primero. Un par de cuadros tardíos no disparan una recalibración ni un parpadeo de la interfaz.
    if(gap>=210)holding=true
    if(!missing&&gap>=470){
      missing=true;interruptions++;input=neutral();back=backCount=0
      if(!cause)cause='espera'
      lastProblem=reasons[cause];lastGap=0;drill.follow(null,now)
    }
    if(gap>6600)lostFace()
    else if(missing){
      if(cause)lastProblem=reasons[cause]
      const msg=back?'Rostro detectado · Estabilizando':reasons[cause]
      if(mode==='practica'){
        write('#feedback',msg);$('#primary').disabled=true
      }else{
        visible('#hint',true);write('#hint span',msg+' · Reloj detenido')
        write('#distance','');visible('#hint .track',false)
        write('#signal','En pausa');write('#readout','Sin seguimiento');$('#hint').dataset.safe='no'
      }
    }else if(mode==='practica'){
      write('#feedback',feedback()+(dim?' · Luz baja':''))
      $('#primary').disabled=holding||direction()!=='Centro'||input.fast||input.slow||input.down
    }else if(!holding)simulate(dt)
  }
  if(mode==='inicio'||mode==='calibrar'||mode==='practica')time+=dt
  if(probe)audition(now)
  else sound.set(g,time,['pausa','perdida','error','fallo'].includes(mode)||active()&&missing)
  visible('#unlock',sound.suspended())
  if(['play','inicio','calibrar','practica'].includes(mode)||(mode==='fin'&&g.stage==='ganada'))world.draw(g,time,dt,mode!=='play')
}
choose('rescate')
$('#practice').checked=location.hash==='#prueba'
on('#listen',listen)
on('#pause',pause);on('#home',home);on('#retry',calibrate)
on('#start',start);on('#unlock',sound.arm)
on('#botiquin',()=>choose('botiquin'));on('#rescate',()=>choose('rescate'))
on('#sound',()=>$('#sound').setAttribute('aria-pressed',sound.toggle()))
visible('#full',document.fullscreenEnabled)
on('#full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{visible('#full',false)}})
addEventListener('pointerdown',e=>{if(!e.target.closest('#sound'))sound.arm()},{passive:true})
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(e.code==='KeyM')$('#sound').click()
  else if(e.code==='KeyC'&&(active()||mode==='pausa'))calibrate()
  else if(e.code==='Escape'){
    if(mode==='play')pause()
    else if(mode==='pausa')resume()
    else if(!ctxLost)home()
  }
})
addEventListener('pagehide',()=>{release();sound.pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    stopListen()
    if(['play','calibrar','practica','pausa'].includes(mode)){release();show('pausa','Pausa','La webcam se apagó al salir de la pestaña.','Continuar',calibrate)}
    sound.pause()
  }
})
scene3d($('#bosque'),()=>{
  ctxLost=true;release();sound.pause();show('fallo','Pausa gráfica','Esperando que el navegador recupere la imagen.','Recargar',()=>location.reload())
},()=>{
  ctxLost=false;world.draw(g,time,0,false)
  if(ended(g))result()
  else show('pausa','Imagen recuperada','Podés seguir desde este punto.','Continuar',calibrate)
}).then(api=>{
  world=api;ready=true;$('#start').disabled=false;write('#label','Jugar con webcam')
  if(qa){
    window.rideState=()=>({g,mode,input,signal:{missing,cause,interruptions,recovered,resetCause,dim,sensitivity,gaps},stats:world.stats(),audio:sound.report(),live:!!stop})
    window.rideMeters=sound.measure
    window.inspectRide=(mission,s,returning=false)=>{
      release();debug=true;choose(mission);g.s=s;g.dir=returning?-1:1;g.turn=returning?1:0;g.boarding=g.turn;g.phase=1;g.clock=returning?104:18
      show('play');hud();world.draw(g,time,0,false)
    }
    window.advanceRide=(data,dt)=>{debug=true;input={...neutral(),...data};simulate(dt);world.draw(g,time,0,false)}
  }
  requestAnimationFrame(frame)
}).catch(e=>{console.error(e);show('fallo','Sin imagen 3D','Activá la aceleración gráfica en Chrome o Edge y volvé a abrir el juego.','Recargar',()=>location.reload())})
