import {intersections} from './intersections.js'

const camera=`
varying vec2 st;
uniform sampler2D distances,surfaces;
uniform vec2 lens,clip;
uniform mat4 eyeWorld;
float viewDepth(vec2 p){
 float z=textureLod(distances,p,0.).r;
 return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
}
vec3 sight(vec2 p){return vec3((p*2.-1.)*lens,-1.);}
`
export const trace=camera+intersections+`
uniform sampler2D sky;
uniform vec3 sunDir,sunColor,ambient,source;
uniform vec2 heading;
uniform float arcPower;
uniform vec3 arcPos;
uniform bool hasSuit,nearBay;
uniform int visorSamples;
uniform float closeFocus;
vec3 heavens(vec3 d,float rough){
 // Rotate the outgoing ray into the planet's frame for the HDR sky lookup.
 d.xz=mat2(heading.x,heading.y,-heading.y,heading.x)*d.xz;
 vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.))*2.)*.1591549431+.5;
 return textureLod(sky,uv,clamp(rough*6.5-.44,0.,4.9)).rgb;
}
vec3 shade(float t,vec3 n,vec3 albedo,vec3 d,vec3 o,bool visor){
 n=normalize(n);
 float key=max(0.,dot(n,sunDir));
 if(visor&&key>.0&&t>1.){
  Hit shadeRay=emptyHit(148.);
  if(walk(o+d*t+n*.006,sunDir,station,true,shadeRay))key*=.044;
 }
 vec3 illumination=ambient*(.77-.28*n.y)+sunColor*(key*.31831);
 vec3 color=albedo*illumination;
 if(albedo.x<0.){
  // A second environment bounce in the helmet's gold visor.
  vec3 r=reflect(d,n);
  float edge=pow(max(0.,1.+dot(n,d)),3.);
  color=(heavens(r,.08)+.13*illumination)*vec3(1.,.48,.086)+vec3(.07,.045,.015)+edge*vec3(.47,.46,.36);
 }else if(max(albedo.x,max(albedo.y,albedo.z))>1.01){
  color=albedo*2.1;
 }
 return color;
}
void main(){
 vec4 surf=textureLod(surfaces,st,0.);
 gl_FragColor=vec4(0.);
 if(surf.w<.99||dot(surf.xyz,surf.xyz)<.83)return;
 float z=viewDepth(st);
 if(z>clip.y*.95)return;
 float kind=floor(surf.w);
 float rough=fract(surf.w);
 vec3 dir=mat3(eyeWorld)*sight(st);
 vec3 normal=normalize(mat3(eyeWorld)*surf.xyz);
 vec3 p=eyeWorld[3].xyz+dir*z;
 vec3 o=p+normal*clamp(z*.00065,.0013,.04);
 // Rotate a fixed square of four subpixel rays across the gold visor.
 // Offset the shading normal, not the BVH. Its curvature magnifies even
 // a fraction of a pixel over the distance to the solar wings.
 int count=kind==5.?visorSamples:1;
 // When the reflected ISS already covers hundreds of pixels, two
 // samples resolve its truss while keeping cost bounded at full zoom.
 if(z<closeFocus)count=min(2,count);
 vec3 indirect=vec3(0.),d=vec3(0.);
 vec2 delta=vec2(.375,.125)/vec2(textureSize(surfaces,0));
 Hit hit;
 for(int i=0;i<4;i++){
  if(i>=count)break;
  vec3 n=normal;
  if(count>1){
   vec4 m=textureLod(surfaces,st+delta,0.);
   if(m.w>=5.&&dot(m.xyz,surf.xyz)>.93)n=normalize(mat3(eyeWorld)*m.xyz);
   delta=count==2?-delta:vec2(-delta.y*lens.y/lens.x,delta.x*lens.x/lens.y);
  }
  d=reflect(normalize(dir),n);
  hit=emptyHit(195.);
  if(hasSuit){
   if(walk((worldSuit*vec4(o,1.)).xyz,mat3(worldSuit)*d,astronaut,false,hit)){
    hit.normal=mat3(suitWorld)*hit.normal;
   }
   articulated(o,d,false,hit);
  }
  if(structure.y>structure.x)walk(o,d,structure,false,hit);
  walk(o,d,station,false,hit);
  if(hit.face!=-1)indirect+=shade(hit.t,hit.normal,baseColor(hit),d,o,kind==5.);
  else indirect+=heavens(d,rough);
 }
 indirect/=float(count);
 float visibility=1.;
 if(nearBay){
  vec3 l=source-o;
  float reach=length(l);
  if(reach<1.72&&dot(normal,l)>0.){
   Hit blocker=emptyHit(reach);
   vec3 dirL=l/reach;
   if(articulated(o,dirL,true,blocker)||walk(o,dirL,structure,true,blocker))visibility=.34;
  }
  if(arcPower>0.){
   vec3 q=arcPos-o;
   float onRay=dot(q,d);
   if(onRay>0.&&onRay<hit.t){
    float l2=dot(q-d*onRay,q-d*onRay);
    indirect+=vec3(.31,.75,1.)*(arcPower/(l2+.0003))*exp(-l2*19.);
   }
  }
 }
 gl_FragColor=vec4(min(indirect,vec3(7.)),visibility);
}
`

// Diffuse a reflection over the angular footprint of a rough surface.
// Two passes keep the work proportional to the radius rather than its area.
export const diffuse=camera+`
uniform sampler2D radiance;
uniform vec2 axis;
void main(){
 vec4 center=textureLod(radiance,st,0.);
 gl_FragColor=center;
 if(center.w==0.)return;
 vec4 s=textureLod(surfaces,st,0.);
 float kind=floor(s.w),rough=fract(s.w);
 if(kind==5.){
  // Small optical spread across the transparent outer shield. Gating
  // by hit weight keeps the bright helmet trim out of the visor.
  vec4 lo=textureLod(radiance,st-axis,0.),hi=textureLod(radiance,st+axis,0.);
  gl_FragColor=center+.117*((lo-center)*lo.a+(hi-center)*hi.a);
  return;
 }
 float width=kind==4.?.84:clamp(rough*3.0,.61,1.36);
 vec4 sum=center;
 float total=1.;
 for(int i=-3;i<=3;i++){
  if(i==0)continue;
  vec2 uv=st+axis*float(i)*width;
  vec4 h=textureLod(radiance,uv,0.);
  vec4 r=textureLod(surfaces,uv,0.);
  float w=exp(-float(i*i)*.21)*smoothstep(.62,.992,dot(r.xyz,s.xyz));
  w*=smoothstep(.01,.32,h.a)*(1.-step(.5,abs(floor(r.w)-kind)));
  total+=w;sum+=w*h;
 }
 gl_FragColor=sum/total;
}
`

// Reconstruct glossy radiance separately from the primary image. Discard
// neighbouring samples on opposite sides of a silhouette or material seam.
export const combine=camera+`
uniform sampler2D incoming,frame;
uniform vec2 rayStep;
vec4 filterRay(vec3 n,float z,float kind,float rough){
 vec2 r=st/rayStep-.5;
 vec2 lo=floor(r),f=fract(r);
 vec4 sum=vec4(0.);
 float total=0.;
 for(int j=0;j<2;j++)for(int i=0;i<2;i++){
  vec2 uv=(lo+vec2(i,j)+.5)*rayStep;
  vec4 s=textureLod(surfaces,uv,0.);
  vec4 h=textureLod(incoming,uv,0.);
  vec2 a=1.-abs(f-vec2(i,j));
  float w=a.x*a.y;
  w*=smoothstep(.65,.978,dot(s.xyz,n));
  w*=1.-smoothstep(.008,.07,abs(viewDepth(uv)/z-1.));
  w*=step(.01,h.w)*(1.-step(.5,abs(floor(s.w)-kind)));
  sum+=w*h;total+=w;
 }
 return total>.006?sum/total:vec4(0.,0.,0.,1.);
}
void main(){
 vec3 base=texture2D(frame,st).rgb;
 vec4 s=texture2D(surfaces,st);
 if(s.w<.99||dot(s.xyz,s.xyz)<.83){gl_FragColor=vec4(base,1.);return;}
 float kind=floor(s.w),rough=fract(s.w);
 vec3 n=normalize(s.xyz);
 float f=pow(1.-clamp(dot(n,normalize(-sight(st))),0.,1.),4.);
 vec4 radiance=filterRay(n,viewDepth(st),kind,rough);
 vec3 fresnel=vec3(.29)*(1.-.85*rough)+vec3(.41)*f;
 float keep=.82;
 if(kind==2.){
  vec3 tint=base/max(.025,max(max(base.r,base.g),base.b));
  fresnel=mix(vec3(1.),tint,.68)*(.63-.44*rough)+.38*f;
  keep=.65;
 }else if(kind==3.){
  fresnel=vec3(.24,.44,.76)*(.95-rough)+.41*f;
  keep=.96;
 }else if(kind==4.){
  fresnel=vec3(.073,.081,.096)+.19*f;
  radiance.rgb=radiance.rgb/(1.+.73*radiance.rgb);
  keep=.89;
 }else if(kind==5.){
  float rim=smoothstep(.001,.53,f);
  fresnel=mix(vec3(.96,.611,.298),vec3(.74,.82,.94),rim);
  vec3 secondary=textureLod(incoming,st+rayStep*vec2(1.7,-1.44),0.).rgb;
  radiance.rgb=mix(radiance.rgb,secondary,.038+.056*rim);
  radiance.rgb+=vec3(.026,.012,.004)*smoothstep(-.76,.63,n.y)+vec3(.026,.061,.122)*rim;
  keep=.102;
 }
 vec3 hdr=base*keep*mix(.24,1.,radiance.a)+radiance.rgb*fresnel;
 gl_FragColor=vec4(hdr,1.);
}
`
