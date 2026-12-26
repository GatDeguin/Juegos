import {clamp} from './route.js'

// Las coordenadas de MediaPipe no están espejadas. Se mide el desplazamiento
// en anchos de hombros, tanto para jugar de pie como en una silla.
export function measure(p,aspect){
  const visible=i=>p?.[i] && (p[i].visibility??1)>.5 && p[i].x>0 && p[i].x<1 && p[i].y>0 && p[i].y<1
  if(!visible(11)||!visible(12)||!visible(0))return null
  const a=p[11],b=p[12],mid=(a.x+b.x)*.5
  const width=Math.hypot((b.x-a.x)*aspect,a.y-b.y)
  if(width<.105)return null
  const x=(mid*.76+p[0].x*.24)*aspect, y=(a.y+b.y)*.5
  const tilt=(a.y-b.y)*Math.sign(b.x-a.x)/width
  // Un brazo extendido para equilibrarse en plena curva no es una frenada.
  const brake=[15,16].some(i=>{
    if(!visible(i)||p[i].y>=p[0].y||p[i].y>=y-.31*width)return false
    const elbow=p[i-2]
    return visible(i-2)?elbow.y-p[i].y>Math.abs(elbow.x-p[i].x)*aspect:
      Math.abs(p[i].x-mid)*aspect<width
  })
  const hips=visible(23)&&visible(24)?(p[23].x+p[24].x)*aspect*.5:null
  return {x,y,width,tilt,brake,hips}
}
export function gesture(m,base){
  const roll=m.hips==null||base.hips==null?0:((base.x-base.hips)-(m.x-m.hips))/base.width
  const d=(base.x-m.x)/base.width+.37*(m.tilt-base.tilt)+.09*clamp(roll,-.4,.4)
  const drop=(m.y-base.y)/base.width
  return {steer:Math.sign(d)*clamp((Math.abs(d)-.052)/.315),tuck:clamp((drop-.095)/.27),brake:+m.brake}
}
const neutral=()=>({steer:0,tuck:0,brake:0})
// Descartar valores aislados sin demorar un cambio rápido de dirección.
export function follow(previous,target,ms,sensitivity=1){
  const dt=clamp(ms,.1,120)
  const smooth=(a,b)=>{
    const rate=clamp(Math.abs(b-a)*37/dt)
    const blend=1-Math.exp(-dt/(65-50*rate))
    const v=a+(b-a)*blend
    return Math.abs(v)<.022?0:v
  }
  return {steer:smooth(previous.steer,clamp(target.steer*sensitivity,-1,1)),
    tuck:smooth(previous.tuck,target.tuck),brake:target.brake}
}
export class Pose {
  constructor(video,status,fail){
    this.video=video;this.status=status;this.fail=fail
    this.id=0;this.input=neutral();this.sensitivity=1
  }
  stop(){
    this.id++
    this.stream?.getTracks().forEach(t=>t.stop())
    this.stream=null
    this.worker?.terminate()
    this.worker=null
    if(this.url)URL.revokeObjectURL(this.url)
    this.url=null
    if(this.frame!=null)this.video.cancelVideoFrameCallback?.(this.frame)
    this.video.srcObject=null
    this.input=neutral();this.base=null;this.seen=0
  }
  calibrate(){
    this.base=null;this.samples=[];this.input=neutral();this.seen=0;this.raised=false
    this.status('Ponete de frente y relajá los hombros',0)
  }
  async start(){
    this.stop()
    const id=this.id,v=this.video
    const fail=msg=>{
      if(id!==this.id)return
      this.stop();this.fail(msg)
    }
    if(!navigator.mediaDevices?.getUserMedia){
      fail('La webcam requiere un navegador con acceso a la cámara. Probá en Chrome o Edge desde el archivo local, localhost o HTTPS.')
      return
    }
    this.status('Aceptá el permiso de la cámara',0)
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})
      if(this.id!==id){stream.getTracks().forEach(t=>t.stop());return}
      this.stream=stream
      stream.getVideoTracks()[0].onended=()=>fail('Se desconectó la cámara.')
      v.srcObject=stream
      await v.play()
      if(this.id!==id)return
      this.status('Preparando el detector de postura…',0)
      this.url=URL.createObjectURL(new Blob([document.querySelector('#worker').textContent],{type:'text/javascript'}))
      const worker=this.worker=new Worker(this.url)
      let busy=false, previous=-1
      const next=async()=>{
        if(this.id!==id)return
        if(v.requestVideoFrameCallback)this.frame=v.requestVideoFrameCallback(next)
        else setTimeout(next,42)
        if(busy||v.readyState<2||previous===v.currentTime)return
        previous=v.currentTime;busy=true
        try{
          const img=await createImageBitmap(v,{resizeWidth:384,resizeHeight:Math.round(384*v.videoHeight/v.videoWidth)})
          if(this.id!==id){img.close();return}
          this.sent=performance.now()
          worker.postMessage({img,t:this.sent},[img])
        }catch{fail('No pude leer el video de la cámara.')}
      }
      worker.onerror=()=>fail('El detector de postura no pudo iniciar.')
      worker.onmessage=({data})=>{
        if(this.id!==id)return
        if(data.error){fail('No pude iniciar el seguimiento. Probá con Chrome o Edge.');return}
        if(data.listo){this.calibrate();next();return}
        busy=false
        const now=performance.now()
        this.latency=now-this.sent
        this.read(measure(data.p,v.videoWidth/v.videoHeight),now)
      }
      worker.postMessage({pack:JSON.parse(document.querySelector('#models').textContent)})
    }catch(e){
      const message={NotAllowedError:'La cámara está bloqueada. Habilitá el permiso en el navegador y reintentá.',
        NotFoundError:'No se encontró una webcam conectada.',NotReadableError:'La cámara está ocupada. Cerrá la otra aplicación y reintentá.'}
      fail(message[e.name]||'No se pudo abrir la cámara.')
    }
  }
  read(m,now){
    if(!m){
      if(!this.base){this.samples=[];this.status('Mostrá la cara y los dos hombros',0)}
      if(now-this.seen>185){this.input=neutral();this.raised=false}
      return
    }
    const elapsed=now-this.seen
    this.seen=now
    if(this.base){
      const next=gesture(m,this.base)
      next.brake=+(m.brake&&this.raised&&elapsed<250)
      this.raised=m.brake
      this.input=follow(this.input,next,elapsed,this.sensitivity)
      return
    }
    const start=this.samples[0]
    if(m.brake||start&&(Math.hypot(start.x-m.x,start.y-m.y)>.16*m.width||elapsed>380||Math.abs(start.width-m.width)>.24*m.width))this.samples=[]
    if(m.brake){this.status('Bajá las manos para calibrar',0);return}
    this.samples.push({...m,t:now})
    const f=clamp(Math.min((now-this.samples[0].t)/1800,this.samples.length/8))
    if(f===1){
      this.base={}
      for(const k of ['x','y','width','tilt','hips']){
        const values=this.samples.map(m=>m[k]).filter(Number.isFinite).sort((a,b)=>a-b)
        const n=values.length,trim=Math.floor(n*.15)
        this.base[k]=n<this.samples.length*.75?null:values.slice(trim,n-trim).reduce((a,b)=>a+b,0)/(n-2*trim)
      }
    }
    this.status(f===1?'¡Listo!':'Quedate en el centro un instante',f)
  }
}
