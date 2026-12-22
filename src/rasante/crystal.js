import * as T from 'three'
import {rng,clamp} from './flight.mjs'
import illumination from './skylight.json'
import settings from './glacier.json'

// Periodic fracture cells in the glacier. The same texture is sampled on
// the exposed face and through the refracted ray, always in world metres.
export function crystal(summit,serac){
 const n=256,freq=8,rand=rng(4785),data=new Uint8Array(n*n*4)
 const seeds=Array.from({length:freq*freq},()=>[.15+.7*rand(),.15+.7*rand(),rand(),rand(),rand()])
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=freq*x/n,v=freq*y/n,a=Math.floor(u),b=Math.floor(v)
  let first=10,second=10,key
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
   const p=seeds[(i&7)+freq*(j&7)],dx=u-i-p[0],dy=v-j-p[1]
   const r=dx*dx+dy*dy
   if(r<first){second=first;first=r;key=p}
   else if(r<second)second=r
  }
  const offset=4*(x+y*n)
  data[offset]=255*key[2];data[offset+1]=255*key[3]
  data[offset+2]=255*clamp((second-first)*2.4)
  data[offset+3]=255*key[4]
 }
 const tex=new T.DataTexture(data,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 const params=new T.Vector4(settings.transmission,settings.depth,settings.reflection,settings.frost)
 const {bleach,sky,contrast,sun}=illumination
 return {fieldLight:{value:new T.Vector4(bleach,sky,contrast,sun)},seracMap:{value:serac},laminae:{value:tex},summits:{value:summit},opticalIce:{value:params}}
}
