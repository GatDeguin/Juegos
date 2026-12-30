// MediaPipe Tasks Vision is prepended by the build for file:// support.
async function init(pack,base){
  async function asset(path,type){
    if(!pack)return new URL(path,base).href
    const compressed=Uint8Array.from(atob(pack[path]),c=>c.charCodeAt(0))
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
    return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
  }
  const prefix='vision/wasm/vision_wasm_internal'
  const files={wasmLoaderPath:await asset(prefix+'.js','text/javascript'),wasmBinaryPath:await asset(prefix+'.wasm','application/wasm')}
  const modelAssetPath=await asset('models/pose.task','application/octet-stream')
  return self.vision.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',
    numPoses:2,minPoseDetectionConfidence:.45,minPosePresenceConfidence:.44,minTrackingConfidence:.5})
}
let detector
self.onmessage=async({data:{base,pack,image,time,direct}})=>{
  try{
    if(!image){
      detector=await init(pack,base)
      postMessage({ready:true});return
    }
    const now=performance.now(),p=detector.detectForVideo(image,time)
    postMessage({points:p.landmarks[0]?.slice(0,21),count:p.landmarks.length,inference:performance.now()-now,time})
  }catch(e){postMessage(direct?{retryBitmap:true}:{error:String(e)})}
  finally{image?.close()}
}
