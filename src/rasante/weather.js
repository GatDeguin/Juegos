import * as T from 'three'
import {rng,lerp,blend} from './flight.mjs'

// Bake four periodic octaves into one channel. Trilinear sampling then costs
// one fetch per step in both the moving cloud layer and the valley mist.
export function weather(){
 const n=64,field=new Float32Array(n**3),random=rng(81454)
 for(let r=4;r<=32;r*=2){
  const weight=.54*(4/r)**.94
  const cells=Float32Array.from({length:r**3},random)
  const at=(x,y,z)=>cells[(x%r)+r*((y%r)+r*(z%r))]
  const base=Array.from({length:n},(_,i)=>Math.floor(i*r/n))
  const f=base.map((b,i)=>blend(i*r/n-b,0,1))
  for(let z=0,k=0;z<n;z++)for(let y=0;y<n;y++){
   const b=base[y],c=base[z]
   for(let x=0;x<n;x++,k++){
    const a=base[x],u=f[x]
    const lo=lerp(lerp(at(a,b,c),at(a+1,b,c),u),lerp(at(a,b+1,c),at(a+1,b+1,c),u),f[y])
    const hi=lerp(lerp(at(a,b,c+1),at(a+1,b,c+1),u),lerp(at(a,b+1,c+1),at(a+1,b+1,c+1),u),f[y])
    field[k]+=weight*lerp(lo,hi,f[z])
   }
  }
 }
 const volume=new T.Data3DTexture(Uint8Array.from(field,x=>Math.min(255,255*x)),n,n,n)
 volume.format=T.RedFormat
 volume.minFilter=volume.magFilter=T.LinearFilter
 volume.wrapR=volume.wrapS=volume.wrapT=T.RepeatWrapping
 volume.needsUpdate=true
 return {value:volume}
}

// Recursive midpoint displacement, including forks. Keep the flash local to
// the cloud, smooth and brief. Never modulate exposure or the entire sky.
export function lightning(){
 const rand=rng(424),canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const g=canvas.getContext('2d')
 g.fillStyle='black';g.fillRect(0,0,512,512)
 g.lineCap='round'
 function split(x,y,u,v,size,depth){
  if(!depth){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
   g.lineWidth=size;g.strokeStyle='white';g.stroke()
   return
  }
  const dx=u-x,dy=v-y,a=(rand()-.5)*.46
  const b=x+.5*dx+a*dy,c=y+.5*dy-a*dx
  split(x,y,b,c,size,depth-1)
  if(size>1&&depth>2&&rand()<.34)split(b,c,b+dx*.5+dy*(rand()-.5),c+dy*.51,size*.56,depth-1)
  split(b,c,u,v,size,depth-1)
 }
 split(294,45,227,485,2.4,8)
 const map=new T.CanvasTexture(canvas)
 return {value:map}
}

export const cloudLayer=`
 uniform highp sampler3D vapour;
 uniform sampler2D forks;
 uniform float time,storm;
 uniform bool coarse;
 vec3 atmosphere(vec3 base,vec3 d,vec3 sun,float yaw,float e){
  float high=smoothstep(.055,.34,e);
  if(e<.015)return base;
  float mu=max(0.,dot(d,sun));
  float airMass=1./max(.05,d.y+.08);
  vec3 through=exp(-vec3(.053,.096,.201)*airMass);
  vec3 air=vec3(.26,.49,.92)*(1.-through)*(.72+.35*mu*mu);
  air+=through*vec3(1.,.59,.33)*(.56*pow(mu,9.)+2.7*pow(mu,120.));
  vec3 sky=mix(base,air,high*(.19+.62*smoothstep(.33,.94,e)));
  // A horizontal slab in world metres, also intersected by the reflected eye.
  if(!coarse&&high>.001){
   float cosine=max(.11,d.y);
   vec3 start=cameraPosition+d*((740.-cameraPosition.y)/cosine);
   vec3 advance=d*(310./(12.*cosine));
   start.xz-=time*vec2(5.2,-1.3);
   float trans=1.;
   vec3 light=vec3(0.);
   for(int i=0;i<12;i++){
    float t=float(i)+.5,h=t/12.;
    vec3 p=(start+t*advance)*vec3(.00023,.0011,.00029);
    float n=texture(vapour,p).r+.23*texture(vapour,p*3.4).r;
    float density=smoothstep(.57,.87,n-.92*(h-.49)*(h-.49));
    if(density<.001)continue;
    float towardSun=texture(vapour,p+sun*.051+vec3(0.,.025,0.)).r;
    float edge=clamp(.56+2.9*(n-.12-towardSun)+.58*(h-.5),0.,1.);
    float opacity=1.-exp(-density*.24/cosine);
    vec3 glow=mix(vec3(.14,.165,.246),vec3(1.04,.567,.318),edge*(.55+.45*mu));
    light+=trans*opacity*glow;
    trans*=1.-opacity;
   }
   sky=mix(sky,sky*trans+light,high*.76);
  }
  if(storm>0.){
   vec2 q=vec2((yaw-.48)*4.9,(e-.108)*5.7);
   float mask=1.-smoothstep(.28,.5,length(q));
   float arc=texture2D(forks,q+.5).r;
   sky+=storm*mask*vec3(.53,.71,1.)*(.093+2.25*arc);
  }
  return sky;
 }
`
