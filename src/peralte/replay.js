import {impacts} from './fall.js'
// Se guardan solo transformaciones de la partida. Ningún cuadro de la webcam.
const keys=['t','s','x','v','vx','load','steer','tuck','brake','pressure','launch','slide','turn','roll','travel','shake','strikes','cone','gate','hits','edge']
const capacity=12*60
function download(blob,name){
  if(!blob)return
  const a=document.createElement('a'),url=URL.createObjectURL(blob)
  a.href=url;a.download='Peralte-'+name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
export function snapshot(canvas,view,r){
  view.draw(r)
  canvas.toBlob(data=>download(data,'Punta-Dorada.png'))
}
export function replay(canvas,ui,done,audio){
  const frames=Array.from({length:capacity},()=>({}))
  let current=0,last=-Infinity,clip=[],state,view,h=0,start=0,previous=0,speed=.5
  let recorder,stream,mix,head=0
  let accident=[],watchingFall=false
  const rate=ui('rate'),save=ui('save')
  const canSave=!!(canvas.captureStream&&window.MediaRecorder&&MediaRecorder.isTypeSupported('video/webm'))
  save.hidden=!canSave
  function endRecording(){
    if(recorder?.state==='recording')recorder.stop()
    stream?.getTracks().forEach(track=>track.stop())
    mix?.release();mix=null
    stream=null;recorder=null
    rate.disabled=angle.disabled=false;save.textContent='Guardar video'
  }
  function close(){
    cancelAnimationFrame(h);endRecording()
    audio.update(null)
    ui('cinema').hidden=true
    done()
  }
  function update(now){
    const delta=Math.max(0,Math.min(.12,(now-previous)/1000))*speed
    const before=start
    previous=now;start+=delta
    if(start>=clip.at(-1).t){close();return}
    while(head<clip.length-2&&clip[head+1].t<start)head++
    const a=clip[head],b=clip[head+1],u=(start-a.t)/(b.t-a.t)
    const hits=state.hits,edge=state.edge
    state.fall=b.fall&&b.fall.t<=start?b.fall:a.fall
    if(state.fall){
      impacts(state.fall,before-state.fall.t,start-state.fall.t,(name,hit)=>audio.touch(name,hit))
    }
    for(const key of keys){
      state[key]=['cone','hits','strikes','gate','edge'].includes(key)?a[key]:a[key]+(b[key]-a[key])*u
    }
    // Al remontar se reinicia el reloj de la patada. Interpolar ese salto
    // reproduciría una patada al revés justo antes de volver a pisar la tabla.
    if(b.launch<a.launch)state.launch=start<b.t-b.launch?a.launch:start-(b.t-b.launch)
    if(state.hits>hits)audio.cue('pass')
    if(!edge&&state.edge)audio.cue('edge',.45,Math.sign(state.x))
    for(const [i,hit] of state.history)if(start>=hit.t&&!state.impacts.has(i)){
      state.impacts.set(i,hit)
      audio.cue('crash',hit.power,hit.side)
    }
    audio.update(state,speed)
    view.draw(state)
    h=requestAnimationFrame(update)
  }
  function rewind(){
    Object.assign(state,clip[0])
    audio.update(null)
    state.impacts=new Map()
    start=clip[0].t;head=0;previous=performance.now()
    for(const [i,hit] of state.history)if(hit.t<=start)state.impacts.set(i,hit)
  }
  const angle=ui('angle')
  function setCamera(exterior){
    state.exterior=exterior
    angle.textContent=exterior?'Ver POV':'Ver exterior'
  }
  angle.onclick=()=>{setCamera(!state.exterior);rewind()}
  rate.onclick=()=>{speed=speed===1?.5:1;rate.textContent=speed===1?'1×':'½×'}
  ui('endWatch').onclick=close
  save.onclick=()=>{
    if(recorder){endRecording();return}
    const name=watchingFall?'caida.webm':'llegada.webm'
    try{
      stream=canvas.captureStream(30)
      mix=audio.capture()
      if(mix)stream.addTrack(mix.track)
      recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:6500000})
      const packets=[]
      recorder.ondataavailable=e=>{if(e.data.size)packets.push(e.data)}
      recorder.onstop=()=>{if(packets.length)download(new Blob(packets,{type:'video/webm'}),name)}
      recorder.start();rewind()
      rate.disabled=angle.disabled=true;save.textContent='Terminar video'
    }catch{endRecording();save.textContent='Video no disponible'}
  }
  return {
    reset(){last=-Infinity;current=0;clip=[];accident=[]},
    remember(r){
      const prior=frames[(current-1+capacity)%capacity]?.fall
      if(r.t-last<1/60-.00001&&!r.finish&&prior===r.fall)return
      const frame=frames[current%capacity]
      frame.fall=r.fall
      for(const k of keys)frame[k]=r[k]
      last=r.t;current++
      if(prior&&!r.fall&&current>1){
        accident=frames.filter((f,i)=>i<current&&f.t>=prior.t-1.3)
          .map(f=>({...f})).sort((a,b)=>a.t-b.t)
      }
    },
    hasFall(){return accident.length>1},
    ready(){return current>2},
    play(world,r,fall=false){
      audio.start()
      watchingFall=fall
      view=world
      state={...r,history:r.impacts}
      angle.hidden=!fall
      setCamera(fall)
      clip=fall?accident:frames.filter((f,i)=>i<current&&f.t>=last-7).sort((a,b)=>a.t-b.t)
      ui('cinema').hidden=false
      rewind();h=requestAnimationFrame(update)
    },
    close
  }
}
