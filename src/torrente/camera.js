import {Rower,measure} from './pose.mjs'
export function camera(fail){
 const vid=document.querySelector('video'),marks=document.querySelector('#marks')
 const ctx=marks.getContext('2d')
 let stream,worker,url,generation=0,ready=false,busy=false,prev=-1,control=new Rower(),timer
 function stop(){
  generation++;clearTimeout(timer);worker?.terminate();worker=null
  if(url)URL.revokeObjectURL(url)
  url=null;ready=false;busy=false;prev=-1
  stream?.getTracks().forEach(t=>t.stop());stream=null;vid.srcObject=null
  ctx.clearRect(0,0,640,360)
 }
 async function start(){
  stop();control=new Rower()
  const id=generation
  try{
   const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},facingMode:'user'},audio:false})
   if(generation!==id){media.getTracks().forEach(t=>t.stop());return}
   stream=media
   stream.getVideoTracks()[0].onended=()=>{if(generation===id)fail('Se desconectó la webcam.')}
   vid.srcObject=media;await vid.play()
   if(id!==generation)return
   url=URL.createObjectURL(new Blob([document.querySelector('#worker').textContent],{type:'text/javascript'}))
   worker=new Worker(url)
   timer=setTimeout(()=>{if(generation===id&&!ready)fail('El detector tardó demasiado en iniciar.')},18000)
   worker.onerror=()=>{if(generation===id)fail('No se pudo iniciar el detector de postura.')}
   worker.onmessage=({data})=>{
    if(generation!==id)return
    if(data.error)return fail('No se pudo leer la postura. Probá con Chrome o Edge.')
    if(data.ready){ready=true;clearTimeout(timer);return}
    busy=false
    if(performance.now()-data.time>450)return
    const p=data.points,sample=measure(p,vid.videoWidth/vid.videoHeight)
    control.feed(sample,data.time)
    if(document.body.dataset.mode!=='calibrate')return
    ctx.clearRect(0,0,640,360)
    if(!sample)return
    ctx.lineWidth=5;ctx.strokeStyle=ctx.fillStyle='#dfff32'
    ctx.beginPath();ctx.moveTo(640*(1-p[11].x),360*p[11].y);ctx.lineTo(640*(1-p[12].x),360*p[12].y);ctx.stroke()
    for(const i of [11,12,15,16]){
     if(!p[i]||p[i].visibility<.53)continue
     ctx.beginPath();ctx.arc(640*(1-p[i].x),360*p[i].y,8,0,Math.PI*2);ctx.fill()
    }
   }
   worker.postMessage({base:document.baseURI,pack:JSON.parse(document.querySelector('#assets').textContent)})
  }catch(e){
   if(id===generation)fail(e.name==='NotAllowedError'?'El navegador bloqueó la cámara. Permití el acceso y volvé a intentar.':'No se pudo abrir la webcam. Verificá que esté disponible y probá con Chrome o Edge.')
  }
 }
 function pump(now){
  if(!ready||busy||vid.readyState<2||prev===vid.currentTime)return
  const id=generation
  prev=vid.currentTime;busy=true
  createImageBitmap(vid).then(image=>{
   if(id!==generation){image.close();return}
   worker.postMessage({image,time:now},[image])
  }).catch(()=>{if(id===generation)fail('No se pudo procesar el video de la cámara.')})
 }
 return {start,stop,pump,get rower(){return control},get active(){return !!stream},get ready(){return ready}}
}
