function save(blob,ext){
 if(!blob?.size)return
 const a=document.createElement('a')
 a.download='Apogeo-'+Date.now()+'.'+ext
 a.href=URL.createObjectURL(blob)
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
// Only the WebGL framebuffer and the game's audio bus are routed to these files.
export function capture(sound,notify,button){
 let rec,timeout
 const stop=()=>{if(rec?.state==='recording')rec.stop()}
 function still(sc){
  sc.render()
  sc.canvas.toBlob(blob=>{if(blob)save(blob,'png');else notify('No se pudo guardar la foto')},'image/png')
 }
 function clip(sc){
  if(rec){stop();return}
  let stream,bus
  function clear(){
   stream?.getTracks().forEach(track=>track.stop())
   if(bus)sound.master.disconnect(bus)
   rec=null;clearTimeout(timeout);button.classList.remove('recording')
   button.setAttribute('aria-pressed','false')
  }
  try{
   stream=sc.canvas.captureStream(30)
   if(sound.ctx){
    bus=sound.ctx.createMediaStreamDestination()
    sound.master.connect(bus);stream.addTrack(bus.stream.getAudioTracks()[0])
   }
   const chunks=[]
   const type=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
   if(!type)throw Error()
   rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:7500000})
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onstop=()=>{clear();save(new Blob(chunks,{type}),type.startsWith('video/mp4')?'mp4':'webm')}
   rec.onerror=()=>notify('No se pudo completar el video')
   rec.start(500);timeout=setTimeout(stop,30000)
   button.classList.add('recording');button.setAttribute('aria-pressed','true')
   notify('Grabando la escena · R para guardar · Máx. 30 s')
  }catch{clear();notify('Este navegador no permite grabar la escena')}
 }
 return {clip,still,stop}
}
