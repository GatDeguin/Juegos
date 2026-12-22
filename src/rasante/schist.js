import * as T from 'three'
import {clamp,rng} from './flight.mjs'

// One periodic relief field shared by the granite and glacier. Bake slopes,
// concavity and exposed ridges once. Mipmaps integrate the narrowest seams.
export function schist(){
 const n=256,rand=rng(6117)
 const samples=Float32Array.from({length:n*n},()=>rand())
 function field(u,v,k){
  const x=u*k,y=v*k,i=Math.floor(x),j=Math.floor(y)
  const l=i&(k-1),r=(i+1)&(k-1),t=(j&(k-1))*n,b=((j+1)&(k-1))*n
  let a=x-i,d=y-j
  a*=a*(3-2*a);d*=d*(3-2*d)
  return (samples[t+l]*(1-a)+samples[t+r]*a)*(1-d)+(samples[b+l]*(1-a)+samples[b+r]*a)*d
 }
 const h=new Float32Array(n*n),data=new Uint8Array(n*n*4)
 for(let i=0;i<h.length;i++){
  const u=(i%n)/n,v=Math.floor(i/n)/n
  const warp=.037*field(u,v,8)+.012*field(u,v,16)+.004*field(u,v,64)
  const x=u+warp,y=v-warp
  const seam=1-Math.abs(2*field(x,y,8)-1)
  const bedding=1-Math.abs(2*field(y,x,16)-1)
  h[i]=.47*field(x,y,4)+.24*field(x,y,16)+.13*field(x,y,32)+
   .075*field(x,y,64)+.04*field(x,y,128)-.24*seam**5-.117*bedding**4
 }
 const sample=(x,y)=>h[(x&255)+n*(y&255)]
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x
  const dx=sample(x-1,y)-sample(x+1,y),dy=sample(x,y-1)-sample(x,y+1)
  let hollow=0
  for(const d of [2,6,14])hollow+=.25*(sample(x-d,y)+sample(x+d,y)+sample(x,y-d)+sample(x,y+d))-h[i]
  data[i*4]=255*clamp(.5+2.9*dx)
  data[i*4+1]=255*clamp(.5+2.9*dy)
  data[i*4+2]=255*clamp(.5-.99*hollow)
  data[i*4+3]=255*clamp(h[i]+.11)
 }
 const map=new T.DataTexture(data,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
