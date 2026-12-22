// Para la filmación local y las tomas del juego se usa el mismo muestreo.
export function signal(images){
  const c=document.createElement('canvas')
  c.width=160;c.height=90
  const ctx=c.getContext('2d',{willReadFrequently:true,alpha:false})
  ctx.imageSmoothingQuality='high'
  const last=new Float32Array(c.width*c.height)
  let sum=0,sq=0,sat=0,movement=0
  images.forEach((img,k)=>{
    ctx.drawImage(img,0,0,c.width,c.height)
    const data=ctx.getImageData(0,0,c.width,c.height).data
    for(let j=0,i=0;j<data.length;j+=4,i++){
      const r=data[j],g=data[j+1],b=data[j+2]
      const y=.2126*r+.7152*g+.0722*b
      sum+=y;sq+=y*y;sat+=Math.max(r,g,b)-Math.min(r,g,b)
      if(k)movement+=Math.abs(y-last[i])
      last[i]=y
    }
  })
  const samples=last.length*images.length
  return {luma:sum/samples,contrast:Math.sqrt(Math.max(0,sq/samples-(sum/samples)**2)),chroma:sat/samples,change:movement/(samples-last.length)}
}
