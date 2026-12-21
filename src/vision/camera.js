import {Boxing} from './boxing.mjs'
import {Tracking} from './tracking.ts'

// One inference in flight per worker. The extra view worker never delays a gesture.
function spawn(role) {
  const inline=document.getElementById('offline-worker')
  if (!inline) {
    const worker=new Worker('./tracker.js')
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
    const worker=this.worker=spawn(dual?'hands':this.box?'boxing':'all')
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
      if(data.ready){this.ready=true;port.onmessage?.({data});return}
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
      const view=this.second=spawn(this.box?'ring':'view')
      const stopView=()=>{view.terminate();if(this.second===view){this.second=null;this.box?.reset();if(this.box)this.failed=true}}
      view.onerror=stopView
      view.onmessage=({data})=>{
        if(data.error)return stopView()
        if(this.tracker!==tracking)return
        if(data.ready)this.started=true
        else {
          tracking.spatial(data,performance.now())
          if(data.pose)this.box?.ingest(data,tracking.ratio,owner.sensitivity,tracking)
        }
        this.viewBusy=false
      }
    }
    return port
  }
  capture(target,key,now){
    const track=this.tracker
    this[key]=true
    createImageBitmap(track.video,{resizeWidth:640,resizeHeight:Math.round(640/track.ratio),resizeQuality:'low'}).then(image=>{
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
      if(this.game==='pu'&&!this.busy&&this.frame!==frame){
        this.frame=frame
        this.capture(this.worker,'busy',now)
      }
      if(this.second&&this.started&&!this.viewBusy&&this.viewFrame!==frame&&now-this.lastView>(this.box?20:84)){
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
