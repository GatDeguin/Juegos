import {load} from './load.js'
import {clamp,mix} from './game.js'
const dist=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
export function gesture(p,aspect,closed){
 const size=Math.max(.026,dist(p[0],p[9],aspect),dist(p[5],p[17],aspect))
 const pinch=dist(p[4],p[8],aspect)/size
 // Knuckles move very little when the fingers come together.
 const roll=Math.atan2((p[9].x-p[0].x)*aspect,p[0].y-p[9].y)
 return {x:.5-p[5].x,y:.5-p[5].y,roll:clamp(roll,-.8,.8),closed:pinch<(closed?.54:.34)}
}

// A small dead zone at rest, shorter time constant during a deliberate reach.
export function follow(current,next,dt){
 const diff=next-current
 if(Math.abs(diff)<.004)return current
 const gain=1-Math.exp(-clamp(dt,.012,.09)*(12+Math.min(52,145*Math.abs(diff))))
 return mix(current,next,gain)
}

export class Webcam{
 constructor(video,onError){
  this.video=video
  this.error=onError
  this.seq=0
  this.reset()
 }
 reset(){this.seen=0;this.roll=this.x=this.y=this.cx=this.cy=0;this.closed=this.block=false;this.ready=false;this.detected=false;this.opened=false;this.pinchAt=0}
 get visible(){return !!this.seen&&performance.now()-this.seen<clamp(2.7*(this.interval||60),175,310)}
 stop(){
  this.seq++
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=null
  this.worker?.terminate();this.worker=null
  this.video.srcObject=null
  cancelAnimationFrame(this.loop)
  this.reset()
 }
 async start(onStatus,onCalibrated){
  this.stop()
  const id=this.seq,alive=()=>this.seq===id
  const fail=e=>{if(!alive())return;this.stop();this.error(e)}
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('unsupported')
   const video=this.video
   const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user',frameRate:{ideal:30}},audio:false})
   if(!alive()){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream
   stream.getVideoTracks()[0].onended=()=>fail(new Error('ended'))
   video.srcObject=stream;await video.play()
   if(!alive())return
   onStatus('Cargando el seguimiento local…')
   const {vision}=await load('manos')
   if(!alive())return
   const {worker,...pack}=vision
   const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}))
   const detector=this.worker=new Worker(url)
   URL.revokeObjectURL(url)
   let busy=false,last=-1,lastFrame=-1
   detector.onerror=fail
   detector.onmessage=({data})=>{
    if(!alive())return
    busy=false
    if(data.error){fail(new Error(data.error));return}
    if(data.ready){this.ready=true;onStatus('Mostrá la palma abierta en el centro.');return}
    const now=performance.now()
    this.latency=now-data.capture
    if(this.latency>320)return
    // Suspend input immediately on a stale frame. Require a fresh open palm
    // after true occlusion or a long gap, not one slow render on arrival.
    if(!data.points)this.absent=(this.absent||0)+1
    if(this.seen&&(now-this.seen>1300||this.absent>=3&&now-this.seen>440)){
     this.closed=false;this.block=true;this.pinchAt=0
     if(!this.detected)this.opened=false
    }
    if(!data.points){
     if(!this.visible){this.pinchAt=0;if(!this.detected)onStatus('Mostrá la mano en el centro de la cámara.')}
     return
    }
    const g=gesture(data.points,video.videoWidth/video.videoHeight,this.closed)
    const dt=(now-this.seen)*.001
    if(this.seen&&dt<.42&&!this.absent)this.interval=mix(this.interval||60,dt*1000,.18)
    this.absent=0
    this.seen=now;this.closed=g.closed
    if(!this.detected){
     if(!g.closed){this.opened=true;this.pinchAt=0}
     if(!this.opened)return
     onStatus(g.closed?'Mantené la pinza…':'Juntá índice y pulgar en el centro para calibrar.')
     if(g.closed){
      if(!this.pinchAt){this.pinchAt=now;this.cx=g.x;this.cy=g.y;this.neutral=g.roll}
      this.cx=mix(this.cx,g.x,.24);this.cy=mix(this.cy,g.y,.24);this.neutral=mix(this.neutral,g.roll,.24)
      if(now-this.pinchAt>480){
       this.detected=true;this.block=true
       // Don't queue a camera frame behind shader compilation. Require
       // a new open hand when control passes to the first playable view.
       busy=true;this.seen=0
       Promise.resolve(onCalibrated()).then(()=>{if(alive())busy=false},fail)
      }
     }
     return
    }
    if(!g.closed)this.block=false
    const x=clamp((g.x-this.cx)*4.45,-1,1),y=clamp((g.y-this.cy)*3.86,-1,1)
    this.roll=follow(this.roll,clamp(g.roll-this.neutral,-.6,.6),dt)
    this.x=follow(this.x,x,dt);this.y=follow(this.y,y,dt)
   }
   detector.postMessage({pack})
   const next=async now=>{
    if(!alive())return
    this.loop=requestAnimationFrame(next)
    if(document.hidden||this.suspended||busy||!this.ready||video.readyState<2||now-last<32||lastFrame===video.currentTime)return
    lastFrame=video.currentTime;last=now;busy=true
    try{
     const frame=await createImageBitmap(video)
     if(!alive()){frame.close();return}
     detector.postMessage({frame,time:Math.round(performance.now())},[frame])
    }catch(e){fail(e)}
   }
   this.loop=requestAnimationFrame(next)
  }catch(e){fail(e)}
 }
}
