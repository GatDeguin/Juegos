export {abrirRitmo} from './ritmo-gimnasio.js'
export {BoxingAudio} from './puerto/sound.js'
export {HeavyBag} from './vision/heavy-bag.mjs'
export {Duel,Ring,validMotion,ringWorld} from './vision/ring.mjs'
import {Camera} from './vision/camera.js'
import {Stage} from './scene.js'
import {Foley} from './audio.js'
import {clearAlbum,viewAlbum} from './album.js'

const $=s=>document.querySelector(s)
const defaults={voice:.92,depth:.88,stability:.62,shade:.74,font:1,reading:1,palms:true,gloves:true,goals:true,pov:1,southpaw:false,dominant:0,coach:true,cinematic:true}
const objectives={
  pu:[['Esquivá','Dodge','dodge'],['Bloqueá','Block','block'],['Contraatacá','Counter','counter']],
  ve:[['Interceptá drones','Intercept drones','kill'],['Encadená aciertos','Chain hits','combo'],['Evitá daños','Avoid damage','clean']],
  vu:[['Registrá vuelos','Tag birds','hit'],['Aciertos seguidos','Successive tags','combo'],['Capturas rápidas','Quick tags','quick']]
}
function read(key){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
const pad=n=>String(n).padStart(2,'0')
export function createStory(id,scenes,api){
  const prefix='juegos.'+id+'.'
  const options={...defaults}
  const saved=read(prefix+'ajustes')
  for(const k in defaults){
    if(typeof defaults[k]===typeof saved[k]&&(typeof defaults[k]==='boolean'||Number.isFinite(saved[k])&&saved[k]>=0&&saved[k]<=2))options[k]=saved[k]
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
  const spoken=new Set()
  let call=null,quietUntil=0,expires=0
  function silence(){
    call?.pause();call=null;caption.hidden=true
  }
  function cue(kind){
    const line=RADIO[kind],now=performance.now()
    if(!line||!task||cut||!options.coach||!api.playing()||spoken.has(kind)||now<quietUntil)return
    if(stage.chapter>2&&!['wind','flow','cascade','focus','breath','empty'].includes(kind))return
    silence()
    spoken.add(kind)
    call=new Audio(line.audio)
    call.volume=options.voice*api.volume()
    if(call.volume)call.play().catch(()=>{})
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
  let context,source,analyser,data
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
  }
  function audio(line){
    stop()
    voice=new Audio(line.audio)
    voice.volume=options.voice*api.volume()
    try{
      context??=new AudioContext()
      if(!analyser){
        analyser=context.createAnalyser()
        analyser.fftSize=256
        data=new Uint8Array(analyser.fftSize)
        const room=context.createDelay(.3),wet=context.createGain()
        wet.gain.value=id==='ve'?.115:.05;room.delayTime.value=id==='vu'?.118:.082
        analyser.connect(context.destination)
        analyser.connect(room).connect(wet).connect(context.destination)
      }
      context.resume().catch(()=>{})
      source=context.createMediaElementSource(voice)
      source.connect(analyser)
    }catch{}
    if(!paused)voice.play().catch(()=>{})
  }
  function nextLine(){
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
    if(paused)voice?.pause()
    else if(voice&&!voice.ended)voice.play().catch(()=>{})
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
  function show(scene,end,done,readOnly=false){
    if(filmNav){
      filmNav.children[0].textContent=tr('Repetir','Replay')
      filmNav.children[1].textContent=tr('Avanzar','Next')
    }
    if(skip)skip.textContent=tr('Omitir escena','Skip scene')
    silence()
    task=null;goal.hidden=true
    if(!readOnly){progress.pending=end;save()}
    cut={scene,readOnly,index:-1,t:0,progress:0,elapsed:0,level:0,end,done}
    last=performance.now()
    cine.hidden=false
    document.documentElement.dataset.film=id
    const chapter=end&&id==='pu'?tr('Epílogo','Epilogue'):tr('Capítulo ','Chapter ')+pad(1+scenes.indexOf(scene))
    $('#frameName').innerHTML='<small>'+chapter+'</small>'+tr(scene.title,scene.en)
    cine.style.setProperty('--sub',options.font)
    cine.style.setProperty('--box',options.shade)
    api.duck(true)
    paused=true;pause(false)
    nextLine()
    if(document.hidden)pause(true)
  }
  function frame(){
    const now=performance.now()
    const playing=!cut&&!panel.open&&api.playing()
    cam.tick(api.camera(),playing,api.pause)
    foley.mix(playing||cut&&!paused)
    gesture.hidden=!playing||cam.gesture<.22
    if(!gesture.hidden){
      gesture.textContent=tr('Pausa','Pause')+'  '+Math.round(Math.min(1,cam.gesture/1.45)*100)+'%'
    }
    if(!playing&&call)silence()
    else if(now>expires)caption.hidden=true
    if(panel.open)return true
    if(!cut){
      goal.hidden=(id==='pu'&&!caption.hidden)||!task||!options.goals||!api.playing()||now>task.until
      return false
    }
    api.pump(now)
    const dt=Math.max(0,Math.min(.25,(now-last)*.001))
    last=now
    if(!paused){
      cut.elapsed+=dt
      cut.t+=dt
      cut.level=level()
      cut.progress=Math.min(1,cut.elapsed/cut.duration)
      if(cut.elapsed>=cut.duration&&(!voice||voice.ended||voice.paused||cut.elapsed>cut.duration+1.5))nextLine()
    }
    if(cut){
      const a=api.still()?0:cut.t
      $('#frameName').style.opacity=String(Math.min(1,Math.max(0,3.5-cut.t)))
      api.film(a,paused?0:dt,cut)
    }
    return true
  }
  hold.onclick=()=>pause(!paused)
  const interrupt=()=>{if(cut)pause(true)}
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
    const index=(level+sector)%3
    const [es,en,kind]=objectives[id][index]
    const target=id==='vu'?Math.min(2+Math.floor(level/10),5):id==='pu'?1+Math.floor(level/6):kind==='clean'?1:Math.min(api.targets(),2+Math.floor(level/4))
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
    if(progress.pending){show(scenes.at(-1),true,api.home);return}
    if(level===0&&!sector&&progress.finished)renew()
    const after=()=>newGoal(level,sector)
    if(!progress.seen[scene.no])show(scene,false,after)
    else after()
  }
  function end(done){
    if(!progress.finished)show(scenes.at(-1),true,done)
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
      '<button data-job="listen">▷　'+tr('Probar voz','Test voice')+'</button>'+
      (id==='vu'?' <button data-job="album">'+tr('Cuaderno de campo','Field journal')+'</button>':'')+'</section><section><h3>'+tr('Juego y seguimiento','Game & tracking')+'</h3>'+
      label('depth','Paralaje','Parallax',0,1.4)+label('stability','Estabilidad','Stability')+
      toggle('palms','Pausa con dos palmas','Two-palm pause')+toggle('goals','Desafíos extra','Bonus challenges')+
      (id==='pu'?'':'<label>'+tr('Mano de control','Tracking hand')+'<select data-opt="dominant">'+[tr('Automática','Auto'),tr('Izquierda','Left'),tr('Derecha','Right')].map((s,i)=>'<option value="'+i+'" '+(options.dominant===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label>')+
      (id==='pu'?toggle('southpaw','Guardia zurda · números con derecha adelantada','Southpaw · numbers lead with the right')+
        '<label>'+tr('Perspectiva','View')+'<select data-opt="pov" aria-describedby="povHelp">'+[tr('Tribuna','Ringside'),tr('POV con cámara','Webcam POV'),tr('Primera persona','First person')].map((s,i)=>'<option value="'+i+'" '+(options.pov===i?'selected':'')+'>'+s+'</option>').join('')+'</select></label><small id="povHelp">'+tr('POV con cámara muestra el combate sobre el hombro si no hay webcam. Para ver tus guantes sin webcam, elegí Primera persona.','Webcam POV shows fights over the shoulder without a webcam. Choose First person to see your gloves without a webcam.')+'</small>':toggle('gloves','Guantes articulados','Articulated gloves'))+
      '</section></div><div class="actions"><button data-job="defaults">'+tr('Restaurar estos ajustes','Restore these settings')+'</button><button class="danger" data-job="zero">'+resetLabel()+'</button></div>'
    if(!panel.open)panel.showModal()
  }
  panel.oninput=e=>{
    const i=e.target,k=i.dataset.opt
    if(!Object.hasOwn(defaults,k))return
    options[k]=i.type==='checkbox'?i.checked:Number(i.value)
    if(i.type==='range')i.nextElementSibling.value=Math.round(options[k]*100)+'%'
    if(preview)preview.volume=api.volume()*options.voice
    pref()
  }
  panel.onclose=()=>{preview?.pause();previous?.focus();api.resetTime()}
  panel.onclick=e=>{
    const job=e.target.closest('[data-job]')?.dataset.job
    if(!job)return
    preview?.pause()
    if(job==='close')panel.close()
    if(job==='album')viewAlbum(panel,tr,api.place)
    if(job==='listen'){
      preview=new Audio(scenes[0].lines[0].audio)
      preview.volume=api.volume()*options.voice
      preview.play().catch(()=>{})
    }
    if(job==='defaults'||job==='zero'){
      const zero=job==='zero'
      panel.innerHTML='<h2>'+tr('¿Confirmás el cambio?','Confirm this change?')+'</h2><p>'+(zero?tr('Se borrarán la historia, los récords y los desbloqueos de este juego.'+(id==='vu'?' También se borran las fotos del cuaderno.':'')+' Se conservan los ajustes y la calibración.','Clears this game’s story, scores and unlocks.'+(id==='vu'?' Field journal photos will be erased too.':'')+' Settings and calibration are kept.'):tr('Se restauran solo los ajustes de esta pantalla. Tu progreso se conserva.','Only settings on this screen are restored. Progress is kept.'))+'</p><div class="actions"><button data-job="cancel">'+tr('Cancelar','Cancel')+'</button><button class="danger" data-job="'+(zero?'erase':'restore')+'">'+(zero?tr('Borrar todo el progreso','Erase all progress'):tr('Restaurar','Restore'))+'</button></div>'
      panel.querySelector('button').focus()
    }
    if(job==='restore'){Object.assign(options,defaults);pref();settings()}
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
      show(scene,scene===scenes.at(-1),done,true)
    },
    album:()=>{previous=document.activeElement;viewAlbum(panel,tr,api.place)},
    recordRound:n=>{progress.round=Math.min(39,n);save()},
    render:(w,gameplay)=>{stage.flash=api.flash?.()??true;stage.draw(w,gameplay,cut,api.still(),api.quality())},
    title:(resume=false)=>progress.pending?tr('Epílogo','Epilogue'):resume?tr('Continuar historia','Continue story'):tname(),
    get active(){return !!cut},get cut(){return cut}}
}
