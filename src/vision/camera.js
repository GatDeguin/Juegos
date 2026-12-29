import {Boxing} from './boxing.mjs'
import {Tracking} from './tracking.ts'
import {anatomy} from './joints.ts'

// The second part of camera setup measures a steady guard. Time it on
// observed captures, never on repeated draws or a reconstructed wrist.
export class GuardHold {
  constructor(){this.reset()}
  reset(base=null){
    this.base=base
    this.last=this.missedAt=-Infinity
    this.held=0
    this.continuous=false
  }
  sample(box,start,now){
    const t=box.last
    if(this.base!==box.base||now-this.last>560)this.reset(box.base)
    if(!box.fresh(now)||t<start||t<=this.missedAt||t!==box.clearAt||!box.arms.every(Boolean)||
       !box.history.every(arm=>arm?.time===t)){
      this.continuous=false
    }else if(t>this.last){
      // A brief occlusion holds the bar. Reacquire before adding time.
      const gap=t-this.last
      if(this.continuous&&this.last>this.missedAt&&gap<=220)this.held+=Math.min(gap,120)
      this.last=t
      this.continuous=true
    }
    return Math.min(1,this.held/340)
  }
}

// Only a visible navigation button can receive a raise. One camera
// sample may be painted many times, so keep time on the capture clock.
const inView=(p,min=.4)=>p&&Number.isFinite(p.x+p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&
  (p.visibility??1)>min&&(p.presence??1)>.35
const outsideSide=(elbow,wrist)=>elbow?.x<0&&wrist?.x<0||elbow?.x>1&&wrist?.x>1
export class RaisedArms {
  constructor(){this.reset()}
  reset(){
    this.target=null
    this.last=this.missedAt=-Infinity
    this.blockPause=false
    this.clear()
  }
  clear(){
    this.armed=false
    this.rest=null
    this.high=null
    this.holdAt=-Infinity
    this.count=this.progress=0
    this.lower=false
  }
  sample(box,target,now){
    if(target!==this.target){
      this.target=target
      this.clear()
    }
    if(!target&&!this.blockPause)return false
    const p=box.points,span=box.base?.span,t=box.last
    // Reconstructed arms can briefly bridge a lost wrist in a fight.
    // A menu confirmation needs both observed wrists, elbows and shoulders.
    if(!box.fresh(now)||box.flipped||!p||!(span>.06)||
       !box.arms.every(Boolean)||![0,11,12,15,16].every(i=>inView(p[i]))){
      this.clear()
      return false
    }
    if(t===this.last||t<=this.missedAt)return false
    const gap=t-this.last
    const face=p[0].y,shoulders=(p[11].y+p[12].y)*.5
    const top=Math.min(face-.155*span,shoulders-.58*span)
    if(!inView(p[13])||!inView(p[14])){
      // A marginal elbow during an established hold can pause it briefly.
      // Both wrists must remain visible. The uncertain frame earns no time.
      if(this.high!=null&&gap>0&&gap<=90&&p[15].y<top&&p[16].y<top&&
         inView(p[13],.25)&&inView(p[14],.25))
        this.missedAt=t
      else this.clear()
      return false
    }
    if(gap<0||gap>225)this.clear()
    if(this.missedAt>this.last){
      // During a brief dropout the last good skeleton is still drawn.
      // No time from that interval belongs to a menu confirmation.
      this.rest=null
      if(gap>160)this.clear()
      else if(this.high!=null)this.high+=gap
    }
    this.last=t
    const down=p[15].y>=face-.025*span&&p[16].y>=face-.025*span
    // A few pixels of wrist jitter can cross the line during a hold.
    // Keep the hold inside that band, but require the full pose both
    // to start and to confirm. Missing landmarks still disarm above.
    const height=Math.min(top-p[15].y,top-p[16].y,
      p[13].y-p[15].y-.1*span,p[14].y-p[16].y-.1*span)
    const raised=height>0
    const holding=this.high!=null&&height>-.03*span&&t-this.holdAt<=140
    if(down){
      this.rest??=t
      if(t-this.rest>=65){
        this.armed=!!target
        this.blockPause=false
      }
    }else this.rest=null
    this.lower=!!target&&raised&&!this.armed
    if(target&&raised)this.blockPause=true
    if(!target||!this.armed||!raised&&!holding){
      this.high=null
      this.progress=this.count=0
      return false
    }
    if(!raised)return false
    this.holdAt=t
    this.high??=t
    this.progress=Math.min(1,++this.count/4,(t-this.high)/520)
    if(this.progress<1)return false
    this.clear()
    return true
  }
}

// Menú de Pulso. Las coordenadas del trabajador ya están espejadas. Usar
// las falanges medidas antes del suavizado del avatar para cortar el gesto
// al cerrar la mano, incluso si se sigue dibujando el índice extendido.
export class MenuPoint {
  constructor(){this.reset()}
  reset(){
    this.side=-1
    this.last=-Infinity
    this.lock=null
    this.release=null
    this.x=this.y=0
    this.clear()
  }
  clear(){
    this.target=null
    this.since=null
    this.progress=this.samples=0
  }
  read(box,tracker,now){
    const b=box.base
    if(!tracker||!box.fresh(now)||box.flipped||!(b?.span>.06))return this.lost()
    const body=box.points
    if(body?.[15]?.y<body?.[0]?.y&&body?.[16]?.y<body?.[0]?.y)return this.lost()
    let index=-1,hand=-1,observed=false
    for(let i=0;i<2;i++){
      const stamp=tracker.sampleAt[i],h=tracker.dest[i],p=tracker.filtered[i]
      if(!(stamp>0&&now-stamp<235&&now-tracker.seen[i]<210)||!inView(p?.[8])||
         !inView(p[5])||!inView(p[0]))continue
      if(!this.lock||i===this.lock.side)observed=true
      const c=h.curl
      if(!c||!(c[1]<=.38))continue
      let side=i
      if(c.slice(2,5).filter(n=>n>.48).length<2){
        // Un índice puede sustituir al otro en la misma posición. La
        // continuidad del avatar conserva entonces la mano anterior y
        // calcula flexión negativa. Exigir un índice claramente extendido
        // y al menos dos dedos cerrados también al invertir la normal.
        if(c[1]>.21||c.slice(2,5).filter(n=>n>=.24&&n<=.38).length<2)continue
        const other=anatomy(tracker.points?.[i],i?-1:1,tracker.ratio)?.curl
        if(!other||other[1]>.21||other.slice(2,5).filter(n=>n>.72).length<2)continue
        side=1-i
      }
      if(index!==-1)return this.lost()
      index=i;hand=side
    }
    if(index===-1){
      if(observed){
        this.release??=now
        if(now-this.release>=150)this.lock=null
      }else this.release=null
      return this.lost()
    }
    this.release=null
    const t=tracker.sampleAt[index],dt=t-this.last
    if(t===this.last&&index===this.side)return
    const p=tracker.filtered[index][8],ratio=tracker.ratio
    // Una zona de unos 65 x 50 cm a la altura de los hombros cubre
    // todo el panel con cualquiera de las dos manos.
    const x=.5+((p.x-b.sx)*ratio/b.span-(hand?1:-1)*.34)/1.68
    const y=.5+((p.y-b.sy)/b.span+.14)/1.28
    if(!Number.isFinite(x+y))return this.lost()
    const jump=index!==this.side||hand!==this.hand||dt<=0||dt>225
    const d=Math.hypot(x-this.x,y-this.y)
    if(jump||d>.16)this.clear()
    const k=jump||d>.16?1:1-Math.exp(-dt*(.009+Math.min(d,.10)*.19))
    this.x+=(x-this.x)*k
    this.y+=(y-this.y)*k
    this.side=index;this.hand=hand;this.last=t
    return {x:this.x,y:this.y,t}
  }
  lost(){
    this.clear()
    this.side=-1
    return null
  }
  hold(button){
    const t=this.last
    if(this.lock){
      const d=Math.hypot(this.x-this.lock.x,this.y-this.lock.y)
      // Las filas de opciones de sparring distan menos del 8 % del panel.
      // Salir por un borde vacío apenas unos píxeles no rearma el botón.
      if(t-this.lock.t>220&&d>(button?.033:.085)&&button?.dataset.act!==this.lock.name)this.lock=null
    }
    if(this.lock||!button){this.clear();return false}
    if(button!==this.target||Math.hypot(this.x-this.ax,this.y-this.ay)>.065){
      this.clear()
      this.target=button;this.since=t;this.ax=this.x;this.ay=this.y
    }
    const name=button.dataset.act
    const duration=/^(start|home|training|locker|wearSave|wearDefault|wearCancel)$/.test(name)?1080:740
    this.progress=Math.min(1,(t-this.since)/duration,++this.samples/5)
    if(this.progress<1)return false
    this.lock={name,x:this.x,y:this.y,t,side:this.side}
    this.clear()
    return true
  }
}

// One inference in flight per worker. The extra view worker never delays a gesture.
function spawn(role) {
  const inline=document.getElementById('offline-worker')
  if (!inline) {
    const worker=new Worker(role==='strike'||role==='corner'||role==='boxing'?'./tracker.js?ring=4':'./tracker.js')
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
    if(game==='pu'){
      this.box=new Boxing();this.raised=new RaisedArms();this.menuPoint=new MenuPoint()
      this.guardHold=new GuardHold()
    }
    this.options=options
    this.neutral={x:0,y:0,z:0,gx:0,gy:0,lean:0}
    this.disconnect()
  }
  disconnect(){
    if(this.videoEvent!=null)this.owner?.video.cancelVideoFrameCallback?.(this.videoEvent)
    this.videoEvent=null;this.deferred=null;this.poseDevice=null
    this.captureRatio=0;this.formatSince=-Infinity
    this.poseCosts=[];this.poseSent=0
    this.poseAt=-Infinity;this.poseIssue=''
    this.edgeAt=this.sideCropAt=-Infinity
    this.box?.reset()
    this.guardHold?.reset()
    this.raised?.reset()
    this.menuPoint?.reset()
    this.worker?.terminate()
    this.second?.terminate()
    this.worker=this.second=this.tracker=this.owner=null
    this.started=this.busy=this.viewBusy=this.centered=this.ready=this.locked=false
    this.gesture=this.lastCenter=this.time=this.lastView=0
    this.frame=this.viewFrame=-1
    this.preferred=1
  }
  resetCenter(){
    this.box?.reset();this.guardHold?.reset();this.raised?.reset();this.menuPoint?.reset()
    this.centered=false;this.lastCenter=0;this.poseCosts.length=0
    this.poseAt=-Infinity;this.poseIssue=''
    this.edgeAt=this.sideCropAt=-Infinity
  }
  posePrompt(en,count=false,now=performance.now()){
    // If there are no recent pose packets, we do not know the framing.
    const waiting=now-Math.max(this.poseAt,this.box.last)>440
    const hint=waiting?(en?'Waiting for camera':'Esperando señal de cámara'):
      this.poseIssue==='crop'?(en?'Step back a little':'Alejate un poco'):
      this.poseIssue==='shoulders'?(en?'Show both shoulders':'Mostrá ambos hombros'):
      this.poseIssue==='face'?(en?'Face the camera':'Mirá a la cámara'):
      count?(en?'Show face and hands':'Mostrá la cara y las manos'):
      en?'Show head and shoulders':'Mostrá la cabeza y los hombros'
    return count?(en?'Count paused · ':'Cuenta en pausa · ')+hint:hint
  }
  ingestPose(data,tracking,poseFrame=true){
    const box=this.box
    if(!box?.enabled||!poseFrame)return
    const last=box.last
    if(data.pose)box.ingest(data,tracking.ratio,this.owner.sensitivity,tracking)
    const t=data.time,p=data.pose
    if(Number.isFinite(t)&&t>this.poseAt){
      this.poseAt=t
      this.poseIssue=box.croppedAt===t?'crop':!p?.length||box.clearAt===t?'':
        !inView(p[11])||!inView(p[12])?'shoulders':!inView(p[0])||box.flipped?'face':''
      // Only advise during setup. Two successive crops of the same arm
      // are a useful cue even when the neutral guard still fits the image.
      const arm=p&&(outsideSide(p[13],p[15])?1:outsideSide(p[14],p[16])?2:0)
      if(arm&&this.edgeArm===arm&&t-this.edgeAt<165)this.sideCropAt=t
      this.edgeAt=t
      this.edgeArm=arm
    }
    // A worker can complete a frame without a usable body. A separate
    // palm-only packet is not a failed pose. Ignore out-of-order replies.
    if(box.last===last&&Number.isFinite(data.time)&&data.time>last){
      this.guardHold.missedAt=this.raised.missedAt=Math.max(this.raised.missedAt,data.time)
    }
    // Time one completed pose per decoded frame. This interval starts at
    // the bitmap request, not at exposure, and ends before GPU presentation.
    if(last===box.last||!box.ready||!box.arms.every(Boolean)||!this.poseSent)return
    const now=performance.now(),samples=this.poseCosts
    while(samples.length&&(now-samples[0][0]>1000||samples.length>=144))samples.shift()
    samples.push([now,now-this.poseSent])
  }
  poseRate(now=performance.now()){
    if(!this.box?.fresh(now)||!this.box.arms.every(Boolean))return null
    const samples=this.poseCosts.filter(row=>now-row[0]<=1000)
    if(samples.length<2)return null
    const elapsed=samples.at(-1)[0]-samples[0][0]
    if(elapsed<300)return null
    const sorted=samples.map(row=>row[1]).sort((a,b)=>a-b)
    const mid=(sorted.length-1)*.5
    const median=(sorted[Math.floor(mid)]+sorted[Math.ceil(mid)])*.5
    return {hz:Math.round((samples.length-1)*1000/elapsed),ms:Math.round(median)}
  }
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
      if(this.box&&!dual&&data.delegate)this.poseDevice=data.delegate
      if(data.ready){this.ready=true;port.onmessage?.({data});return}
      this.busy=false
      if(this.outdated(data,tracking))return
      const now=performance.now()
      tracking.ingest(data,now)
      this.ingestPose(data,tracking,!dual)
      if(!dual)this.timing?.mapped(data,now,this.box?.last)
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
        else if(!this.outdated(data,tracking)){
          const arrival=performance.now()
          tracking.spatial(data,arrival)
          this.ingestPose(data,tracking)
          this.timing?.mapped(data,arrival,this.box?.last)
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
      let prevFrame=-Infinity,prevWall=-Infinity,prevStamp=-Infinity,offset=0
      const ingest=(_,meta)=>{
        if(this.tracker!==tracking)return
        this.videoEvent=video.requestVideoFrameCallback(ingest)
        if(!this.ready||document.hidden||video.readyState<2)return
        const source=meta.mediaTime*1000
        if(!Number.isFinite(source)||source===prevFrame)return
        // Video time represents the spacing of decoded poses. A late callback
        // must not turn a smooth extension into a slow frame followed by a jab.
        const wall=performance.now()
        if(source<prevFrame||source-prevFrame>225||wall-prevWall>225)offset=wall-source
        else offset=Math.min(wall-source,offset+.05)
        const stamp=Math.min(wall,Math.max(prevStamp+1,wall-50,source+offset))
        prevFrame=source;prevWall=wall;prevStamp=stamp
        this.timing?.image(stamp,wall,meta.captureTime)
        this.pump(meta.mediaTime,stamp)
      }
      this.videoEvent=video.requestVideoFrameCallback(ingest)
    }
    return port
  }
  // A phone can switch formats while a worker is still processing the old
  // image. Never interpret that result using the new camera projection.
  outdated(data,tracking){
    return this.box&&(data.time<this.formatSince||
      this.captureRatio&&Math.abs(tracking.ratio/this.captureRatio-1)>.02)
  }
  pump(frame,now){
    if(this.box){
      const t=this.tracker,ratio=t.ratio
      if(!Number.isFinite(ratio)||ratio<=0||!t.video.videoWidth||!t.video.videoHeight)return
      if(this.captureRatio&&Math.abs(ratio/this.captureRatio-1)>.02){
        this.formatSince=now;this.deferred=null;this.gesture=0
        this.resetCenter()
        t.face=t.body=null
        t.seen.fill(-1000)
        t.detected=-1
        // Boxing matches the raw palm by its capture time even when the
        // cursor is inactive. Do not reuse it across camera projections.
        t.sampleAt.fill(-1000)
        for(let i=0;i<t.hands.length;i++){
          t.hands[i].active=false
          t.points[i]=[];t.filtered[i]=[];t.history[i].length=0
        }
      }
      this.captureRatio=ratio
    }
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
    const limit=this.box&&target===this.worker&&this.second?416:640
    const {videoWidth:w,videoHeight:h}=track.video
    // Keep the full image at its native proportions. Upscaling a portrait
    // feed before inference adds bandwidth but cannot add joint detail.
    const scale=this.box?Math.min(1,limit/Math.max(w,h)):limit/w
    const options=scale===1?{}:{resizeWidth:Math.max(1,Math.round(w*scale)),resizeHeight:Math.max(1,Math.round(h*scale)),resizeQuality:'low'}
    const main=this.box&&target===(this.second||this.worker)
    if(main)this.poseSent=performance.now()
    const meter=main?this.timing:null
    meter?.capture(now,this.poseSent)
    createImageBitmap(track.video,options).then(image=>{
      if(this.tracker===track&&(this.worker===target||this.second===target)){
        meter?.sent(now)
        target.postMessage({time:now,image,profile:!!meter},[image])
      }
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
    if(high&&this.options.palms&&(!this.box||playing&&!this.raised.blockPause)){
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
