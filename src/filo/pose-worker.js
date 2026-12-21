// MediaPipe runs off the render thread. Only landmarks leave this worker.
let pose
async function setup({root,pack}){
 let files,model
 if(pack){
  const urls={}
  for(const [key,b64] of Object.entries(pack)){
   const zipped=new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))])
   const stream=zipped.stream().pipeThrough(new DecompressionStream('gzip'))
   const type=key==='js'?'text/javascript':key==='wasm'?'application/wasm':'application/octet-stream'
   urls[key]=URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
  }
  files={wasmLoaderPath:urls.js,wasmBinaryPath:urls.wasm};model=urls.pose
 }else{
  files=await self.vision.FilesetResolver.forVisionTasks(root+'vision/wasm')
  model=root+'models/pose.task'
 }
 pose=await self.vision.PoseLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:model,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,
  minPoseDetectionConfidence:.49,minPosePresenceConfidence:.48,minTrackingConfidence:.5
 })
 postMessage({ready:true})
}
self.onmessage=async({data})=>{
 const {image,t}=data
 try{
  if(!image){await setup(data);return}
  const result=pose.detectForVideo(image,t)
  postMessage({t,points:result.landmarks[0]?.map(p=>({x:1-p.x,y:p.y,z:p.z,v:p.visibility}))||null})
 }catch(e){postMessage({error:String(e)})}finally{image?.close()}
}
