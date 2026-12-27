import {clamp} from './trayecto.js'
export const profiles=[.77,1,1.32]
const keys=['x','y','size','tilt']
export function controls(center){
  let p={...center,tilt:center.tilt||0},previous,fast=false,slow=false,down=false
  return (point,t,sensitivity=1)=>{
    const dt=previous===undefined?.05:clamp((t-previous)/1000,.001,.15)
    previous=t
    // Un filtro más rápido al hacer una corrección deliberada que al estar en reposo.
    for(const key of keys){
      const diff=(point[key]||0)-p[key]
      const rate=10+14*clamp(Math.abs(diff)/(.16*center.size))
      p[key]+=diff*(1-Math.exp(-rate*dt))
    }
    const z=(p.size/center.size-1)*sensitivity
    const lat=((p.x-center.x)/Math.max(center.size,p.size)+.46*(p.tilt-(center.tilt||0)))*sensitivity
    const height=(center.y-p.y)/center.size/(center.aspect||1)*sensitivity
    fast=z>(fast?.064:.116);slow=z<(slow?-.052:-.092)
    down=height>(down?.112:.19)
    return {x:Math.sign(lat)*clamp((Math.abs(lat)-.068)/.325),down,slow:slow&&!down,fast:fast&&!down}
  }
}

// Los cuadros perdidos de forma aislada no borran la calibración. Ningún hueco cuenta como tiempo quieto.
export function calibration(){
  let anchor,count=0,last=-Infinity,held=0,missed=false
  const reset=()=>{count=held=0;anchor=null}
  return (p,t)=>{
    const age=t-last
    if(age>260)reset()
    if(!p){missed=true;return {progress:clamp(held/1420)}}
    last=t
    let guide=''
    if(p.size<.118)guide='Acercate un poco. Tu cara se ve muy lejos.'
    else if(p.size>.39||p.size*p.aspect>.59)guide='Alejate un poco para poder moverte.'
    else if(Math.abs(p.x-.5)>.16||Math.abs(p.y-.5)>.195)guide='Centrá el rostro dentro del óvalo.'
    if(guide){reset();return {guide,progress:0}}
    const moved=anchor&&(Math.hypot(p.x-anchor.x,(p.y-anchor.y)/p.aspect)>.112*p.size||Math.abs(p.size-anchor.size)>.086*p.size)
    if(moved)reset()
    if(!anchor)anchor={...p}
    else if(!missed)held+=Math.min(age,115)
    missed=false
    count++
    for(const k of keys)anchor[k]+=(p[k]-anchor[k])/count
    const progress=Math.min(1,held/1420,count/12)
    return {progress,center:progress===1?{...anchor}:null,found:true}
  }
}
export function webcam(video,sample,fail,report){
  let stream,worker,id,closed=false,busy=false,last=-1,timeout,submitted=0,received=0,waiting=false
  let retries=0
  const canvas=document.createElement('canvas')
  const reader=canvas.getContext('2d',{willReadFrequently:true,alpha:false})
  function stop(){
    if(closed)return
    closed=true;clearTimeout(timeout);cancelAnimationFrame(id);worker?.terminate()
    stream?.getTracks().forEach(t=>t.stop());video.srcObject=null
  }
  function error(s){if(!closed){stop();fail(s)}}
  function frame(t){
    if(closed)return
    id=requestAnimationFrame(frame)
    const track=stream.getVideoTracks()[0]
    if(track.readyState!=='live')return error('Se desconectó la webcam. Reconectala para continuar.')
    const age=t-(busy?submitted:received)
    if(age>480||track.muted){
      if(!waiting){waiting=true;report(busy?'demora':'video')}
      if(busy&&age>1350&&retries<1){
        retries++;worker.terminate();cancelAnimationFrame(id);busy=false
        timeout=setTimeout(()=>error('No se pudo recuperar el análisis.'),5500)
        return loadTracker()
      }
      if(age>6100)return error(busy?'El seguimiento dejó de responder.':'No llegan imágenes de la webcam.')
    }
    if(busy||t-submitted<30||track.muted||video.paused||video.readyState<2||last===video.currentTime)return
    last=video.currentTime;busy=true;submitted=t
    try{
      // Copia acotada y transferible. Evita dejar una captura de GPU pendiente entre cuadros.
      const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight))
      const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      reader.drawImage(video,0,0,w,h)
      const pixels=reader.getImageData(0,0,w,h).data
      worker.postMessage({pixels,w,h,time:t},[pixels.buffer])
    }catch{error('Se interrumpió la señal de la webcam.')}
  }
  async function open(){
    try{
      if(closed)return
      if(!navigator.mediaDevices?.getUserMedia)return error('Abrí el HTML local en Chrome o Edge, o usá HTTPS.')
      const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})
      if(closed){input.getTracks().forEach(t=>t.stop());return}
      stream=input
      stream.getVideoTracks()[0].onended=()=>error('Se desconectó la webcam. Reconectala para continuar.')
      timeout=setTimeout(()=>error('La cámara tardó demasiado en responder.'),18000)
      video.srcObject=stream
      await video.play()
      if(closed)return
      loadTracker()
    }catch(e){
      error(({NotAllowedError:'Habilitá la webcam en los permisos del navegador y volvé a intentar.',
        NotFoundError:'No encontramos una cámara. Conectala y volvé a intentar.',
        NotReadableError:'La cámara no entrega video. Revisá si otra aplicación la está usando.'
      })[e.name]||'No se pudo abrir la webcam. Revisá la conexión y cerrá otras apps que la usen.')
    }
  }
  function loadTracker(){
    try{
      const url=URL.createObjectURL(new Blob([document.querySelector('#tracker').textContent],{type:'text/javascript'}))
      worker=new Worker(url);URL.revokeObjectURL(url)
      worker.onerror=()=>error('No se pudo iniciar el seguimiento facial.')
      const current=worker
      worker.onmessage=({data})=>{
        if(closed||worker!==current)return
        if(data.error)return error('No se pudo analizar la imagen. Probá de nuevo.')
        received=performance.now();waiting=false
        if(data.ready){clearTimeout(timeout);id=requestAnimationFrame(frame);return}
        busy=false;sample(data.point,received,data.time,data.light)
      }
      worker.postMessage({assets:JSON.parse(document.querySelector('#assets').textContent)})
    }catch{error('No se pudo iniciar el seguimiento facial.')}
  }
  queueMicrotask(open)
  return stop
}
