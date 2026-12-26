import * as T from 'three'
import {rocks,centre,river} from './course.mjs'

// World-space secondary rays. The mirror pass captures the visible scenery
// with its real perspective depth. Small submerged solids use closed-form
// intersections as well, including surfaces behind the first depth layer.
export function rayScene(U,target){
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 U.mirrorDepth={value:target.depthTexture}
 U.rayMode={value:0}
 U.rayRock={value:Array.from({length:4},()=>new T.Vector4())}
 U.rockHeight={value:new T.Vector4()}
 U.rayBuoy={value:[new T.Vector4(),new T.Vector4()]}
 return (f,enabled)=>{
  U.rayMode.value=enabled?1:0
  if(!enabled)return
  let i=0
  for(let k=Math.max(0,f.rock-1);k<rocks.length&&i<4;k++){
   const r=rocks[k]
   if(r.s<f.s-4)continue
   if(r.s>f.s+56)break
   U.rayRock.value[i].set(centre(r.s)+r.u,river(r.s)-.035,-r.s,r.r*.93)
   U.rockHeight.value.setComponent(i++,r.h*.9)
  }
  while(i<4)U.rayRock.value[i++].w=0
 }
}

export const rays=`
 uniform mat4 reflection;
 uniform sampler2D mirrorDepth;
 uniform vec4 rayRock[4],rockHeight,rayBuoy[2];
 uniform float rayMode;
 // Receiver-space ellipsoid intersection, in metres along a unit ray.
 float nearHit(vec3 origin,vec3 dir,vec3 center,vec3 radius){
  vec3 p=(origin-center)/radius,v=dir/radius;
  float a=dot(v,v),b=dot(p,v),c=dot(p,p)-1.;
  float h=b*b-a*c;
  if(h<=0.||b>=0.)return 100.;
  return max(.002,(-b-sqrt(h))/a);
 }
 // A coarse march followed by bisection against the reflected scene.
 // Perspective clip W gives linear depth. Skip sky and reject disocclusions.
 vec3 traceScene(vec3 p,vec3 d,vec3 fallback){
  vec4 start=reflection*vec4(p,1.);
  vec4 stepRay=reflection*vec4(d,0.);
  float lo=.018,hi=.22;
  for(int j=0;j<14;j++){
   vec4 hit=start+hi*stepRay;
   vec2 uv=.5+.5*hit.xy/hit.w;
   if(hit.w<=.042||any(greaterThan(abs(uv-.5),vec2(.497))))break;
   float z=textureLod(mirrorDepth,uv,0.).r;
   if(hit.z>=(2.*z-1.)*hit.w&&z<.999995){
    if(j==0)return fallback;
    for(int k=0;k<5;k++){
     float mid=(lo+hi)*.5;
     vec4 test=start+mid*stepRay;
     vec2 q=.5+.5*test.xy/test.w;
     float sz=textureLod(mirrorDepth,q,0.).r;
     if(test.z>=(2.*sz-1.)*test.w)hi=mid;
     else lo=mid;
    }
    hit=start+hi*stepRay;
    uv=.5+.5*hit.xy/hit.w;
    z=textureLod(mirrorDepth,uv,0.).r;
    float sceneZ=27.72/(660.-z*659.958);
    float valid=(1.-smoothstep(.14,.84,abs(sceneZ-hit.w)/(1.+hi*.14)));
    valid*=1.-smoothstep(.423,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
    return mix(fallback,pow(textureLod(mirror,uv,0.).rgb,vec3(.454545)),valid);
   }
   lo=hi;hi=hi*1.53+.12;
  }
  return fallback;
 }
 void localRays(vec3 p,vec3 reflectedDir,vec3 transmittedDir,inout vec3 reflectionColor,
   inout vec3 bedColor,inout float distanceToBed,inout float shadow){
  float closest=100.;
  for(int i=0;i<4;i++){
   vec4 obj=rayRock[i];
   if(obj.w<.01)break;
   vec3 diff=p-obj.xyz;
   if(dot(diff,diff)>144.)continue;
   vec3 radius=vec3(obj.w,rockHeight[i],obj.w);
   float t=nearHit(p,transmittedDir,obj.xyz,radius);
   if(t<distanceToBed){
    vec3 contact=p+transmittedDir*t;
    vec3 normal=normalize((contact-obj.xyz)/(radius*radius));
    float grit=textureLod(grain,contact.xz*.39+contact.y*.26,1.).r;
    bedColor=vec3(.17,.243,.225)*(.56+grit)*(.55+.66*max(dot(normal,sunlight),0.));
    distanceToBed=t;
   }
   float shade=nearHit(p+sunlight*.035,sunlight,obj.xyz,radius);
   shadow*=mix(.31,1.,smoothstep(0.,3.2,shade));
  }
  for(int j=0;j<2;j++){
   vec4 b=rayBuoy[j];
   vec3 diff=p-b.xyz;
   if(dot(diff,diff)>130.||b.w<.5)continue;
   vec3 size=vec3(.299,.456,.299)*b.w;
   float tr=nearHit(p,reflectedDir,b.xyz,size);
   float td=nearHit(p,transmittedDir,b.xyz,size);
   if(tr<closest){
    vec3 at=diff+tr*reflectedDir;
    vec3 normal=normalize(at/(size*size));
    float band=smoothstep(.03,.049,abs(at.y/b.w-.16));
    reflectionColor=mix(vec3(.079),vec3(.97,.81,.18),band)*(.54+.52*max(0.,dot(normal,sunlight)));
    closest=tr;
   }
   if(td<distanceToBed){
    distanceToBed=td;
    bedColor=vec3(.83,.62,.086)*(.65+.35*max(0.,1.-td));
   }
   shadow*=mix(.38,1.,smoothstep(0.,.74*b.w,nearHit(p,sunlight,b.xyz,size)));
  }
 }
`
