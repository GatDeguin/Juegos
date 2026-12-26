let detector
const url=async(text,type)=>{
 const compressed=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 const blob=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
 return URL.createObjectURL(new Blob([blob],{type}))
}
self.onmessage=async({data:d})=>{
 try{
  if(d.pack){
   const {js,wasm,hand}=d.pack
   const [wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all([url(js,'text/javascript'),url(wasm,'application/wasm'),url(hand,'application/octet-stream')])
   detector=await self.vision.HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
    baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',numHands:1,
    minHandDetectionConfidence:.48,minHandPresenceConfidence:.48,minTrackingConfidence:.46
   })
   postMessage({ready:true});return
  }
  const r=detector.detectForVideo(d.frame,d.time)
  postMessage({points:r.landmarks[0]||null,capture:d.time})
 }catch(error){postMessage({error:String(error)})}
 finally{d.frame?.close()}
}
