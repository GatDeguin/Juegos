import {GolfSwing} from './golf-pose.mjs'

const links=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]]
const accent={ready:'#8aff9c',back:'#ffda69',swing:'#ffaf52',fired:'#8aff9c'}
const videoPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.4

export class GolfCamera extends GolfSwing{
  constructor(preview,assets,loadScript){
    super()
    this.preview=preview
    this.ctx=preview.getContext('2d')
    this.video=document.createElement('video')
    this.video.playsInline=true
    this.video.muted=true
    this.assets=assets
    this.loadScript=loadScript
    this.failures=0
    this.closed=false
    this.ok=false
    this.frames=0
    this.lastFrame=-1
    this.lastResult=0
  }
  async start(){
    const stream=await navigator.mediaDevices.getUserMedia({
      video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:30},facingMode:'user'},audio:false
    })
    if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
    this.video.srcObject=stream
    stream.getVideoTracks()[0]?.addEventListener('ended',()=>this.fail())
    await this.video.play()
    if(!window.Pose)await this.loadScript(this.assets('pose.js'))
    if(this.closed)return
    this.pose=new window.Pose({locateFile:file=>{
      const name=file.split('/').pop().replace('pose_solution_wasm_bin','pose_solution_simd_wasm_bin')
      return this.assets(name)
    }})
    this.pose.setOptions({modelComplexity:0,smoothLandmarks:false,enableSegmentation:false,
      minDetectionConfidence:.55,minTrackingConfidence:.55,selfieMode:false})
    this.pose.onResults(result=>this.accept(result))
    await this.pose.initialize()
    if(this.closed)return
    this.ok=true
    this.lastResult=performance.now()
    this.visibility=()=>{this.reset();this.lastResult=performance.now();this.generation++}
    this.generation=0
    document.addEventListener('visibilitychange',this.visibility)
    if(this.video.requestVideoFrameCallback){
      const loop=(now,meta)=>{
        if(this.closed)return
        this.frameId=this.video.requestVideoFrameCallback(loop)
        this.process(meta.mediaTime)
      }
      this.frameId=this.video.requestVideoFrameCallback(loop)
    }
    // Respaldo para navegadores sin callbacks de video y para cámaras que
    // siguen reproduciendo cuadros pero dejan de notificar al compositor.
    this.timer=setInterval(()=>{
      if(document.hidden||this.closed)return
      const age=performance.now()-this.lastResult
      if(age>320&&this.present)this.reset()
      if(age>5500){this.fail();return}
      if(!this.frameId||age>195)this.process(this.video.currentTime)
    },this.video.requestVideoFrameCallback?100:24)
    this.process(this.video.currentTime)
  }
  async process(time){
    if(this.closed||this.busy||document.hidden||this.video.readyState<2||!Number.isFinite(time)||time<=this.lastFrame+.002)return
    this.busy=true
    this.lastFrame=time
    this.sentAt=performance.now()
    this.frameGeneration=this.generation
    try{
      await this.pose.send({image:this.video})
      this.failures=0
    }catch(error){
      if(!this.closed&&++this.failures>=4)this.fail()
    }finally{this.busy=false}
  }
  accept(result){
    if(this.closed||document.hidden||this.generation!==this.frameGeneration)return
    this.lastResult=performance.now()
    if(this.lastResult-this.sentAt>380){this.reset();return}
    const {videoWidth:width,videoHeight:height}=this.video
    if(!width||!height)return
    this.frames++
    this.update(result,this.lastFrame,width/height)
    this.draw(result.poseLandmarks)
  }
  draw(points){
    const c=this.ctx,w=this.preview.width,h=this.preview.height
    const fit=Math.min(w/this.video.videoWidth,h/this.video.videoHeight)
    const width=fit*this.video.videoWidth,height=fit*this.video.videoHeight
    const x=(w-width)/2,y=(h-height)/2
    c.save()
    c.fillStyle='#071610';c.fillRect(0,0,w,h)
    c.setTransform(-1,0,0,1,w,0)
    c.drawImage(this.video,x,y,width,height)
    c.fillStyle='rgba(0,0,0,.22)';c.fillRect(0,0,w,h)
    c.strokeStyle=c.fillStyle=this.present?(accent[this.state]||'#fff'):'#ffbc77'
    c.lineWidth=2.5;c.lineCap='round'
    if(points){
      for(const [a,b] of links){
        if(!videoPoint(points[a])||!videoPoint(points[b]))continue
        c.beginPath();c.moveTo(x+points[a].x*width,y+points[a].y*height)
        c.lineTo(x+points[b].x*width,y+points[b].y*height);c.stroke()
      }
      for(const i of [15,16])if(videoPoint(points[i])){
        c.beginPath();c.arc(x+points[i].x*width,y+points[i].y*height,4,0,Math.PI*2);c.fill()
      }
    }
    c.restore()
  }
  fail(){
    if(this.closed)return
    this.close()
    this.onFailure?.()
  }
  close(){
    if(this.closed)return
    this.closed=true
    this.ok=false
    this.reset()
    clearInterval(this.timer)
    if(this.visibility)document.removeEventListener('visibilitychange',this.visibility)
    if(this.frameId)this.video.cancelVideoFrameCallback?.(this.frameId)
    this.video.srcObject?.getTracks().forEach(track=>track.stop())
    this.video.srcObject=null
    this.ctx.clearRect(0,0,this.preview.width,this.preview.height)
    this.pose?.close()?.catch?.(()=>{})
  }
}
