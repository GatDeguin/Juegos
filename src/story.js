// Keep the ring on the same Three.js instance as Stage, including in the standalone file.
export {
  CanvasTexture, SRGBColorSpace, PlaneGeometry, Group, Vector2,
  MeshBasicMaterial, FrontSide, AdditiveBlending, NormalBlending,
  Mesh, MeshStandardMaterial, Vector3, CylinderGeometry, InstancedMesh,
  Matrix4, Quaternion, Color, BufferGeometry, Float32BufferAttribute,
  Points, PointsMaterial, CatmullRomCurve3, DynamicDrawUsage,
  Scene, PerspectiveCamera, WebGLRenderer, FogExp2, HemisphereLight, DirectionalLight
} from 'three'
export {ringArt} from './ring-art.js'
export {PunchReplay,insertMs,contactMs} from './vision/impact-replay.mjs'
export {canScan} from './impact-scan.js'
export {abrirRitmo} from './ritmo-gimnasio.js'
export {FightTiming} from './vision/retardo.mjs'
export {BoxingAudio,ringMaster} from './puerto/sound.js'
export {HeavyBag} from './vision/heavy-bag.mjs'
export {circuitMenu,circuitHUD,gymMap,circuitSummary,roundLog} from './gym-coach.js'
export {GymCircuit,stations} from './vision/gym-circuit.mjs'
export {Duel,Ring,validMotion,ringWorld} from './vision/ring.mjs'
export {cartel} from './vision/cartel.mjs'
export {clubTheme} from './puerto/club-theme.js'
export {locker} from './puerto/vestuario.js'
import {Camera} from './vision/camera.js'
import {Stage} from './scene.js'
import {award} from './puerto/vuelta.js'
import {Foley} from './audio.js'
import {clearAlbum,viewAlbum} from './album.js'

const $=s=>document.querySelector(s)
const defaults={voice:.92,depth:.88,stability:.62,shade:.74,font:1,reading:1,palms:true,gloves:true,goals:true,pov:1,povImpact:.85,replayPunch:true,anatomy:true,southpaw:false,dominant:0,coach:true,cinematic:true}
const objectives={
  pu:[['Esquivá','Dodge','dodge'],['Bloqueá','Block','block'],['Contraatacá','Counter','counter']],
  ve:[['Interceptá drones','Intercept drones','kill'],['Encadená aciertos','Chain hits','combo'],['Evitá daños','Avoid damage','clean']],
  vu:[['Registrá vuelos','Tag birds','hit'],['Aciertos seguidos','Successive tags','combo'],['Capturas rápidas','Quick tags','quick']]
}
function read(key){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
const pad=n=>String(n).padStart(2,'0')
const moments=[["Gimnasio cerrado · Tres alquileres vencidos","After hours · Three months behind"],["Lunes · Un recibo y dos billetes de menos","Monday · A receipt and two missing bills"],["Un tasador acaba de fotografiar el ring","An appraiser just took pictures of the ring"],["Sábado, 5 AM · El tasador espera en la puerta","Saturday, 5 AM · The appraiser is outside"],["Segundo sábado · Turno noche","Second Saturday · Night shift"],["Después de la última clase","After the last class"],["Segunda rueda · Liga local","Second stage · Local league"],["Agua caliente en el vestuario","Hot water in the locker room"],["Una cruz al lado de cada deuda","A cross next to every debt"],["El costo de abrir el gimnasio","What it costs to open the gym"],["Martes de asamblea","Tuesday’s meeting"],["Vestuarios · Acceso restringido","Locker rooms · Access restricted"],["La foto de Inés salió en el diario","Inés made the paper"],["Pesaje · El reclamo circula","Weigh-in · The claim makes the rounds"],["Primer día de cobro","First payday"],["Antes del control médico","Before the medical exam"],["Club Pulso · Quedan dos peleas","Club Pulso · Two fights to go"],["Final de la liga local","Local league final"],["Club Pulso · Antes del primer turno","Club Pulso · Before the first class"]]
export function createStory(id,scenes,api){
  const prefix='juegos.'+id+'.'
  const settingsDefaults=id==='pu'?{...defaults,povWidth:1.04,nearGloves:.96,raiseArms:true,pointMenus:true}:defaults
  const options={...settingsDefaults}
  const saved=read(prefix+'ajustes')
  for(const k in settingsDefaults){
    if(typeof settingsDefaults[k]===typeof saved[k]&&(typeof settingsDefaults[k]==='boolean'||Number.isFinite(saved[k])&&saved[k]>=0&&saved[k]<=2))options[k]=saved[k]
  }
  if(id==='pu'){
    options.povWidth=Math.min(1.20,Math.max(.94,options.povWidth))
    options.nearGloves=Math.min(1.08,Math.max(.84,options.nearGloves))
  }
  const state=read(prefix+'historia')
  const progress={seen:{...state.seen},medals:{...state.medals},pending:!!state.pending,finished:!!state.finished,
    round:Number.isInteger(state.round)&&state.round>=0&&state.round<40?state.round:null}
  const total={pu:18,ve:10,vu:40}[id]
  const cam=new Camera(id,options),stage=new Stage(id,cam,options)
  const foley=new Foley(id,()=>api.volume()*api.effects(),api.audioEngine)
  const host=document.createElement('div')
  host.id='journey'
  host.dataset.game=id
  host.innerHTML='<div id="medal" hidden></div><div id="cinema" hidden><div class="shade"></div><div id="frameName"></div><div id="speech"><strong></strong><span></span></div><button id="holdFilm"></button></div><dialog id="studio"></dialog>'
  document.body.append(host)
  host.insertAdjacentHTML('beforeend','<div id="radio" hidden role="status"></div><div id="highHands" hidden></div>')
  const caption=$('#radio'),gesture=$('#highHands')
  let pointer,hint,aimed,pointPage='',manualUntil=0
  if(id==='pu'){
    host.insertAdjacentHTML('beforeend','<div id="menuFinger" aria-hidden="true" hidden></div><div id="menuFingerHelp" role="status" hidden></div>')
    pointer=$('#menuFinger');hint=$('#menuFingerHelp')
    const manual=()=>{
      if(pointPage)manualUntil=performance.now()+750
    }
    for(const kind of ['pointerdown','keydown'])document.addEventListener(kind,manual,true)
  }
  function pointAt(button){
    if(button===aimed)return
    aimed?.removeAttribute('data-pointed')
    aimed=button
    aimed?.setAttribute('data-pointed','')
  }
  function pointMenu(menu,now){
    const page=menu?document.body.dataset.page:''
    const ctl=cam.menuPoint
    if(page!==pointPage){
      pointPage=page
      ctl.lost()
      pointAt(null)
      pointer.hidden=true
      hint.hidden=!page||page==='home'
      hint.textContent=pointHelp()
    }
    if(!page)return false
    const p=now<manualUntil?ctl.lost():ctl.read(cam.box,cam.tracker,now)
    if(p===undefined)return false
    if(!p){
      pointAt(null)
      if(!pointer.hidden)hint.textContent=pointHelp()
      if(page==='home')hint.hidden=true
      pointer.hidden=true
      return false
    }
    const rect=(menu.querySelector('.panel')||menu).getBoundingClientRect()
    const x=Math.max(0,rect.left)+p.x*(Math.min(innerWidth,rect.right)-Math.max(0,rect.left))
    const y=Math.max(0,rect.top)+p.y*(Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top))
    let button=document.elementFromPoint(x,y)?.closest('button[data-act]')
    const act=button?.dataset.act
    // El segundo clic sobre el rival ya elegido inicia una pelea. Con
    // el índice se exige apuntar explícitamente al botón Pelear.
    if(!button||!menu.contains(button)||button.disabled||button.hidden||
       button.matches('.pick.chosen,[aria-disabled=true]')||
       !(page==='home'?act==='locker':page==='select'?/^(rival\d+|fixed|slow|start|home|training)$/.test(act):/^wear/.test(act)))button=null
    const confirmed=ctl.hold(button)
    pointAt(ctl.target)
    pointer.hidden=hint.hidden=false
    pointer.style.left=Math.max(0,Math.min(innerWidth,x))+'px'
    pointer.style.top=Math.max(0,Math.min(innerHeight,y))+'px'
    pointer.style.setProperty('--held',(confirmed?360:ctl.progress*360)+'deg')
    const text=button?(button.getAttribute('aria-label')||button.textContent.trim()):pointHelp()
    if(text!==hint.textContent)hint.textContent=text
    if(confirmed){
      button.click()
      return true
    }
    return false
  }
  const pointHelp=()=>pointPage==='home'?tr('Señalá la percha para abrir el vestuario.','Point to the hanger to enter the locker room.'):
    tr('Señalá con el índice y sostené hasta llenar el círculo.','Point with one index finger and hold until the circle fills.')
  const spoken=new Set()
  let call=null,quietUntil=0,expires=0
  // Pulso's commentary and previews share the effects context and limiter.
  // Keep other games' audio paths and the standalone-media fallback intact.
  let cueLine,previewLine
  function mixLine(audio){
    audio.volume=options.voice*api.volume()
    if(id!=='pu')return
    try{
      const m=api.audioEngine?.()
      if(!m?.speak)return
      const s=m.ctx.createMediaElementSource(audio)
      s.connect(m.speak)
      audio.volume=1
      m.level(m.voiceLevel,options.voice,.006)
      const lift=()=>m.voiceFocus(false)
      const duck=()=>m.voiceFocus(options.voice>0&&api.volume()>0)
      audio.addEventListener('playing',duck)
      audio.addEventListener('pause',lift)
      audio.addEventListener('ended',lift)
      return {set(){m.level(m.voiceLevel,options.voice,.012);if(!audio.paused)duck()},
        close(){
          audio.removeEventListener('playing',duck)
          audio.removeEventListener('pause',lift)
          audio.removeEventListener('ended',lift)
          lift();s.disconnect()
        }}
    }catch{}
  }
  function silence(){
    call?.pause();cueLine?.close();cueLine=call=null;caption.hidden=true
  }
  function endPreview(){
    preview?.pause();previewLine?.close();previewLine=preview=null
  }
  function cue(kind){
    const line=RADIO[kind],now=performance.now()
    if(id==='pu'&&document.hidden)return
    if(!line||!task||cut||!options.coach||!api.playing()||spoken.has(kind)||now<quietUntil)return
    if(id==='pu'&&kind==='warn'&&task.kind==='block'&&!task.won)return
    if(stage.chapter>2&&!['wind','flow','cascade','focus','breath','empty'].includes(kind))return
    silence()
    spoken.add(kind)
    call=new Audio(line.audio)
    if(options.voice*api.volume()){
      cueLine=mixLine(call)
      call.play().catch(()=>{})
    }
    caption.textContent=line.who+'   ·   '+tr(line.es,line.en)
    caption.hidden=false
    expires=now+Math.max(2250,caption.textContent.length*57)
    quietUntil=expires+1800
  }
  const cine=$('#cinema'),panel=$('#studio'),hold=$('#holdFilm'),goal=$('#medal')
  const tr=(es,en)=>api.en()?en:es
  const pref=()=>{try{localStorage.setItem(prefix+'ajustes',JSON.stringify(options))}catch{}}
  const save=()=>{try{localStorage.setItem(prefix+'historia',JSON.stringify(progress))}catch{}}
  let cut=null,last=0,voice=null,paused=false,task=null,preview=null,previous
  let context,source,analyser,data,awaitingFrame=false
  const tname=()=>tr('Historia','Story')
  function level(){
    if(!analyser||!voice||voice.paused)return 0
    analyser.getByteTimeDomainData(data)
    let sum=0
    for(const v of data)sum+=(v-128)**2
    return Math.min(1,Math.sqrt(sum/data.length)/20)
  }
  function stop(){
    if(voice){voice.pause();voice.removeAttribute('src');voice.load();voice=null}
    source?.disconnect()
    source=null
    awaitingFrame=false
  }
  function audio(line){
    stop()
    voice=new Audio(line.audio)
    voice.volume=options.voice*api.volume()
    try{
      const engine=id==='pu'?api.audioEngine?.():null
      if(engine?.speak&&context!==engine.ctx){context=engine.ctx;analyser=null}
      context??=new AudioContext()
      if(!analyser){
        analyser=context.createAnalyser()
        analyser.fftSize=256
        data=new Uint8Array(analyser.fftSize)
        const room=context.createDelay(.3),wet=context.createGain()
        wet.gain.value=id==='ve'?.115:.05;room.delayTime.value=id==='vu'?.118:.082
        const output=engine?.speak||context.destination
        analyser.connect(output)
        analyser.connect(room).connect(wet).connect(output)
      }
      context.resume().catch(()=>{})
      source=context.createMediaElementSource(voice)
      source.connect(analyser)
      if(engine?.speak){
        // Analyse the unattenuated voice. Master volume and the speech
        // slider are applied downstream, never twice or to facial motion.
        voice.volume=1
        engine.level(engine.voiceLevel,options.voice,.006)
      }
    }catch{}
    // The first render can compile skin, fabrics and the club set.
    // Decode now, but don't spend the first line behind that work.
    awaitingFrame=id==='pu'&&cut.index===0
    if(!paused&&!awaitingFrame)voice.play().catch(()=>{})
  }
  function nextLine(){
    if(cut.award){
      cut.award.finish()
      cut.award=null
      cut.t=0
      cine.classList.remove('presenting')
      $('#champion').hidden=true
      api.duck(true)
    }
    const line=cut.scene.lines[++cut.index]
    if(!line){
      const end=cut.end,done=cut.done
      if(!cut.readOnly){
        progress.seen[cut.scene.no]=true
        if(end){progress.pending=false;progress.finished=true}
        save()
      }
      stop()
      cut=null;cine.hidden=true
      document.documentElement.removeAttribute('data-film')
      api.duck(false)
      if(paused)api.audioState?.()
      stage.clear()
      done?.()
      return
    }
    cut.line=line
    if(!cut.index){foley.play('film');if(id==='ve')foley.play('train');if(id==='vu')foley.play('chirp',.75)}
    cut.elapsed=0;cut.progress=0
    const msg=api.en()?line.en:line.es
    cut.duration=Math.max(line.time+.38,msg.length*.045*options.reading+.48)
    $('#speech strong').textContent=line.who
    $('#speech span').textContent=msg
    audio(line)
  }
  function pause(value){
    if(!cut||value===paused)return
    paused=value;cut.paused=value
    api.audioState?.()
    if(paused)voice?.pause()
    else if(voice&&!voice.ended&&!awaitingFrame)voice.play().catch(()=>{})
    hold.textContent=paused?tr('▶  Reanudar','▶  Resume'):'Ⅱ'
    hold.setAttribute('aria-label',paused?tr('Reanudar','Resume'):tr('Pausar escena','Pause scene'))
    cine.classList.toggle('held',paused)
    last=performance.now()
  }
  // Skip through the same completion path as the last spoken line, including
  // the epilogue save.
  let skip,filmNav
  if(id==='pu'||id==='vu'){
    skip=document.createElement('button')
    skip.id='skipBoutFilm'
    skip.onclick=()=>{
      if(!cut)return
      cut.index=cut.scene.lines.length-1
      nextLine()
    }
    if(id==='vu'){
      filmNav=document.createElement('div')
      filmNav.id='flightNav'
      const restart=document.createElement('button'),advance=document.createElement('button')
      restart.type=advance.type="button"
      restart.onclick=()=>{if(cut){cut.index=-1;nextLine()}}
      advance.onclick=()=>{if(cut)nextLine()}
      filmNav.append(restart,advance,skip);cine.append(filmNav)
    }else cine.append(skip)
  }
  function show(scene,end,done,readOnly=false,won=false){
    if(filmNav){
      filmNav.children[0].textContent=tr('Repetir','Replay')
      filmNav.children[1].textContent=tr('Avanzar','Next')
    }
    if(skip)skip.textContent=tr('Omitir escena','Skip scene')
    silence()
    task=null;goal.hidden=true
    if(!readOnly){progress.pending=end;save()}
    cut={scene,readOnly,index:-1,t:0,progress:0,elapsed:0,level:0,end,done}
    if(id==='pu'){
      cut.en=!!api.en()
      // Minutes on the club clock, independent of the round timer.
      cut.beforeSunrise=({3:300,4:337,18:270})[scene.no]||0
    }
    last=performance.now()
    cine.hidden=false
    document.documentElement.dataset.film=id
    const chapter=end&&id==='pu'?tr('Epílogo','Epilogue'):tr('Capítulo ','Chapter ')+pad(1+scenes.indexOf(scene))
    const head=$('#frameName')
    head.innerHTML='<small>'+chapter+'</small>'+tr(scene.title,scene.en)
    if(id==='pu'&&moments[scene.no]){
      const mark=document.createElement('span')
      mark.textContent=tr(...moments[scene.no])
      head.append(mark)
    }
    cine.style.setProperty('--sub',options.font)
    cine.style.setProperty('--box',options.shade)
    api.duck(true)
    paused=true;pause(false)
    if(won&&end&&id==='pu'){
      if(!$('#champion'))cine.insertAdjacentHTML('beforeend',
        '<div id="champion" role="status"><strong>Vega</strong><span></span></div>')
      const tag=$('#champion')
      tag.querySelector('span').textContent=tr('Campeón de la Liga Local','Local League Champion')
      tag.hidden=false
      cine.classList.add('presenting')
      cut.award=award(api,options,tag)
      cut.duration=cut.award.duration
      cut.line={who:''}
      api.champion?.()
      cut.award.tick(0,document.hidden)
    }else nextLine()
    if(document.hidden)pause(true)
  }
  function frame(){
    const now=performance.now()
    const playing=!cut&&!panel.open&&api.playing()
    const camera=api.camera()
    let target=null
    const spatial=id==='pu'&&!panel.open&&!document.hidden&&camera?.status==='ready'&&
       camera.stream&&camera.spatial&&!cam.failed
    if(spatial&&options.raiseArms){
      target=cut?(paused?hold:skip):api.armButton?.()
      if(!target?.isConnected||target.hidden||target.disabled)target=null
    }
    const confirm=cam.raised?.sample(cam.box,target,now)
    cam.tick(camera,playing&&!target,api.pause)
    foley.mix(playing||cut&&!paused)
    if(id==='pu'&&pointMenu(spatial&&!playing&&!cut&&!confirm&&!cam.raised.blockPause&&options.pointMenus&&api.pointMenu?.(),now))return true
    if(confirm){
      gesture.hidden=true
      target.click()
      return true
    }
    const prompt=target&&(cam.raised.lower||cam.raised.progress>.14)
    gesture.hidden=!prompt&&(!playing||cam.gesture<.22)
    if(!gesture.hidden){
      const skipping=target===skip||target?.id==='skip'||target?.id==='impactReplay'
      const action=prompt?(skipping?tr('Omitir','Skip'):tr('Continuar','Continue')):tr('Pausa','Pause')
      gesture.textContent=prompt&&cam.raised.lower?tr('Bajá las manos y volvé a subirlas','Lower both hands and raise them again'):
        action+'  '+Math.round((prompt?cam.raised.progress:Math.min(1,cam.gesture/1.45))*100)+'%'
    }
    if(!playing&&call)silence()
    else if(now>expires)caption.hidden=true
    if(panel.open)return true
    if(!cut){
      goal.hidden=(id==='pu'&&!caption.hidden)||!task||!options.goals||!api.playing()||now>task.until
      return false
    }
    api.pump(now)
    const dt=awaitingFrame?0:Math.max(0,Math.min(.25,(now-last)*.001))
    last=now
    if(!paused){
      cut.elapsed+=dt
      cut.t+=dt
      cut.level=level()
      if(id==='pu'){
        // Share the current voice track with both faces. No second audio
        // graph and no microphone input. The same buffer is reused per frame.
        cut.speechPCM=analyser&&voice&&!voice.paused?data:null
        cut.speechHz=context?.sampleRate||48000
        cut.speechTime=voice?.currentTime??cut.elapsed
      }
      cut.progress=Math.min(1,cut.elapsed/cut.duration)
      cut.award?.tick(cut.t,false)
      if(cut.elapsed>=cut.duration&&(!voice||voice.ended||voice.paused||cut.elapsed>cut.duration+1.5))nextLine()
    }
    if(cut){
      const a=api.still()?0:cut.t
      $('#frameName').style.opacity=String(Math.min(1,Math.max(0,(id==='pu'?5.1:3.5)-cut.t)))
      const pending=awaitingFrame?voice:null
      api.film(a,paused?0:dt,cut)
      if(pending&&voice===pending&&awaitingFrame&&!paused){
        awaitingFrame=false
        last=performance.now()
        pending.play().catch(()=>{})
      }
    }
    return true
  }
  hold.onclick=()=>pause(!paused)
  const interrupt=()=>{
    if(cut)pause(true)
    // These two short media elements do not pass through Pulso's game bus.
    if(id==='pu'){endPreview();if(call)silence()}
  }
  window.addEventListener('blur',interrupt)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
  for(const type of ['keydown','keyup','pointerdown','pointerup','pointermove','mousedown','mouseup','click','wheel','touchstart','touchend','contextmenu']){
    window.addEventListener(type,event=>{
      if(!cut&&!panel.open)return
      const key=event.key
      if(cut&&filmNav&&filmNav.contains(event.target)&&[' ','Enter'].includes(key))return
      if(cut&&skip&&type==='keydown'&&!event.repeat&&(key==='s'||key==='S'||event.target===skip&&[' ','Enter'].includes(key))){
        event.preventDefault();event.stopImmediatePropagation();skip.click();return
      }
      if(cut&&type==='keydown'&&!event.repeat&&['Escape',' ','Enter'].includes(key)){
        event.preventDefault();event.stopImmediatePropagation();pause(!paused);return
      }
      if(panel.open&&type==='keydown'&&key==='Escape'){
        event.preventDefault();event.stopImmediatePropagation();panel.close();return
      }
      if(host.contains(event.target))return
      event.stopImmediatePropagation()
    },true)
  }
  // Stop propagation only after native dialog controls have acted.
  for(const type of ['pointerdown','pointerup','pointermove','keydown','keyup','click','input','change','touchstart','touchend']){
    host.addEventListener(type,e=>e.stopPropagation())
  }
  function newGoal(level,sector){
    const corner=id==='pu'&&api.cornerGoal?.(level)
    const index=corner?objectives.pu.findIndex(x=>x[2]===corner.kind):(level+sector)%3
    const [es,en,kind]=objectives[id][index]
    const target=id==='vu'?Math.min(2+Math.floor(level/10),5):id==='pu'?(corner?.goal??1+Math.floor(level/6)):kind==='clean'?1:Math.min(api.targets(),2+Math.floor(level/4))
    task={name:tr(es,en),kind,target,count:0,key:level+'.'+sector,won:false,until:performance.now()+4400}
    updateGoal()
  }
  function updateGoal(){
    goal.textContent=(id==='ve'?'BONUS · ':'')+(task.won?'★  ':'☆  ')+task.name+'   '+task.count+' / '+task.target
    goal.classList.toggle('won',task.won)
  }
  function event(kind,combo,fast){
    cue(kind)
    if(!task||task.won||cut)return
    if(kind===task.kind||id!=='pu'&&task.kind==='block'&&kind==='parry'||task.kind==='quick'&&kind==='hit'&&fast)task.count++
    else if(task.kind==='combo'&&['kill','hit','miss','protected','damage','escape'].includes(kind)){
      task.count=['hit','kill'].includes(kind)?Math.min(task.count+1,combo):0
    }
    else if(task.kind==='clean'&&kind==='damage')task.failed=true
    else if(task.kind==='clean'&&kind==='clear'&&!task.failed)task.count=1
    else return
    if(task.count>=task.target){
      task.won=true
      foley.play('award')
      progress.medals[task.key]=true;save()
    }
    task.until=performance.now()+(task.won?2600:1150)
    updateGoal()
  }
  function start(level,sector=0){
    stage.clear()
    stage.chapter=level
    stage.sector=sector
    silence();spoken.clear();quietUntil=0
    task=null;goal.hidden=true
    if(level<0)return
    const scene=scenes.filter(s=>s.no<=level).at(-1)
    if(progress.pending){show(scenes.at(-1),true,api.home,false,id==='pu');return}
    if(level===0&&!sector&&progress.finished)renew()
    const after=()=>newGoal(level,sector)
    if(!progress.seen[scene.no])show(scene,false,after)
    else after()
  }
  function end(done,won=false){
    if(won||!progress.finished)show(scenes.at(-1),true,done,false,won)
    else done()
  }
  function renew(){
    progress.seen={};progress.finished=false;progress.pending=false;progress.round=null;save()
  }
  const settingsName=()=>tr('Historia y cámara','Story & camera')
  const resetLabel=()=>tr('Reiniciar progreso','Reset progress')
  function settings(){
    previous=document.activeElement
    const title=settingsName()
    const label=(key,es,en,min=0,max=1,step=.05)=>'<label><span>'+tr(es,en)+'</span><input type="range" data-opt="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+options[key]+'"><output>'+Math.round(options[key]*100)+'%</output></label>'
    const toggle=(key,es,en)=>'<label><span>'+tr(es,en)+'</span><input type="checkbox" data-opt="'+key+'" '+(options[key]?'checked':'')+'></label>'
    panel.innerHTML='<header><h2>'+title+'</h2><button data-job="close" aria-label="'+tr('Volver','Back')+'">×</button></header>'+
      '<p>'+api.summary()+'　·　★ '+Object.keys(progress.medals).length+' / '+(id==='ve'?30:total)+'</p>'+
      '<div class="mixers"><section><h3>'+tr('Diálogo','Dialogue')+'</h3>'+
      label('voice','Voces en español','Spanish voices')+label('font','Subtítulos','Subtitle size',.85,1.45)+
      label('shade','Fondo del texto','Subtitle backdrop',.2,1)+label('reading','Tiempo de lectura','Reading time',1,2,.1)+
      toggle('coach','Consejos en vivo','Live coaching')+toggle('cinematic','Efectos de cine','Cinematic effects')+
      (id==='pu'?toggle('replayPunch','Repetir el golpe decisivo','Instant knockout replay')+toggle('anatomy','Rayos X en la repetición','X-ray in knockout replay'):'')+
      '<button data-job="listen">▷　'+tr('Probar voz','Test voice')+'</button>'+
      (id==='vu'?' <button data-job="album">'+tr('Cuaderno de campo','Field journal')+'</button>':'')+'</section><section><h3>'+tr('Juego y seguimiento','Game & tracking')+'</h3>'+
      label('depth','Paralaje','Parallax',0,1.4)+label('stability','Estabilidad','Stability')+
      toggle('palms','Pausa con dos palmas','Two-palm pause')+toggle('goals','Desafíos extra','Bonus challenges')+
      (id==='pu'?'':'<label>'+tr('Mano de control','Tracking hand')+'<select data-opt="dominant">'+[tr('Automática','Auto'),tr('Izquierda','Left'),tr('Derecha','Right')].map((s,i)=>'<option value="'+i+'" '+(options.dominant===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label>')+
      (id==='pu'?toggle('raiseArms','Avanzar con ambos brazos','Raise both arms to continue')+
        toggle('pointMenus','Señalar rivales y equipo con el índice','Point to select rivals and gear')+
        toggle('southpaw','Guardia zurda · números con derecha adelantada','Southpaw · numbers lead with the right')+
        label('povWidth','Campo visual en primera persona','First-person field of view',.94,1.2,.02)+
        label('nearGloves','Guantes de cerca','Gloves up close',.84,1.08,.02)+
        label('povImpact','Impactos en primera persona','First-person impact intensity')+
        '<label>'+tr('Perspectiva','View')+'<select data-opt="pov" aria-describedby="povHelp">'+[tr('Tribuna','Ringside'),tr('POV con cámara','Webcam POV'),tr('Primera persona','First person')].map((s,i)=>'<option value="'+i+'" '+(options.pov===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label><small id="povHelp">'+tr('POV con cámara muestra el combate sobre el hombro si no hay webcam. Para ver tus guantes sin webcam, elegí Primera persona.','Webcam POV shows fights over the shoulder without a webcam. Choose First person to see your gloves without a webcam.')+'</small>':toggle('gloves','Guantes articulados','Articulated gloves'))+
      '</section></div><div class="actions"><button data-job="defaults">'+tr('Restaurar estos ajustes','Restore these settings')+'</button><button class="danger" data-job="zero">'+resetLabel()+'</button></div>'
    if(!panel.open)panel.showModal()
  }
  panel.oninput=e=>{
    const i=e.target,k=i.dataset.opt
    if(!Object.hasOwn(settingsDefaults,k))return
    options[k]=i.type==='checkbox'?i.checked:Number(i.value)
    if(i.type==='range')i.nextElementSibling.value=Math.round(options[k]*100)+'%'
    if(previewLine)previewLine.set()
    else if(preview)preview.volume=api.volume()*options.voice
    pref()
  }
  panel.onclose=()=>{endPreview();previous?.focus();api.resetTime()}
  panel.onclick=e=>{
    const job=e.target.closest('[data-job]')?.dataset.job
    if(!job)return
    endPreview()
    if(job==='close')panel.close()
    if(job==='album')viewAlbum(panel,tr,api.place)
    if(job==='listen'){
      preview=new Audio(scenes[0].lines[0].audio)
      previewLine=mixLine(preview)
      preview.play().catch(()=>{})
    }
    if(job==='defaults'||job==='zero'){
      const zero=job==='zero'
      panel.innerHTML='<h2>'+tr('¿Confirmás el cambio?','Confirm this change?')+'</h2><p>'+(zero?tr('Se borrarán la historia, los récords y los desbloqueos de este juego.'+(id==='vu'?' También se borran las fotos del cuaderno.':'')+' Se conservan los ajustes y la calibración.','Clears this game’s story, scores and unlocks.'+(id==='vu'?' Field journal photos will be erased too.':'')+' Settings and calibration are kept.'):tr('Se restauran solo los ajustes de esta pantalla. Tu progreso se conserva.','Only settings on this screen are restored. Progress is kept.'))+'</p><div class="actions"><button data-job="cancel">'+tr('Cancelar','Cancel')+'</button><button class="danger" data-job="'+(zero?'erase':'restore')+'">'+(zero?tr('Borrar todo el progreso','Erase all progress'):tr('Restaurar','Restore'))+'</button></div>'
      panel.querySelector('button').focus()
    }
    if(job==='restore'){Object.assign(options,settingsDefaults);pref();settings()}
    if(job==='cancel')settings()
    if(job==='erase'){
      if(id==='vu')clearAlbum()
      progress.medals={};renew();task=null;panel.close();api.erase();api.home()
    }
  }
  return {start,end,event,frame,cam,stage,options,settingsName,settings,renew,progress,cue,foley,
    revisit:(scene,done)=>{
      if(id!=="pu"||!scenes.includes(scene)||cut)return
      stage.clear();stage.chapter=scene.no;stage.sector=0
      show(scene,scene===scenes.at(-1),done,true,scene===scenes.at(-1))
    },
    album:()=>{previous=document.activeElement;viewAlbum(panel,tr,api.place)},
    recordRound:n=>{progress.round=Math.min(39,n);save()},
    render:(w,gameplay)=>{stage.flash=api.flash?.()??true;stage.draw(w,gameplay,cut,api.still(),api.quality())},
    title:(resume=false)=>progress.pending?tr('Epílogo','Epilogue'):resume?tr('Continuar historia','Continue story'):tname(),
    get active(){return !!cut},get cut(){return cut}}
}
