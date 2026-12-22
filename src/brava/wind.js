import * as T from 'three'

// Periodic slope fields, with two different wind spreads. Integer wave
// numbers keep the borders continuous at every scale in the mip chain.
export function windSlopes(){
 const n=256,slopes=new Float32Array(n*n*4)
 let seed=89215
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let field=0;field<2;field++){
   for(let k=0;k<72;k++){
     const freq=3.1*15**(k/72),angle=(rand()+rand()-1)*(field?2.5:1.31)+.31
     const x=Math.round(freq*Math.cos(angle)),y=Math.round(freq*Math.sin(angle))
     const phase=rand()*6.2831853,gain=(.56+rand())/freq**1.17
     const period=Float32Array.from({length:n},(_,i)=>gain*Math.cos(2*Math.PI*i/n+phase))
     for(let j=0;j<n;j++)for(let i=0;i<n;i++){
       const q=(i+j*n)*4+2*field,v=period[(i*x+j*y)&255]
       slopes[q]+=v*x;slopes[q+1]+=v*y
     }
   }
 }
 const pixels=Uint8Array.from(slopes,a=>Math.min(255,Math.max(0,128+17.5*a)))
 const texture=new T.DataTexture(pixels,n,n)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter
 texture.anisotropy=4;texture.needsUpdate=true
 return texture
}
