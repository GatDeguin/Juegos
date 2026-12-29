import {approach,clamp} from './mountain.js'
const at=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const visible=p=>p&&p.v>.43&&p.x>.005&&p.x<.995&&p.y>.005&&p.y<.995
export function metrics(p,seated,bridge=false){
 if(!p||![11,12,...seated?[]:[23,24]].every(i=>visible(p[i])&&Number.isFinite(p[i].z)))return null
 const partial=!seated&&!(visible(p[25])&&visible(p[26]))
 if(partial&&!bridge)return null
 const a=p[11],b=p[12],shoulder=at(a,b),hip=seated?shoulder:at(p[23],p[24]),span=dist(a,b)
 if(span<.061||span>.8||!seated&&hip.y-shoulder.y<.08)return null
 const knees=seated||partial?shoulder:at(p[25],p[26]),lean=(a.y-b.y)*Math.sign(a.x-b.x)/span
 const roll=lean*.53+(seated?0:.47*(shoulder.x-hip.x)/span)
 const twist=(a.z-b.z)-(seated?0:p[23].z-p[24].z)
 const bend=seated?shoulder.y:(shoulder.y-knees.y)
 const hands=[p[15],p[16]].filter(visible)
 const grab=!partial&&hands.some(k=>k.y>(seated?shoulder.y+span*.55:knees.y-span*.49))
 const brake=hands.length===2&&hands.every(k=>k.y<shoulder.y-span*.34)
 return {x:shoulder.x,span,roll,twist,bend,grab,brake,partial}
}
export class Coach{
 constructor(seated){
  this.seated=seated;this.step=0;this.stable=0;this.last=-Infinity;this.v={turn:0,tuck:0,brake:0,spin:0,skid:0,grab:false,jump:false}
 }
 feed(points,now){
  if(!Number.isFinite(now)||now<=this.last)return
  // Keep steering while the knees dip out of a narrow frame. A partial
  // posture cannot calibrate, arm a jump, trigger a grab or release a jump.
  const m=metrics(points,this.seated,this.step===3&&now-this.full<720)
  if(!m)return
  if(!m.partial)this.full=now
  if(m.partial||now-this.last>190){this.armed=this.flex=0;this.v.jump=false}
  if(now-this.last>190)this.stable=0
  const h=clamp((now-this.last)/1000,.01,.15)
  if(now-this.last>260){
   this.stable=0;this.armed=0;this.flex=0
   // Never turn a reacquired upright pose into a release from the previous tracking epoch.
   Object.assign(this.v,{turn:0,tuck:0,brake:0,spin:0,skid:0,grab:false,jump:false})
  }
  this.recovering=now-this.last>260
  this.last=now
  if(this.step===0){
   if(!this.stable)this.origin={...m}
   if(Math.abs(m.x-this.origin.x)>m.span*.27||Math.abs(m.roll-this.origin.roll)>.12){this.stable=0;return}
   for(let k of ['span','x','roll','twist','bend'])this.origin[k]=approach(this.origin[k],m[k],6,h)
   this.stable+=h
   if(this.stable>1.05){this.step=1;this.stable=0}
   return
  }
  const a=this.origin
  const lean=m.roll-a.roll+(m.x-a.x)/a.span*(this.seated?.91:.57)
  if(this.step<3){
   const magnitude=lean*(this.step===1?1:-1)
   this.stable=magnitude>.108?this.stable+h:0
   if(this.stable>.34){
    this[this.step===1?'right':'left']=clamp(magnitude,.185,.79)
    this.step++;this.stable=0
   }
   return
  }
  const v=this.v,turn=lean/(lean>0?this.right:this.left)
  v.turn=approach(v.turn,clamp((Math.abs(turn)-.095)/.85)*Math.sign(turn),16,h)
  const tuck=m.partial?v.tuck:clamp(((m.bend-a.bend)/a.span-.05)/(this.seated?.24:.46))
  v.tuck=approach(v.tuck,tuck,14,h)
  this.flex=!m.partial&&tuck>.55?this.flex+1:0
  if(v.tuck>.59&&this.flex>=2)this.armed=now
  if(v.tuck<.26&&this.armed){if(now-this.armed<620)v.jump=true;this.armed=0}
  v.spin=clamp((m.twist-a.twist)/a.span,-1,1)
  if(Math.abs(v.spin)<.36)v.spin=0
  v.skid=Math.abs(v.spin);v.grab=m.grab;v.brake=m.brake?1:0
 }
 read(now){
  if(now-this.last>320)return {turn:0,brake:1,tuck:0,grab:false,spin:0,skid:0,jump:false}
  const u={...this.v}
  if(now-this.last>135){
   const hold=clamp((320-(now-this.last))/185)
   u.turn*=hold;u.spin*=hold;u.skid*=hold;u.jump=false
   u.brake=Math.max(u.brake,1-hold)
  }
  this.v.jump=false;return u
 }
}
export function tracker(callback,error){
 let epoch=0,stream,worker,frame,busy,video,clock=-1,timeout,url
 function stop(){
  epoch++;clearTimeout(timeout);cancelAnimationFrame(frame);worker?.terminate()
  if(url)URL.revokeObjectURL(url)
  if(stream)for(let track of stream.getTracks())track.stop()
  if(video){video.pause();video.srcObject=null}
  video=worker=stream=url=null
 }
 async function start(){
  stop()
  const n=epoch
  const fail=e=>{if(n===epoch){stop();error(e)}}
  try{
   const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:540},frameRate:{ideal:30}},audio:false})
   if(n!==epoch){input.getTracks().forEach(t=>t.stop());return}
   stream=input;video=document.createElement('video');video.muted=video.playsInline=true;video.srcObject=stream
   stream.getVideoTracks()[0].onended=()=>fail(new Error('Se desconectó la cámara'))
   await video.play()
   if(n!==epoch)return
   url=URL.createObjectURL(new Blob([document.querySelector('#poseworker').textContent],{type:'text/javascript'}))
   worker=new Worker(url)
   worker.onerror=fail
   timeout=setTimeout(()=>fail(new Error('Demora al cargar')),35000)
   worker.onmessage=({data})=>{
    if(n!==epoch)return
    if(data.error){fail(data.error);return}
    if(data.ready){clearTimeout(timeout);clock=-1;busy=false;sample();return}
    busy=false
    if(!document.hidden)callback(data.points,data.t)
   }
   worker.postMessage({root:new URL('.',location.href).href,pack:JSON.parse(document.querySelector('#pack').textContent)})
  }catch(e){fail(e)}
  async function sample(){
   if(n!==epoch)return
   frame=requestAnimationFrame(sample)
   if(document.hidden||busy||video.readyState<2||clock===video.currentTime)return
   const now=performance.now()
   clock=video.currentTime;busy=true
   try{
    const image=await createImageBitmap(video)
    if(n!==epoch){image.close();return}
    worker.postMessage({image,t:now},[image])
   }catch(e){fail(e)}
  }
 }
 return {start,stop}
}
export function skeleton(cv,points){
 const g=cv.getContext('2d'),w=cv.width,h=cv.height
 g.clearRect(0,0,w,h)
 if(!points)return
 const valid=[0,11,12,13,14,15,16,23,24,25,26,27,28].map(i=>points[i]).filter(visible)
 if(valid.length<3)return
 const xs=valid.map(p=>p.x*w),ys=valid.map(p=>p.y*h)
 const l=Math.min(...xs),r=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
 const scale=clamp(Math.min((w*.76)/(r-l+60),(h*.89)/(bottom-top+67)),.54,1.52)
 g.save()
 g.translate(w*.5,h*.513);g.scale(scale,scale);g.translate(-(l+r)*.5,-(top+bottom)*.5+6)
 const bones=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]]
 function line(a,b,width,color){
  if(!visible(a)||!visible(b))return
  g.beginPath();g.lineCap='round';g.lineWidth=width;g.strokeStyle=color
  g.moveTo(a.x*w,a.y*h);g.lineTo(b.x*w,b.y*h);g.stroke()
 }
 g.shadowBlur=0;g.fillStyle='#08182b'
 if([11,12,23,24].every(i=>visible(points[i]))){
  g.beginPath()
  for(const i of [11,12,24,23])g.lineTo(points[i].x*w,points[i].y*h)
  g.fill()
 }
 if(visible(points[0])&&visible(points[11])&&visible(points[12])){
  const radius=clamp(dist(points[11],points[12])*w*.28,22,52)
  if(visible(points[11])&&visible(points[12]))line(points[0],{x:(points[11].x+points[12].x)/2,y:(points[11].y+points[12].y)/2,v:1},radius*.95,'#08182b')
  g.beginPath();g.ellipse(points[0].x*w,points[0].y*h,radius,radius*1.29,0,0,Math.PI*2);g.fill()
 }
 for(const [i,j] of bones)line(points[i],points[j],i===13||i===14?24:i>=23&&i<25?42:32,'#08182b')
 g.lineCap='square';g.lineWidth=4;g.strokeStyle='#ff4c17'
 for(const x of [-1,1])for(const y of [-1,1]){
  const px=x<0?l-28:r+28,py=y<0?top-28:bottom+28
  g.beginPath();g.moveTo(px-17*x,py);g.lineTo(px,py);g.lineTo(px,py-17*y);g.stroke()
 }
 g.shadowBlur=16;g.shadowColor='#5eefff'
 for(const [i,j] of bones)line(points[i],points[j],3,'#9ceaff')
 for(const i of new Set(bones.flat()))if(visible(points[i])){
  g.beginPath();g.fillStyle='#fff';g.arc(points[i].x*w,points[i].y*h,5,0,2*Math.PI);g.fill()
 }
 g.restore()
}
