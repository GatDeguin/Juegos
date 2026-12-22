import {Boxing} from './boxing.mjs'
import {Tracking} from './tracking.ts'

// One inference in flight per worker. The extra view worker never delays a gesture.
function spawn(role) {
  const inline=document.getElementById('offline-worker')
  if (!inline) {
    const worker=new Worker(role==='strike'||role==='corner'?'./tracker.js?ring=2':'./tracker.js')
    worker.postMessage({role})
    return worker
  }
  const url=URL.createObjectURL(new Blob([inline.textContent],{type:'text/javascript'}))
  const worker=new Worker(url)
  URL.revokeObjectURL(url)
  worker.postMessage({role,pack:document.getElementById('offline-models').textContent})
  return worker
}

export class Camera {
  constructor(game,options) {
    this.game=game
    if(game==='pu')this.box=new Boxing()
    this.options=options
    this.neutral={x:0,y:0,z:0,gx:0,gy:0,lean:0}
    this.disconnect()
  }
  disconnect(){
    if(this.videoEvent!=null)this.owner?.video.cancelVideoFrameCallback?.(this.videoEvent)
    this.videoEvent=null;this.deferred=null;this.poseDevice=null
    this.box?.reset()
    this.worker?.terminate()
    this.second?.terminate()
    this.worker=this.second=this.tracker=this.owner=null
    this.started=this.busy=this.viewBusy=this.centered=this.ready=this.locked=false
    this.gesture=this.lastCenter=this.time=this.lastView=0
    this.frame=this.viewFrame=-1
    this.preferred=1
  }
  resetCenter(){this.box?.reset();this.centered=false;this.lastCenter=0}
  get view(){return this.tracker?.view||this.neutral}
  connect(owner){
    this.disconnect()
    const tracking=this.tracker=new Tracking(owner.video)
    this.owner=owner
    const dual=navigator.hardwareConcurrency>=4
    const worker=this.worker=spawn(dual?(this.box?'corner':'hands'):this.box?'boxing':'all')
    const port={
      terminate:()=>{if(this.tracker===tracking)this.disconnect()},
      postMessage:({bitmap,frame,t,stamp})=>{
        const source=bitmap||frame
        if(!source)return
        worker.postMessage({image:source,time:t??stamp},[source])
      }
    }
    const error=()=>{
      if(this.tracker!==tracking)return
      port.onerror?.()
      if(this.tracker===tracking)this.disconnect()
    }
    worker.onerror=error
    worker.onmessage=({data})=>{
      if(this.tracker!==tracking)return
      if(data.error){console.warn(data.error);error();return}
      if(data.ready){this.ready=true;if(this.box&&!dual)this.poseDevice=data.delegate;port.onmessage?.({data});return}
      this.busy=false
      const now=performance.now()
      tracking.ingest(data,now)
      if(data.pose)this.box?.ingest(data,tracking.ratio,owner.sensitivity,tracking)
      const before=this.preferred
      if(this.options.dominant)this.preferred=this.options.dominant-1
      else if(now-tracking.seen[before]>Math.min(390,tracking.timeout)&&tracking.seen[1-before]===now)this.preferred=1-before
      if(this.preferred!==before){
        owner.palm?.lose()
        owner.motion?.reset()
      }
      const pts=now===tracking.seen[this.preferred]?tracking.filtered[this.preferred]:[]
      // Both original reticle controllers mirror raw image coordinates themselves.
      const points=pts.map(p=>({...p,x:1-p.x}))
      port.onmessage?.({data:{points,list:points,aspect:tracking.ratio,stamp:data.time,t:data.time,elapsed:now-data.time}})
    }
    if(dual){
      const view=this.second=spawn(this.box?'strike':'view')
      const stopView=()=>{view.terminate();if(this.second===view){this.second=null;this.box?.reset();if(this.box)this.failed=true}}
      view.onerror=stopView
      view.onmessage=({data})=>{
        if(data.error)return stopView()
        if(this.tracker!==tracking)return
        if(data.delegate)this.poseDevice=data.delegate
        if(data.ready)this.started=true
        else {
          tracking.spatial(data,performance.now())
          if(data.pose)this.box?.ingest(data,tracking.ratio,owner.sensitivity,tracking)
        }
        this.viewBusy=false
        const pending=this.deferred
        this.deferred=null
        if(pending&&performance.now()-pending.time<45&&!document.hidden)
          this.pump(pending.frame,pending.time)
      }
    }
    // The video clock advances independently of the game. Submit once per
    // decoded image, even in a menu with reduced animation frequency.
    const video=owner.video
    if(this.box&&video.requestVideoFrameCallback){
      const ingest=(now,meta)=>{
        if(this.tracker!==tracking)return
        this.videoEvent=video.requestVideoFrameCallback(ingest)
        if(!this.ready||document.hidden||video.readyState<2)return
        this.pump(meta.mediaTime,performance.now())
      }
      this.videoEvent=video.requestVideoFrameCallback(ingest)
    }
    return port
  }
  pump(frame,now){
    if(this.second&&this.started&&this.viewBusy&&this.viewFrame!==frame)
      this.deferred={frame,time:now}
    if(this.second&&this.started&&!this.viewBusy&&this.viewFrame!==frame){
      this.viewFrame=frame
      this.capture(this.second,'viewBusy',now)
    }
    if(!this.busy&&this.frame!==frame&&(!this.second||now-this.lastView>=54)){
      this.frame=frame
      this.lastView=now
      this.capture(this.worker,'busy',now)
    }
  }
  capture(target,key,now){
    const track=this.tracker
    this[key]=true
    const width=this.box&&target===this.worker&&this.second?416:640
    const options=track.video.videoWidth===width?{}:{resizeWidth:width,resizeHeight:Math.round(width/track.ratio),resizeQuality:'low'}
    createImageBitmap(track.video,options).then(image=>{
      if(this.tracker===track&&(this.worker===target||this.second===target))target.postMessage({time:now,image},[image])
      else image.close()
    }).catch(()=>{if(this.tracker===track)this[key]=false})
  }
  tick(cam,playing,pause){
    if(!cam.stream){
      if(this.owner)this.disconnect()
      this.failed=false
      return
    }
    if(this.game==='pu'&&this.owner!==cam&&!this.failed){
      try{
        const bridge=this.connect(cam)
        bridge.onerror=()=>{this.failed=true}
      }catch{this.failed=true;this.disconnect()}
    }
    const t=this.tracker
    if(!t||!this.ready)return
    const now=performance.now(),dt=Math.min(.10,(now-this.time)/1000)
    this.time=now
    if(!document.hidden&&cam.video.readyState>=2){
      const frame=cam.video.currentTime
      if(this.box&&this.videoEvent==null)this.pump(frame,now)
      if(!this.box&&this.second&&this.started&&!this.viewBusy&&this.viewFrame!==frame&&now-this.lastView>84){
        this.lastView=now
        this.viewFrame=frame
        this.capture(this.second,'viewBusy',now)
      }
    }
    t.response=1.65-this.options.stability
    t.update(now,dt)
    if(!this.centered&&(t.eyes()||t.shoulders())){
      if(!this.lastCenter)this.lastCenter=now
      if(now-this.lastCenter>550){t.calibrate();this.centered=true}
    }
    const high=t.hands.every((h,i)=>h.active&&h.open&&h.y>.42&&now-t.seen[i]<Math.min(240,t.interval*2))
    if(high&&this.options.palms){
      if(playing&&!this.locked&&(this.gesture+=dt)>1.45){this.locked=true;pause()}
    }else{this.gesture=0;this.locked=false}
  }
  // Mantener los círculos en los menús y en el modo clásico.
  zones(sensor){
    const t=this.tracker
    if(!t||!this.ready||t.detected<0||performance.now()-t.detected>800)return false
    const zoom=this.owner.zoom||1
    for(const z of sensor.zones){
      let power=0
      for(let i=0;i<2;i++){
        if(!t.hands[i].active||performance.now()-t.seen[i]>Math.min(205,t.timeout*.78))continue
        const p=t.filtered[i],x=(p[0].x+p[9].x*2)/3,y=(p[0].y+p[9].y*2)/3
        const distance=Math.hypot(80+(x-.5)*160*zoom-z.cx,45+(y-.5)*90*zoom-z.cy)
        power=Math.max(power,3.1-distance/(5.8*this.owner.sensitivity))
      }
      z.hot=power>(z.hot?.53:1)
      z.power=power
    }
    sensor.unstableUntil=0
    return true
  }
}
