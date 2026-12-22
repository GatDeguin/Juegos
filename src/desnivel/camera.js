import {RiderPose,measures,framing} from './pose.mjs'
import {clamp} from './race.mjs'

export class Webcam{
  constructor(canvas,fail){
    this.canvas=canvas;this.fail=fail;this.pose=new RiderPose({confirmJump:true})
    this.video=document.createElement('video')
    this.video.muted=true;this.video.playsInline=true
    this.active=false;this.closed=false
  }
  async start(){
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:30},facingMode:'user'},audio:false})
      if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
      this.video.srcObject=stream
      stream.getVideoTracks()[0].onended=()=>this.error('Se desconectó la webcam.')
      await this.video.play()
      if(this.closed)return
      const src=document.getElementById('tracker').textContent
      const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
      this.worker=new Worker(url);URL.revokeObjectURL(url)
      this.worker.onerror=()=>this.error('No se pudo iniciar el detector local.')
      this.worker.onmessage=({data})=>{
        if(this.closed)return
        if(data.error){this.error('No se pudo leer la pose. Probá la edición sin conexión.');return}
        this.last=performance.now()
        if(data.ready){this.active=true;return}
        this.busy=false
        const points=this.last-data.time<440?data.points:null
        const sample=measures(points,data.world,this.pose.seated)
        this.missing=sample?null:framing(points,data.world,this.pose.seated)
        this.pose.feed(sample,this.last)
        if(this.canvas.isConnected&&!this.canvas.closest('.lens')?.hidden)this.draw(points)
      }
      this.worker.postMessage({base:document.baseURI,pack:JSON.parse(document.getElementById('assets').textContent)})
      this.last=performance.now()
      if(this.video.requestVideoFrameCallback){
        const frame=()=>{
          if(this.closed)return
          this.callback=this.video.requestVideoFrameCallback(frame)
          this.process()
        }
        this.callback=this.video.requestVideoFrameCallback(frame)
        // A frozen track stops delivering callbacks. Keep a separate watchdog.
        this.interval=setInterval(()=>this.expired(performance.now()),500)
      }else this.interval=setInterval(()=>this.process(),32)
    }catch(e){
      this.error(e.name==='NotAllowedError'?'La webcam no tiene permiso.':'No se pudo abrir la webcam.')
    }
  }
  expired(time){
    if(!this.closed&&!document.hidden&&time-this.last>(this.active?6500:30000)){
      this.error('La cámara dejó de responder.')
      return true
    }
    return false
  }
  async process(){
    if(this.closed||document.hidden)return
    const time=performance.now()
    if(this.expired(time))return
    if(!this.active||this.busy||this.video.readyState<2||this.video.currentTime===this.frame)return
    this.frame=this.video.currentTime;this.busy=true
    try{
      const image=await createImageBitmap(this.video)
      if(this.closed){image.close();return}
      this.worker.postMessage({image,time},[image])
    }catch{this.error('Se interrumpió el video.')}
  }
  draw(p){
    const c=this.canvas.getContext('2d'),w=this.canvas.width,h=this.canvas.height
    const v=this.video
    const W=h*v.videoWidth/v.videoHeight
    const mid=p?(p[23].x+p[24].x)/2:.5
    const x=clamp(w*.5-mid*W,Math.min(0,w-W),Math.max(0,w-W))
    c.save();c.fillStyle='#10151a';c.fillRect(0,0,w,h)
    c.translate(w,0);c.scale(-1,1)
    c.drawImage(v,x,0,W,h)
    if(p){
      c.strokeStyle=this.pose.observed?'#d5ff21':'#ff705b'
      c.lineWidth=4;c.shadowColor='#161616';c.shadowBlur=5
      const xy=i=>[x+p[i].x*W,p[i].y*h]
      c.beginPath();c.moveTo(...xy(15));c.lineTo(...xy(16));c.setLineDash([10,9]);c.stroke();c.setLineDash([])
      for(const i of this.pose.seated?[15,16]:[15,16,27,28]){
        c.beginPath();c.arc(...xy(i),i<17?19:9,0,Math.PI*2);c.stroke()
      }
    }
    c.restore()
  }
  error(msg){if(!this.closed){this.close();this.fail(msg)}}
  close(){
    this.closed=true;this.active=false;clearInterval(this.interval)
    if(this.callback!=null)this.video.cancelVideoFrameCallback(this.callback)
    this.worker?.terminate()
    this.video.srcObject?.getTracks().forEach(t=>t.stop())
    this.video.srcObject=null
    this.canvas.getContext('2d').clearRect(0,0,this.canvas.width,this.canvas.height)
    this.pose.reset()
  }
}
