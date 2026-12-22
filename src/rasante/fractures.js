import * as T from 'three'
import {rng} from './flight.mjs'

// A fixed map in material space. Red carries the narrow fissures, green the
// scattering around them and blue the pockets of trapped air. Mip filtering
// lets hairline cracks disappear in the distance instead of flickering.
export function fractureMap(){
 const rand=rng(3115),n=1024
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.fillStyle='black';ctx.fillRect(0,0,n,n)
 ctx.globalCompositeOperation='lighter'
 function vein(x,y,a,len,width,depth){
  const trace=new Path2D()
  trace.moveTo(x,y)
  const steps=Math.ceil(len/10)
  const angle=a
  for(let k=0;k<steps;k++){
   a=angle+.78*(a-angle)+.54*(rand()-.5)
   x+=Math.cos(a)*len/steps;y+=Math.sin(a)*len/steps
   trace.lineTo(x+rand()*1.4,y+rand()*1.4)
   if(depth&&k>0&&rand()<.103)vein(x,y,a+(.34+rand()*.86)*(rand()<.5?-1:1),len*(.12+.28*rand()),width*.63,depth-1)
  }
  for(const [w,color] of [[13,'#001000'],[4,'#002000'],[1,'#c04d00']]){
   ctx.lineWidth=width*w;ctx.strokeStyle=color;ctx.stroke(trace)
  }
 }
 for(let i=0;i<59;i++)vein(rand()*n,rand()*n,rand()*Math.PI*2,48+rand()**2*460,.38+rand()**3*2,2)
 for(let i=0;i<640;i++){
  const x=n*rand(),y=n*rand()
  ctx.fillStyle='#0000da'
  for(let k=0;k<22;k++){
   const r=.5+rand()**7*1.8
   ctx.fillRect(x+(rand()-.5)*26,y+(rand()-.5)*53,r,r*1.4)
  }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
 tex.anisotropy=4
 return tex
}
