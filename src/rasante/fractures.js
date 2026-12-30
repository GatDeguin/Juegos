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
   const cx=x+(rand()-.5)*26,cy=y+(rand()-.5)*53
   ctx.beginPath();ctx.ellipse(cx,cy,r,r*.81,.4,0,Math.PI*2)
   ctx.fillStyle='#000066';ctx.fill();ctx.lineWidth=.58;ctx.strokeStyle='#0000be';ctx.stroke()
  }
 }
 // Air freezes in tight stacks under the clear surface. Store an edge
 // rather than a white dot so the reflections inside the bubbles survive.
 for(let i=0;i<54;i++){
  const x=rand()*n,y=rand()*n,theta=rand()*Math.PI*2
  for(let j=0;j<10;j++){
   const r=1+5.4*rand()**3,a=theta+j*2.39,d=rand()*28
   const cx=x+Math.cos(a)*d,cy=y+Math.sin(a)*d*1.4
   ctx.beginPath();ctx.ellipse(cx,cy,r,r*.85,.22,0,Math.PI*2)
   ctx.fillStyle='#000039';ctx.fill();ctx.lineWidth=.87;ctx.strokeStyle='#0000ba';ctx.stroke()
   ctx.beginPath();ctx.ellipse(cx-.26*r,cy-.38*r,.4*r,.15*r,-.5,0,Math.PI*2)
   ctx.fillStyle='#0000f4';ctx.fill()
  }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
 tex.anisotropy=4
 return tex
}
