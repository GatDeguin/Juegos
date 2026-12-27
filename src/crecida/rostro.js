// Worker exclusivo de Riendas. Solo devuelve medidas, nunca la imagen ni la malla facial.
async function unpack(data,type){
  const compressed=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
}
let detector,ctx,light,lastLight=-Infinity
self.onmessage=async({data:{assets,image,pixels,w,h,time}})=>{
  try{
    if(assets){
      const [wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all(
        ['text/javascript','application/wasm','application/octet-stream'].map((type,i)=>unpack(assets[i],type)))
      detector=await self.vision.FaceLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
        baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',numFaces:1,
        minFaceDetectionConfidence:.46,minFacePresenceConfidence:.45,minTrackingConfidence:.46
      })
      for(const url of [wasmLoaderPath,wasmBinaryPath,modelAssetPath])URL.revokeObjectURL(url)
      if(typeof OffscreenCanvas!=='undefined')ctx=new OffscreenCanvas(24,18).getContext('2d',{willReadFrequently:true})
      postMessage({ready:true})
      return
    }
    if(pixels)image=new ImageData(pixels,w,h)
    if(pixels&&time-lastLight>=260){
      lastLight=time
      let sum=0,n=0
      for(let y=h>>3;y<h*.87;y+=12)for(let x=w>>2;x<w*.75;x+=12){
        const i=(y*w+x)*4
        sum+=.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2];n++
      }
      light=Math.round(sum/n)
    }else if(!pixels&&ctx&&time-lastLight>=260){
      lastLight=time
      ctx.drawImage(image,0,0,24,18)
      const pixels=ctx.getImageData(5,2,14,14).data
      light=0
      for(let i=0;i<pixels.length;i+=4)light+=.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2]
      light=Math.round(light/196)
      ctx.clearRect(0,0,24,18)
    }
    const f=detector.detectForVideo(image,time).faceLandmarks[0]
    let point
    if(f){
      const aspect=image.width/image.height
      const a=f[234],b=f[454],nose=f[1]
      // Las mejillas reducen el desvío al mirar de reojo. En vertical conservamos el gesto de bajar la cabeza.
      const size=Math.hypot(b.x-a.x,(b.y-a.y)/aspect,(b.z-a.z)*.84)
      point={x:1-(nose.x*.38+.31*(a.x+b.x)),y:1-(.72*nose.y+.14*(a.y+b.y)),size,aspect,
        tilt:(a.y-b.y)/(aspect*size)}
    }
    postMessage({point,time,light})
  }catch(e){postMessage({error:String(e)})}
  finally{image?.close?.()}
}
