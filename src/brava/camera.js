import {Pose,measure} from './pose.mjs'
export function openCamera(video,notify,failed){
 let stream,worker,closed=false,last=-1,frame=0,busy=false
 const pose=new Pose()
 function close(){
   closed=true;cancelAnimationFrame(frame);worker?.terminate()
   stream?.getTracks().forEach(t=>t.stop())
   if(video.srcObject===stream){video.srcObject=null;video.hidden=true}
 }
 async function pump(){
   if(closed)return
   frame=requestAnimationFrame(pump)
   if(document.hidden||busy||video.readyState<2||last===video.currentTime)return
   last=video.currentTime;busy=true
   try{
     const time=performance.now(),image=await createImageBitmap(video,{resizeWidth:512,resizeHeight:Math.round(512*video.videoHeight/video.videoWidth)})
     if(closed){image.close();return}
     worker.postMessage({time,image},[image])
   }catch(e){if(!closed)failed(e)}
 }
 async function start(){
   try{
     stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640}},audio:false})
     if(closed){close();return}
     stream.getVideoTracks()[0]?.addEventListener("ended",()=>{if(!closed)failed()},{once:true})
     video.srcObject=stream;video.hidden=false;await video.play()
     if(closed)return
     const blob=URL.createObjectURL(new Blob([document.querySelector('#tracker').textContent],{type:'text/javascript'}))
     worker=new Worker(blob);URL.revokeObjectURL(blob)
     worker.onerror=e=>{if(!closed)failed(e)}
     worker.onmessage=({data})=>{
       if(closed)return
       if(data.error){failed(data.error);return}
       if(data.ready){pump();return}
       busy=false
       if(document.hidden)return
       const m=measure(data.points,pose)
       // Worker turnaround can exceed the tracking budget. Age from capture.
       const flip=pose.feed(m,data.time);notify(pose,m,flip,data.points,data.time)
     }
     worker.postMessage({base:location.href,pack:JSON.parse(document.getElementById('assets').textContent)})
   }catch(e){if(!closed)failed(e)}
 }
 start()
 return {pose,close}
}
