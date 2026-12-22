// Capture only the WebGL surface. Neither the video element nor the HUD is drawn on it.
function download(blob,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob)
 link.download='BRAVA-'+name
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
export function photo(canvas,tick,pov){
 canvas.toBlob(blob=>{
   if(blob)download(blob,(pov?'POV':'Surf')+'-'+tick+'.png')
 },'image/png')
}
const format=window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&
 ['video/mp4;codecs=avc1.42002a','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
export const canRecord=!!format
export function record(canvas,onError,getAudio){
 const stream=canvas.captureStream(30)
 const release=()=>stream.getTracks().forEach(t=>t.stop())
 const parts=[]
 let save=false,rec
 try{
   const audio=getAudio?.()
   const compatible=audio&&['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus'].find(m=>MediaRecorder.isTypeSupported(m))
   if(compatible)stream.addTrack(audio)
   else audio?.stop()
   const codec=compatible||format
   rec=new MediaRecorder(stream,{mimeType:codec,videoBitsPerSecond:12000000,audioBitsPerSecond:160000})
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   rec.onerror=()=>{save=false;release();onError()}
   rec.onstop=()=>{
     release()
     if(!save)return
     if(!parts.length){onError();return}
     download(new Blob(parts,{type:codec}),codec.includes('mp4')?'Ola.mp4':'Ola.webm')
   }
   rec.start()
 }catch{release();onError();return null}
 return complete=>{
   if(rec.state==='inactive')return
   save=complete
   rec.stop()
 }
}
