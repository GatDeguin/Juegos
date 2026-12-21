import {measure,Wings} from './pose.mjs'
const video=document.querySelector('video'),canvas=document.querySelector('#bones')
const ctx=canvas.getContext('2d'),tip=document.querySelector('#angle')
export function tracker(onError){
 let session=0,stream,worker,url,busy=false,model=false,last=0,assist=false
 let control=new Wings()
 function stop(){
  session++;model=false
  worker?.terminate();worker=null
  if(url)URL.revokeObjectURL(url)
  url=null;busy=false
  stream?.getTracks().forEach(t=>t.stop());stream=null
  video.srcObject=null;ctx.clearRect(0,0,640,360)
 }
 async function open(shoulders){
  stop()
  const id=session
  assist=shoulders;control=new Wings()
  try{
   const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},facingMode:'user'},audio:false})
   if(session!==id){media.getTracks().forEach(t=>t.stop());return}
   stream=media
   stream.getVideoTracks()[0].onended=()=>{if(id===session)onError('Se desconectó la cámara.')}
   video.srcObject=media;await video.play()
   if(session!==id)return
   url=URL.createObjectURL(new Blob([document.querySelector('#tracker').textContent],{type:'text/javascript'}))
   worker=new Worker(url)
   worker.onerror=()=>onError('No se pudo iniciar la lectura de postura.')
   worker.onmessage=({data})=>{
    if(session!==id)return
    if(data.error){onError('No se pudo cargar el detector local. Probá la versión offline.');return}
    if(data.ready){model=true;return}
    busy=false
    const points=data.points,aspect=video.videoWidth/video.videoHeight
    control.feed(measure(points,aspect),data.time,assist)
    draw(points)
   }
   worker.postMessage({base:document.baseURI,pack:JSON.parse(document.querySelector('#assets').textContent)})
  }catch(e){
   if(session===id)onError(e.name==='NotAllowedError'?'Permiso de cámara denegado.':'No se pudo abrir la webcam en este navegador.')
  }
 }
 function draw(points){
  ctx.clearRect(0,0,640,360)
  if(!points){tip.textContent='SIN SEÑAL';return}
  const pts=[16,14,12,11,13,15].map(i=>points[i])
  ctx.beginPath()
  for(let i=0;i<pts.length;i++){
   const p=pts[i];if(p.visibility<.43)continue
   const x=(1-p.x)*640,y=p.y*360
   if(!i||pts[i-1].visibility<.43)ctx.moveTo(x,y);else ctx.lineTo(x,y)
  }
  ctx.lineWidth=6;ctx.strokeStyle='#0d152a99';ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()
  pts.forEach((p,i)=>{
   if(p.visibility<.43)return
   ctx.beginPath();ctx.arc(640*(1-p.x),360*p.y,6,0,Math.PI*2)
   ctx.fillStyle=i===2||i===3?'#ffcc20':'white';ctx.fill()
   ctx.strokeStyle='#05121e';ctx.stroke()
  })
  const a=Math.round((control.angle||0)*180/Math.PI)
  tip.textContent=Math.abs(a)<4?'CENTRO':Math.abs(a)+'° '+(a>0?'DER':'IZQ')
 }
 function pump(now){
  if(!model||busy||video.readyState<2||now-last<33)return
  last=now;busy=true
  const id=session
  createImageBitmap(video).then(image=>{
   if(session!==id)return image.close()
   worker.postMessage({image,time:now},[image])
  }).catch(()=>{if(session===id)busy=false})
 }
 return {open,stop,pump,get pose(){return control},get ready(){return model},get active(){return !!stream},setAssist(v){assist=v}}
}
