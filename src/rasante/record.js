// Only the canvas and, when enabled, the game's own output. No microphone.
export function recorder(canvas,notify,gameAudio){
 let stream,ctx,encoder,parts,until=0,personal=false,href,last=0,sound,closing=false
 const target=document.createElement('canvas')
 const release=()=>{
  sound?.release();sound=null
  stream?.getVideoTracks().forEach(t=>t.stop());stream=null
 }
 function begin(includeCamera,portrait=false){
  if(encoder){notify('Terminando el clip anterior…');return false}
  if(!window.MediaRecorder||!target.captureStream){notify('Este navegador no permite grabar clips.');return}
  const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!type){notify('Este navegador no permite exportar WebM.');return}
  personal=includeCamera
  target.width=portrait?720:Math.min(1920,canvas.width)&~1
  target.height=portrait?1280:Math.round(target.width*canvas.height/canvas.width)&~1
  ctx=target.getContext('2d',{alpha:false})
  parts=[]
  try{
   stream=target.captureStream(30)
   // Prefer the lower latency encoder when muxing live audio and video.
   const combined=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
   if(combined&&gameAudio){
    try{
     sound=gameAudio()
     if(sound){
      stream.addTrack(sound.track)
      encoder=new MediaRecorder(stream,{mimeType:combined,videoBitsPerSecond:12000000,audioBitsPerSecond:160000})
     }
    }catch{
     if(sound){stream.removeTrack(sound.track);sound.release();sound=null}
     notify('Este navegador solo permite guardar el video sin sonido.')
    }
   }
   if(!encoder)encoder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:12000000})
  }catch{release();notify('No se pudo crear el clip.');return false}
  encoder.ondataavailable=e=>{
   if(e.data.size)parts.push(e.data)
   if(closing&&encoder.state==='recording'&&e.data.size>1000)encoder.stop()
  }
  encoder.onstop=()=>{
   release();encoder=null;closing=false
   if(parts.reduce((size,part)=>size+part.size,0)<1000){notify('El clip quedó vacío. Volvé a grabar.');return}
   if(href)URL.revokeObjectURL(href)
   href=URL.createObjectURL(new Blob(parts,{type:'video/webm'}))
   notify('Clip listo · Descargalo en la pausa o al terminar.')
  }
  last=0;until=performance.now()+12000
  try{encoder.start(250);return true}catch{release();encoder=null;notify('No se pudo iniciar la grabación.');return false}
 }
 function stop(){
  if(encoder?.state!=='recording'||closing)return
  closing=true
  if(parts.some(p=>p.size>1000)||document.hidden){encoder.stop();return}
  // Pausing during encoder warm-up can otherwise leave only a WebM header.
  // Hold the final canvas while the muxer accepts the first packet.
  const pending=encoder
  stream.getVideoTracks()[0]?.requestFrame?.()
  setTimeout(()=>{if(pending.state==='recording')pending.stop()},350)
 }
 function frame(time){
  if(closing||encoder?.state!=='recording'||time-last<29)return
  last=time
  const w=target.width,h=target.height
  const sw=Math.min(canvas.width,canvas.height*w/h),sh=Math.min(canvas.height,canvas.width*h/w)
  ctx.drawImage(canvas,(canvas.width-sw)/2,(canvas.height-sh)/2,sw,sh,0,0,w,h)
  const video=document.querySelector('video')
  if(personal&&video.readyState>=2){
   const ww=Math.min(.24*w,.44*h),hh=ww*9/16
   ctx.save();ctx.translate(w*.027+ww,h*.95-hh);ctx.scale(-1,1)
   ctx.drawImage(video,0,0,ww,hh);ctx.restore()
   ctx.drawImage(document.querySelector('#bones'),w*.027,h*.95-hh,ww,hh)
  }
  // Ask the capture track for the completed drawing, including on a
  // short recording which ends before the next automatic capture.
  stream.getVideoTracks()[0]?.requestFrame?.()
  if(time>=until)stop()
 }
 return {begin,stop,frame,get active(){return !closing&&encoder?.state==='recording'},get href(){return href}}
}
