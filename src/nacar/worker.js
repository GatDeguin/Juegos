// Keep all image processing off the render thread. Only the nose and face size leave the worker.
async function unpack(data,type){
  const compressed=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
}
let detector
self.onmessage=async({data:{assets,image,time}})=>{
  try{
    if(assets){
      const [wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all(
        ['text/javascript','application/wasm','application/octet-stream'].map((type,i)=>unpack(assets[i],type)))
      detector=await self.vision.FaceLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
        baseOptions:{modelAssetPath,delegate:'CPU'},numFaces:1,runningMode:'VIDEO',minFaceDetectionConfidence:.48
      })
      postMessage({ready:true})
    }else{
      const f=detector.detectForVideo(image,time).faceLandmarks[0]
      const point=f&&{x:1-f[1].x,y:1-f[1].y,size:Math.abs(f[454].x-f[234].x)}
      postMessage({point,time})
    }
  }catch(e){postMessage({error:String(e)})}
  finally{image?.close()}
}
