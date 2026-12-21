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
export function record(canvas,onError){
 const stream=canvas.captureStream(30)
 const release=()=>stream.getTracks().forEach(t=>t.stop())
 const parts=[]
 let save=false,rec
 try{
   rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:12000000})
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   rec.onerror=()=>{save=false;release();onError()}
   rec.onstop=()=>{
     release()
     if(!save)return
     if(!parts.length){onError();return}
     download(new Blob(parts,{type:format}),format.includes('mp4')?'Ola.mp4':'Ola.webm')
   }
   rec.start()
 }catch{release();onError();return null}
 return complete=>{
   if(rec.state==='inactive')return
   save=complete
   rec.stop()
 }
}
