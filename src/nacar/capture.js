function download(blob,name){
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.href=url
  link.download='Nacar-'+name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

// Only WebGL pixels and the post-limiter game bus are eligible for capture.
// No DOM composition, camera stream, or microphone is passed to MediaRecorder.
export function logbook(canvas,sound){
  let recorder,source,tap,accept=false
  const formats=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm']
  const mime=canvas.captureStream&&window.MediaRecorder&&formats.find(f=>MediaRecorder.isTypeSupported(f))
  function photo(){
    canvas.toBlob(blob=>{if(blob)download(blob,'arrecife.png')},'image/png')
  }
  function release(){
    tap?.close()
    source?.getTracks().forEach(t=>t.stop())
    recorder=source=tap=null
    document.getElementById('rec').hidden=true
  }
  function start(){
    if(recorder||!mime)return false
    try{
      const chunks=[]
      source=canvas.captureStream(30)
      tap=sound.capture()
      if(tap?.track)source.addTrack(tap.track)
      recorder=new MediaRecorder(source,{mimeType:mime,videoBitsPerSecond:8500000,audioBitsPerSecond:160000})
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onstop=()=>{
        const type=recorder.mimeType||mime
        const suffix=type.startsWith('video/mp4')?'mp4':'webm'
        if(accept&&chunks.length)download(new Blob(chunks,{type}),'inmersion.'+suffix)
        release()
      }
      recorder.onerror=()=>{accept=false}
      accept=true
      recorder.start(1000)
      document.getElementById('rec').hidden=false
      return true
    }catch{release();return false}
  }
  function finish(save=true){
    if(recorder&&recorder.state!=='inactive'){
      accept=save
      recorder.stop()
    }
  }
  function suspend(paused){
    if(paused&&recorder?.state==='recording')recorder.pause()
    else if(!paused&&recorder?.state==='paused')recorder.resume()
  }
  return {enabled:!!mime,active:()=>!!recorder&&recorder.state!=='inactive',photo,start,finish,suspend}
}
