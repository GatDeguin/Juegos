// se antepone MediaPipe Tasks Vision (tasks.js). Corre en un Worker clasico: sirve tambien con file://
let det
self.onmessage=async({data:d})=>{try{
  if(d.pack){const A=async(k,type)=>{const c=Uint8Array.from(atob(d.pack[k]),x=>x.charCodeAt(0));return URL.createObjectURL(new Blob([await new Response(new Blob([c]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type}))}
    det=await self.vision.PoseLandmarker.createFromOptions({wasmLoaderPath:await A('js','text/javascript'),wasmBinaryPath:await A('wasm','application/wasm')},{baseOptions:{modelAssetPath:await A('pose','application/octet-stream'),delegate:d.gpu?'GPU':'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});postMessage({listo:1});return}
  const r=det.detectForVideo(d.img,d.t);postMessage({p:r.landmarks[0]||null,w:r.worldLandmarks[0]||null,t:d.t})
}catch(e){postMessage({error:String(e)})}finally{d.img?.close?.()}}
