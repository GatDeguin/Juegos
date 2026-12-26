// Capture only the WebGL surface. The camera preview and controls are in the DOM.
function download(blob,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='Desnivel-Praga.'+name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
export function photo(canvas,done){
  canvas.toBlob(blob=>{
    if(blob)download(blob,'png')
    done(blob?'Foto lista':'No se pudo guardar la foto')
  },'image/png')
}
export const format=window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&
  ['video/mp4;codecs=avc1.42002a','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))

export const clipSeconds=8
export function recordCanvas(canvas,done,sound){
  const stream=canvas.captureStream(30),parts=[]
  let save=false,recorder,tap
  const release=()=>{
    tap?.release();tap=null
    stream.getTracks().forEach(track=>track.stop())
  }
  try{
    const mimeType=sound?[
      'video/mp4;codecs=avc1.42002a,mp4a.40.2','video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus','video/mp4','video/webm'
    ].find(m=>MediaRecorder.isTypeSupported(m)):format
    if(sound){
      tap=sound.tap(clipSeconds)
      stream.addTrack(tap.track)
    }
    recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:12000000,audioBitsPerSecond:160000})
    recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
    recorder.onerror=()=>{save=false;release();done('Error al grabar el clip')}
    recorder.onstop=()=>{
      release()
      if(!save)return
      if(!parts.length)return done('El navegador no pudo guardar el clip')
      const ext=mimeType.includes('mp4')?'mp4':'webm'
      download(new Blob(parts,{type:mimeType}),ext)
      done('Clip '+ext.toUpperCase()+' listo')
    }
    recorder.start()
  }catch(error){release();throw error}
  return keep=>{
    save=keep
    if(recorder.state!=='inactive')recorder.stop()
    release()
  }
}
