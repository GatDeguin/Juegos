import * as T from 'three'
import {sunlight} from './skylight.mjs'

// Linear filtering on R16F works without the optional float filtering extension.
// Both light shafts and surface irradiance sample this fixed, world-space map.
export function bakeSun(pieces){
 const {width,height,depth}=sunlight(pieces)
 const data=new Uint16Array(depth.length)
 for(let k=0;k<data.length;k++)data[k]=T.DataUtils.toHalfFloat(depth[k])
 const map=new T.DataTexture(data,width,height,T.RedFormat,T.HalfFloatType)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
export const lightField=`
 uniform sampler2D sunField;
 vec3 solar(vec3 p){
  float h=(p.y-.36*p.z+147.)/(1.+.36*36./65.);
  return vec3((vec2(p.x,-p.z)-vec2(-66.,36.)/65.*h+vec2(320.5,144.5))/vec2(640.,4096.),h);
 }
 float insolation(vec3 p){
  vec3 q=solar(p);
  vec2 texel=vec2(1./640.,1./4096.);
  vec2 dx=texel*vec2(.78,.39),dy=texel*vec2(-.39,.78);
  vec4 blockers=vec4(texture2D(sunField,q.xy+dx).r,texture2D(sunField,q.xy-dx).r,
                     texture2D(sunField,q.xy+dy).r,texture2D(sunField,q.xy-dy).r);
  float lit=dot(smoothstep(vec4(-2.7),vec4(.35),q.z-blockers),vec4(.25));
  return mix(lit,1.,smoothstep(3500.,3740.,-p.z));
 }
`

// Integrate only the illuminated part of the eye ray. The fixed sample pattern
// keeps a paused frame, a replay and a recording consistent. Alpha stores the
// ray endpoint so the full resolution pass can reject foreground leakage.
export function sunMist(uniforms,vertexShader){
 return new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,
  fragmentShader:lightField+`
   uniform mat4 eyeToWorld;
   uniform vec4 optics;
   uniform sampler2D distanceMap;
   varying vec2 tc;
   void main(){
    float raw=texture2D(distanceMap,tc).r;
    float z=optics.z/(1.-raw*(1.-optics.z/optics.w));
    vec3 view=mat3(eyeToWorld)*vec3((2.*tc-1.)/optics.xy,-1.);
    vec3 eye=eyeToWorld[3].xyz;
    vec3 ray=normalize(view);
    float farPoint=min(z*length(view),136.);
    vec3 origin=solar(eye);
    vec3 travel=solar(eye+ray*farPoint)-origin;
    float light=0.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    for(int i=0;i<18;i++){
     float u=(float(i)+jitter)/18.;
     vec3 q=origin+travel*u;
     float height=texture2D(sunField,q.xy).r;
     light+=smoothstep(-1.6,1.6,q.z-height)*(1.-.64*u);
    }
    float cosine=max(0.,dot(ray,normalize(vec3(-66.,65.,-36.))));
    float phase=.57+cosine*cosine*(1.+3.4*cosine*cosine);
    float amount=(1.-exp(-farPoint*.012))*(1.-smoothstep(3420.,3710.,-eye.z));
    vec3 radiance=vec3(1.,.575,.265)*light*(.013*phase);
    gl_FragColor=vec4(radiance*amount,min(z,136.));
   }`
 })
}
