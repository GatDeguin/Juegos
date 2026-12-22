import * as T from 'three'

// Bubbles seen through the moving sheet. Store occlusion, rim transmission
// and glints separately so they can respond to light from the tube opening.
export function bubbles(){
 const n=512,data=new Uint8Array(n*n*4)
 let seed=1745
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let cluster=0;cluster<440;cluster++){
   const x=random()*n,y=random()*n,width=3+28*random(),a=random()
   const count=3+19*random()
   for(let j=0;j<count;j++){
     const r=.51+(1.25+4*a)*random()**5
     const cx=x+width*(random()-.5),cy=y+2.7*width*(random()-.5)
     const k=.37+.63*random(),extent=Math.ceil(r+1)
     for(let dy=-extent;dy<=extent;dy++)for(let dx=-extent;dx<=extent;dx++){
       const px=Math.floor(cx)+dx,py=Math.floor(cy)+dy
       const u=(px+.5-cx)/r,v=(py+.5-cy)/r
       const d=u*u+v*v
       if(d>1)continue
       const i=4*((px&511)+n*(py&511))
       data[i]=Math.max(data[i],k*(1-d)*255)
       data[i+1]=Math.max(data[i+1],k*255*Math.exp(-17*(d-.65)**2))
       data[i+2]=Math.max(data[i+2],255*Math.exp(-6*((u+.37)**2+(v-.32)**2)))
       data[i+3]=255
     }
   }
 }
 const map=new T.DataTexture(data,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
 return map
}
