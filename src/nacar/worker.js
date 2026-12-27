// Un proceso por detector. Cada imagen se cierra al terminar la inferencia.
async function unpack(data,type){
  const compressed=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
}
let detector,manual
self.onmessage=async({data:{assets,image,time,hands}})=>{
  try{
    if(assets){
      const [wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all(
        ['text/javascript','application/wasm','application/octet-stream'].map((type,i)=>unpack(assets[i],type)))
      manual=hands
      const Detector=manual?self.vision.HandLandmarker:self.vision.FaceLandmarker
      detector=await Detector.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
        baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',
        ...(manual?{numHands:2,minHandDetectionConfidence:.48,minHandPresenceConfidence:.47,minTrackingConfidence:.47}
          :{numFaces:1,minFaceDetectionConfidence:.48})
      })
      URL.revokeObjectURL(wasmLoaderPath)
      URL.revokeObjectURL(wasmBinaryPath)
      URL.revokeObjectURL(modelAssetPath)
      postMessage({ready:true})
    }else if(manual){
      const result=detector.detectForVideo(image,time)
      const slots=result.landmarks.map((points,i)=>({points,category:result.handedness?.[i]?.[0]}))
      postMessage({slots,time,aspect:image.width/image.height})
    }else{
      const f=detector.detectForVideo(image,time).faceLandmarks[0]
      const point=f&&{x:1-f[1].x,y:1-f[1].y,size:Math.abs(f[454].x-f[234].x)}
      postMessage({point,time})
    }
  }catch(e){postMessage({error:String(e)})}
  finally{image?.close()}
}
