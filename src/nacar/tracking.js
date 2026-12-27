import {medida} from '../vision/manos.mjs'
// A session owns its worker and stream even if permission arrives after cancellation.
export function track(video,onPoint,onError,onHand=()=>{}){
  let stream,worker,request,closed=false,busy=false,previous=-1
  let manual,ready=false,scanning=false,lastScan=-1
  function stopHands(){
    manual?.terminate();manual=null;ready=scanning=false
    if(!closed)onHand([],Infinity,true)
  }
  function stop(){
    if(closed)return
    closed=true
    cancelAnimationFrame(request)
    worker?.terminate();stopHands()
    stream?.getTracks().forEach(track=>track.stop())
    video.srcObject=null
  }
  function fail(reason){
    if(closed)return
    stop()
    onError(reason)
  }
  async function tick(time){
    if(closed)return
    request=requestAnimationFrame(tick)
    if(video.readyState<2||video.currentTime===previous)return
    previous=video.currentTime
    if(ready&&!scanning&&time-lastScan>=39){
      scanning=true;lastScan=time
      createImageBitmap(video).then(image=>{
        if(closed||!manual){image.close();return}
        manual.postMessage({image,time},[image])
      }).catch(stopHands)
    }
    if(busy)return
    busy=true
    try{
      const image=await createImageBitmap(video)
      if(closed){image.close();return}
      worker.postMessage({image,time},[image])
    }catch{fail('No se pudo leer la imagen de la cámara.')}
  }
  async function open(){
    try{
      if(!navigator.mediaDevices?.getUserMedia)return fail('Abrí el archivo local en Chrome o Edge, o usá una conexión HTTPS.')
      const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        width:{ideal:640},height:{ideal:480},frameRate:{ideal:30},facingMode:'user'}})
      if(closed){input.getTracks().forEach(t=>t.stop());return}
      stream=input
      stream.getVideoTracks()[0].onended=()=>fail('Se desconectó la cámara.')
      video.srcObject=stream
      await video.play()
      if(closed)return
      const url=URL.createObjectURL(new Blob([document.querySelector('#tracker').textContent],{type:'text/javascript'}))
      const [loader,wasm,face,hand]=JSON.parse(document.querySelector('#assets').textContent)
      worker=new Worker(url)
      try{
        manual=new Worker(url)
        manual.onerror=stopHands
        manual.onmessage=({data})=>{
          if(closed||!manual)return
          if(data.error)return stopHands()
          if(data.ready){ready=true;return}
          scanning=false
          onHand(data.slots.map(s=>medida(s.points,data.aspect,s.category)),performance.now()-data.time,false)
        }
        manual.postMessage({assets:[loader,wasm,hand],hands:true})
      }catch{stopHands()}
      URL.revokeObjectURL(url)
      worker.onmessage=({data})=>{
        if(closed)return
        if(data.error)return fail('No se pudo iniciar el seguimiento facial.')
        if(data.ready){request=requestAnimationFrame(tick);return}
        busy=false
        onPoint(data.point,performance.now()-data.time)
      }
      worker.onerror=()=>fail('No se pudo abrir el detector de rostro.')
      worker.postMessage({assets:[loader,wasm,face]})
    }catch(e){
      fail(e.name==='NotAllowedError'?'No hay permiso para usar la webcam. Habilitalo en el navegador y volvé a intentar.':
        'No se pudo abrir la webcam. Comprobá que esté conectada y libre.')
    }
  }
  open()
  return stop
}

export function steering(point,center){
  // Dead zone at rest. Express the movement in face widths to work at different distances.
  const scale=Math.max(.11,center.size)
  function axis(v){
    return Math.sign(v)*Math.min(1,Math.max(0,Math.abs(v)-.075)/.925)
  }
  return {x:axis((point.x-center.x)/(.48*scale)),y:axis((point.y-center.y)/(.35*scale)),
    fast:point.size>1.17*scale}
}

// Filter the camera signal before the dead zone. Movement shortens the time
// constant, and two consistent samples are needed to enter a boost.
export function faceControl(center){
  const pose={...center}
  let last,fast=false,large=0
  return (point,now,sensitivity=100)=>{
    if(!point||!Number.isFinite(point.x+point.y+point.size)||point.size<.065||
      point.size>1.95*center.size||point.x<.025||point.x>.975||point.y<.03||point.y>.97)return null
    const dt=last==null?.033:Math.max(.003,(now-last)*.001)
    last=now
    if(dt>.25){fast=false;large=0}
    const length=Math.hypot(point.x-pose.x,point.y-pose.y)/center.size
    const tau=.066/(1+15*length)
    const blend=1-Math.exp(-dt/tau)
    for(const key of ['x','y'])pose[key]+=(point[key]-pose[key])*blend
    pose.size+=(point.size-pose.size)*(1-Math.exp(-dt/.052))
    if(pose.size>center.size*1.17)large++
    else large=0
    if(!fast&&large>=2)fast=true
    if(pose.size<center.size*1.11)fast=false
    const gain=sensitivity/100
    const axis=steering({x:center.x+gain*(pose.x-center.x),y:center.y+gain*(pose.y-center.y),size:pose.size},center)
    axis.fast=fast
    return axis
  }
}
