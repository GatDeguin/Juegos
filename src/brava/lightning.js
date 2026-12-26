import * as T from 'three'

// Angular space shared by the sky and the rough water reflection.
// The strip extends below the horizon so the filter has a black border.
const size=768,span=.34,left=-.50,bottom=-.016
const scale=size/span
export function lightningMap(){
 const texture=new T.DataTexture(new Uint8Array(size*size),size,size,T.RedFormat)
 texture.name='BRAVA · Canales de descarga'
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 const ends=new T.Vector2()
 let last=-1
 function strike(index){
   if(index===last)return
   last=index
   const pixels=texture.image.data
   pixels.fill(0)
   let seed=(index+19)*82631
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const signed=()=>2*random()-1

   // Project the distance to each segment into coverage. Max blending at
   // joints prevents bright dots where two adjacent segments meet.
   function segment(a,b,radius,power){
     const x=a[0]*scale,y=a[1]*scale,dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*scale
     const inv=1/Math.max(.00001,dx*dx+dy*dy)
     const r=radius*scale,margin=r+1
     const x0=Math.max(0,Math.floor(x+Math.min(0,dx)-margin))
     const y0=Math.max(0,Math.floor(y+Math.min(0,dy)-margin))
     const x1=Math.min(size-1,x+Math.max(0,dx)+margin)
     const y1=Math.min(size-1,y+Math.max(0,dy)+margin)
     for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
       const u=i+.5-x,v=j+.5-y
       const f=Math.max(0,Math.min(1,(u*dx+v*dy)*inv))
       const d=Math.sqrt((u-dx*f)**2+(v-dy*f)**2)
       const strength=255*power*Math.min(1,Math.max(0,r+.55-d))
       const k=i+j*size
       pixels[k]=Math.max(pixels[k],Math.round(strength))
     }
   }
   // Subdivide across the local direction, allowing short sideways and
   // upward steps. Preserve every fork's actual attachment point.
   function channel(a,b,levels,rough){
     let path=[a,b]
     for(let l=0;l<levels;l++){
       const next=[a]
       for(let i=1;i<path.length;i++){
         const [x,y]=path[i-1],[u,v]=path[i]
         const t=.5+.13*signed(),s=signed()*rough
         next.push([x+t*(u-x)-s*(v-y),y+t*(v-y)+s*(u-x)],path[i])
       }
       path=next
     }
     return path
   }
   function fork(origin,side,length,power,depth){
     const end=[origin[0]+side*length*(.53+.57*random()),origin[1]-length*(.64+.49*random())]
     const path=channel(origin,end,depth?5:4,.294)
     for(let i=1;i<path.length;i++){
       const fade=1-(i-.5)/(path.length-1)
       segment(path[i-1],path[i],.00012+.00021*fade,power*fade**1.27*(.92+.08*signed()))
     }
     if(depth)for(const fraction of [.24,.59]){
       const node=path[Math.floor(fraction*path.length)]
       fork(node,random()<.32?-side:side,length*(.26+.29*random()),power*.43,0)
     }
   }
   // A return stroke is stable throughout a flash. The next discharge
   // takes a different route, with the contact point clear of the sun.
   const top=[.183+signed()*.018,.319]
   const foot=[.148+signed()*.012,.007]
   const main=channel(top,foot,8,.213)
   const cloud=main.reduce((a,b)=>Math.abs(a[1]-.245)<Math.abs(b[1]-.245)?a:b)
   ends.set(left+cloud[0],left+foot[0])
   for(let i=1;i<main.length;i++){
     const y=main[i][1],r=.000425+.00008*Math.sin(y*87)+.00008*signed()
     segment(main[i-1],main[i],r,.92+.08*signed())
   }
   for(let i=0;i<9;i++){
     const origin=main[Math.floor(35+i*19+random()*18)]
     const length=Math.min(origin[1]-.025,(i%3===1?.094:.042)*(.72+.41*random()))
     if(length>.01)fork(origin,i%2?-1:1,length,i%3===1?.4:.224,1)
   }
   texture.needsUpdate=true
 }
 return {texture,strike,ends}
}

export const forkLight=`
 uniform sampler2D strokeMap;
 float strokeFootprint(vec3 dir){
   return max(1.,length(dFdy(dir))*${scale});
 }
 float lightning(float az,float y,float blur){
   if(discharge<.001||y<-.009)return 0.;
   vec2 uv=(vec2(az,y)-vec2(${left},${bottom}))/${span};
   if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
   float core=textureLod(strokeMap,uv,blur).r;
   float corona=textureLod(strokeMap,uv,max(3.,blur)).r;
   float air=textureLod(strokeMap,uv,5.).r;
   float veil=1.-smoothstep(.172,.262,y);
   float foot=smoothstep(-.009,.002,y);
   vec2 mist=vec2(az-strokeEnds.y,y)*vec2(54.,76.);
   float contact=.125*exp(-dot(mist,mist));
   float light=core*(1.58+.6*discharge)+.69*corona+.54*air;
   // The narrow return stroke dies away before its broad cloud glow.
   return discharge*smoothstep(.12,.58,discharge)*(light*veil+contact)*foot;
 }`
