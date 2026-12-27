import {moonlight} from './luna.js'
import * as T from 'three'
import {sunlight} from './skylight.mjs'
import {path,clamp} from './flight.mjs'

// Linear filtering on R16F works without the optional float filtering extension.
// Both light shafts and surface irradiance sample this fixed, world-space map.
export function bakeSun(pieces,field){
 const {width,height,depth}=sunlight(pieces)
 field.bounce=irradiance(pieces,depth,width,height)
 const data=new Uint16Array(depth.length)
 for(let k=0;k<data.length;k++)data[k]=T.DataUtils.toHalfFloat(depth[k])
 const map=new T.DataTexture(data,width,height,T.RedFormat,T.HalfFloatType)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

// A line of diffuse probes down the canyon. Integrate projected triangle
// area, Lambert incidence and visibility from the same sun bake as the mist.
// The approximation is one bounce, without inter-probe visibility rays.
function irradiance(pieces,depth,width,height){
 const step=16,n=260
 const probes=Array.from({length:n},(_,i)=>({y:path(i*step),weight:0,color:new T.Color(0,0,0)}))
 const sun=new T.Vector3(-66,65,-36).normalize()
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),v=a.clone()
 for(const {m,start} of pieces){
  if(start>3690)continue
  const {index,attributes:{position}}=m.geometry
  const ice=m.material.defines?.GLACIER
  const albedo=new T.Color(...(ice?[.26,.76,.97]:start>2620?[.51,.245,.10]:[.44,.39,.37]))
  const radiance=new T.Color()
  // Decimate quadrature only, leave the shadow map at full resolution.
  for(let i=0;i<index.count;i+=21){
   a.fromBufferAttribute(position,index.getX(i))
   b.fromBufferAttribute(position,index.getX(i+1)).sub(a)
   c.fromBufferAttribute(position,index.getX(i+2)).sub(a)
   a.addScaledVector(b,1/3).addScaledVector(c,1/3)
   const s=-a.z,k=Math.round(s/step)
   if(k<0||k>=n||Math.abs(a.x)>84||Math.abs(a.y-probes[k].y)>77)continue
   b.cross(c)
   const area=b.length()*.5
   if(area<.00001)continue
   b.normalize()
   const h=(a.y+.36*s+147)/(1+.36*36/65)
   const x=Math.round(width*.5+a.x+h*66/65),z=Math.round(144+s-h*36/65)
   if(x<0||x>=width||z<0||z>=height)continue
   const light=clamp((h-depth[x+width*z]+1.9)*.51)
   for(let j=Math.max(k-2,0);j<=Math.min(k+2,n-1);j++){
    const probe=probes[j]
    v.set(-a.x,probe.y-a.y,s-j*step)
    const r2=v.lengthSq(),cos=b.dot(v.normalize())
    const solidAngle=area*Math.abs(cos)/(28+r2)
    const sunlit=Math.max(0,b.dot(sun)*Math.sign(cos))*light
    radiance.setRGB(.095+sunlit,.156+.69*sunlit,.28+.37*sunlit)
    probe.color.add(radiance.multiply(albedo).multiplyScalar(solidAngle))
    probe.weight+=solidAngle
   }
  }
 }
 const fallback=new T.Color(0x819dcd)
 for(const p of probes)p.color.multiplyScalar(1.7/Math.max(.25,p.weight)).lerp(fallback,.48)
 return (s,out)=>{
  const i=clamp(s/step,0,n-1),k=Math.floor(i)
  out.copy(probes[k].color).lerp(probes[Math.min(n-1,k+1)].color,i-k)
  out.lerp(fallback,clamp((s-3620)/120))
 }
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
 uniforms.moonlight=moonlight
 return new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,
  fragmentShader:lightField+`
   uniform bool moonlight;
   uniform mat4 eyeToWorld;
   uniform highp sampler3D vapour;
   uniform float airTime,baseHeight;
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
    float light=0.,trans=1.;
    float valley=1.-smoothstep(3470.,3830.,-eye.z);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    for(int i=0;i<18;i++){
     float u=(float(i)+jitter)/18.;
     vec3 q=origin+travel*u;
     float height=texture2D(sunField,q.xy).r;
     vec3 p=eye+ray*farPoint*u;
     float low=clamp(exp(-.052*(p.y-baseHeight-.31*(p.z-eye.z)+18.)),.04,1.4);
     float eddy=texture(vapour,(p-vec3(airTime*.94,0.,0.))*vec3(.005,.013,.006)).r;
     float density=low*smoothstep(.26,.76,eddy)*valley;
     float beam=smoothstep(-1.6,1.6,q.z-height);
     light+=trans*beam*(1.-.64*u)*(.86+.64*density);
     trans*=exp(-density*.0031*farPoint/18.);
    }
    float cosine=max(0.,dot(ray,normalize(vec3(-66.,65.,-36.))));
    float phase=.57+cosine*cosine*(1.+3.4*cosine*cosine);
    float amount=(1.-exp(-farPoint*.012))*(1.-smoothstep(3420.,3710.,-eye.z));
    vec3 radiance=vec3(1.,.575,.265)*light*(.013*phase);
    vec3 fog=(1.-trans)*vec3(.135,.268,.395);
    vec3 air=radiance*amount+fog;
    if(moonlight)air=vec3(.12,.24,.49)*dot(air,vec3(.31,.58,.11));
    gl_FragColor=vec4(air,min(z,136.));
   }`
 })
}
