// A local opt-in recording. No network, audio capture or stored camera buffer.
export function recorder(canvas,notify){
 let stream,ctx,encoder,parts,until=0,personal=false,href,last=0
 const target=document.createElement('canvas')
 const release=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null}
 function begin(includeCamera){
  if(encoder){notify('Terminando el clip anterior…');return false}
  if(!window.MediaRecorder||!target.captureStream){notify('Este navegador no permite grabar clips.');return}
  const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!type){notify('Este navegador no permite exportar WebM.');return}
  personal=includeCamera
  target.width=Math.min(1920,canvas.width)&~1
  target.height=Math.round(target.width*canvas.height/canvas.width)&~1
  ctx=target.getContext('2d',{alpha:false})
  parts=[]
  try{
   stream=target.captureStream(30)
   encoder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:12000000})
  }catch{release();notify('No se pudo crear el clip.');return false}
  encoder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
  encoder.onstop=()=>{
   release();encoder=null
   if(parts.reduce((size,part)=>size+part.size,0)<1000){notify('El clip quedó vacío. Volvé a grabar.');return}
   if(href)URL.revokeObjectURL(href)
   href=URL.createObjectURL(new Blob(parts,{type:'video/webm'}))
   notify('Clip listo · Descargalo en la pausa o al terminar.')
  }
  last=0;until=performance.now()+12000
  try{encoder.start();return true}catch{release();encoder=null;notify('No se pudo iniciar la grabación.');return false}
 }
 function stop(){
  if(encoder?.state==='recording')encoder.stop()
 }
 function frame(time){
  if(encoder?.state!=='recording'||time-last<29)return
  last=time
  const w=target.width,h=target.height
  ctx.drawImage(canvas,0,0,w,h)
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
 return {begin,stop,frame,get active(){return encoder?.state==='recording'},get href(){return href}}
}
