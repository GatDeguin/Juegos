import {Framing,Wings} from './pose.mjs'
// Only samples acquired since calibration are used. Keep the estimate
// constant for a flight so a slow packet cannot make a cue flicker.
function cueDelay(lag){
 const times=lag.slice(-21).map(v=>v.processed-v.camera).filter(t=>t>=0&&t<=190).sort((a,b)=>a-b)
 return times.length<5?0:Math.min(160,(times[times.length>>1]+times[(times.length-1)>>1])/2)
}
const video=document.querySelector('video'),canvas=document.querySelector('#bones')
const ctx=canvas.getContext('2d'),tip=document.querySelector('#angle')
export function tracker(onError){
 let session=0,stream,worker,url,busy=false,model=false,last=0,assist=false
 let guard=new Framing(),lag=[],control=new Wings(),callback=null,fresh=false,changed=0
 let direct=typeof VideoFrame!=='undefined',queuedAt=0
 function frameAvailable(now){
  fresh=true;queuedAt=now||0
  if(now!=null)pump(now)
  callback=video.requestVideoFrameCallback(frameAvailable)
 }
 function stop(){
  session++;model=false
  if(callback!=null)video.cancelVideoFrameCallback(callback)
  callback=null;fresh=false;queuedAt=0;last=0
  worker?.terminate();worker=null
  if(url)URL.revokeObjectURL(url)
  url=null;busy=false
  stream?.getTracks().forEach(t=>t.stop());stream=null
  video.srcObject=null;ctx.clearRect(0,0,640,360)
 }
 async function open(shoulders,previous){
  stop()
  const id=session
  assist=shoulders;control=new Wings();guard=new Framing();lag=[];changed=0
  if(previous)Object.assign(control,{zero:previous.zero,L:previous.L,R:previous.R,range:[...previous.range],stage:3})
  try{
   const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},facingMode:'user'},audio:false})
   if(session!==id){media.getTracks().forEach(t=>t.stop());return}
   stream=media
   stream.getVideoTracks()[0].onended=()=>{if(id===session)onError('Se desconectó la cámara.')}
   video.srcObject=media;await video.play()
   if(session!==id)return
   if(video.requestVideoFrameCallback)frameAvailable()
   url=URL.createObjectURL(new Blob([document.querySelector('#tracker').textContent],{type:'text/javascript'}))
   worker=new Worker(url)
   worker.onerror=()=>onError('No se pudo iniciar la lectura de postura.')
   worker.onmessage=({data})=>{
    if(session!==id)return
    if(data.retryBitmap){direct=false;busy=false;return}
    if(data.error){onError('No se pudo cargar el detector local. Probá la versión offline.');return}
    if(data.ready){model=true;return}
    busy=false
    // When inference outlasts the camera interval, submit only the newest
    // frame. Its timestamp stays tied to acquisition, even after a stall.
    if(fresh&&callback!=null)pump(performance.now())
    const points=data.points,aspect=video.videoWidth/video.videoHeight
    // Do not apply an old steering command after recalibration or a stalled inference.
    if(data.time<changed||performance.now()-data.time>190)return
    const sample=guard.check(points,data.count,aspect)
    control.feed(sample,data.time,assist)
    if(sample&&control.stage>=1&&!guard.lock)guard.accept()
    if(guard.hint)control.hint=guard.hint
    lag.push({camera:data.time,inference:data.inference,processed:performance.now(),valid:!!sample&&!guard.blocked})
    if(lag.length>240)lag.shift()
    draw(sample?points:null)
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
  if(control.stage<3){
   const a=control.zero+[0,-.115,.115][control.stage]
   const x=640*(1-(points[11].x+points[12].x)*.5),y=180*(points[11].y+points[12].y)
   ctx.save();ctx.translate(x,y);ctx.rotate(a)
   ctx.beginPath();ctx.moveTo(-196,0);ctx.lineTo(196,0)
   ctx.setLineDash([10,6]);ctx.lineWidth=3;ctx.strokeStyle=control.hold?'#65ffbf':'#ffce23';ctx.stroke()
   ctx.restore()
  }
  ctx.beginPath()
  for(let i=0;i<pts.length;i++){
   const p=pts[i];if(p.visibility<.43||assist&&i!==2&&i!==3)continue
   const x=(1-p.x)*640,y=p.y*360
   if(!i||assist&&i===2||pts[i-1].visibility<.43)ctx.moveTo(x,y);else ctx.lineTo(x,y)
  }
  ctx.lineWidth=6;ctx.strokeStyle='#0d152a99';ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()
  pts.forEach((p,i)=>{
   if(p.visibility<.43||assist&&i!==2&&i!==3)return
   ctx.beginPath();ctx.arc(640*(1-p.x),360*p.y,6,0,Math.PI*2)
   ctx.fillStyle=i===2||i===3?'#ffcc20':'white';ctx.fill()
   ctx.strokeStyle='#05121e';ctx.stroke()
  })
  const a=Math.round((control.angle||0)*180/Math.PI)
  const phase=document.body.dataset.state
  if(phase==='pull'){
   tip.textContent=assist?'ESPACIO O TOCÁ':control.contact===null?'MANO AL HOMBRO':'MANTENÉ'
   return
  }
  if(phase==='canopy'){
   tip.textContent=Math.abs(control.turn)<.08?'CENTRO':a>0?'DERECHA':'IZQUIERDA'
   return
  }
  tip.textContent=control.stage<3?control.hint.toUpperCase():control.dive>.32?'PICADA':
   !assist&&!control.open?'ABRÍ ALAS':Math.abs(control.turn)<.08?'CENTRO':Math.abs(a)+'° '+(a>0?'DER':'IZQ')
 }
 function pump(now){
  if(!model||busy||video.readyState<2||callback!=null&&!fresh)return
  // Rate-limit the capture clock, not the instant the worker became free.
  // Otherwise a late packet can suppress an entire subsequent frame.
  const id=session,time=queuedAt||now
  if(time-last<30)return
  fresh=false
  if(time<changed||now-time>190)return
  last=time;busy=true
  if(direct){
   let image
   try{
    image=new VideoFrame(video,{timestamp:Math.round(time*1000)})
    worker.postMessage({image,time,direct:true},[image])
    return
   }catch{
    image?.close()
    direct=false
   }
  }
  createImageBitmap(video).then(image=>{
   if(session!==id)return image.close()
   worker.postMessage({image,time},[image])
  }).catch(()=>{if(session===id)busy=false})
 }
 function recalibrate(){
  changed=performance.now()
  lag=[]
  const gain=control.gain
  control=new Wings();control.gain=gain;guard=new Framing()
 }
 function setAssist(value){
  assist=value
  if(control.stage<3)recalibrate()
 }
 return {open,stop,pump,recalibrate,setAssist,
  presented(now){const last=lag.at(-1);if(last&&!last.rendered)last.rendered=now},
  get latency(){return lag.slice()},
  get cueDelay(){return cueDelay(lag.filter(v=>v.valid))},
  get blocked(){return guard.blocked},
  get hint(){return guard.hint},
  get pose(){return control},get ready(){return model},get active(){return !!stream}}
}
