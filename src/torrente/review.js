// Keep only numeric simulation state for eight seconds. Never copy camera frames.
export function lastRun(){
 const capacity=960,ring=Array.from({length:capacity},()=>({flight:{}}))
 let n=0
 function add(f){
  const x=ring[n++%capacity]
  for(const k in f)if(k!=='contact'&&k!=='air')x[k]=f[k]
  x.air=f.air?Object.assign(x.flight,f.air):null
 }
 return {add,clear(){n=0},get duration(){return Math.min(n,capacity)/120},
  at(t){const count=Math.min(n,capacity)
   return ring[(n-count+Math.min(count-1,Math.max(0,Math.floor(120*t))))%capacity]}}
}

function download(blob,name){
 if(!blob)return
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download='Torrente-'+name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export function photo(canvas,s){
 canvas.toBlob(blob=>download(blob,Math.floor(s)+'m.png'),'image/png')
}
export function record(canvas,audio,fail){
 const stream=canvas.captureStream(30)
 const tap=audio.capture()
 if(tap)stream.addTrack(tap.track)
 const chunks=[]
 let writer,save=false
 function release(){
  tap?.release()
  stream.getTracks().forEach(t=>t.stop())
 }
 try{
  writer=new MediaRecorder(stream,{videoBitsPerSecond:8500000})
  writer.ondataavailable=({data})=>{if(data.size)chunks.push(data)}
  writer.onstop=()=>{
   release()
   if(save&&chunks.length)download(new Blob(chunks,{type:writer.mimeType}),writer.mimeType.includes('mp4')?'repeticion.mp4':'repeticion.webm')
  }
  writer.onerror=()=>{save=false;fail()}
  writer.start(500)
 }catch(e){release();throw e}
 return keep=>{if(writer.state!=='inactive'){save=keep;writer.stop()}}
}
