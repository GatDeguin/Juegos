import * as T from 'three'

// Trace short secondary rays against the current camera depth. Coordinates
// stay in view-space metres until each sample is projected. The remaining
// scene lighting (sky probes, shadow maps) provides the off-screen fallback.
export function bouncePass(input,vertexShader){
 const sun={value:new T.Vector3()},shift={value:new T.Vector2()}
 const material=new T.ShaderMaterial({
  uniforms:{image:input.image,distanceMap:input.distanceMap,pixel:input.pixel,optics:input.optics,sun,shift},
  vertexShader,depthTest:false,depthWrite:false,
  fragmentShader:`
   uniform sampler2D image,distanceMap;
   uniform vec2 pixel,shift;
   uniform vec4 optics;
   uniform vec3 sun,up;
   varying vec2 tc;
   float depthAt(vec2 p){
    float raw=textureLod(distanceMap,p,0.).r;
    return optics.z/(1.-raw*(1.-optics.z/optics.w));
   }
   vec3 unproject(vec2 p,float z){
    return vec3((p*2.-1.+shift)/optics.xy,-1.)*z;
   }
   // Select the neighbour on the same surface on each axis. A central
   // difference across a silhouette would turn the normal into the wall.
   vec3 tangentAt(vec2 uv,vec2 d,vec3 p){
    vec3 a=p-unproject(uv-d,depthAt(uv-d));
    vec3 b=unproject(uv+d,depthAt(uv+d))-p;
    return abs(a.z)<abs(b.z)?a:b;
   }
   vec3 castRay(vec3 p,vec3 dir,float reach,float jitter,float epsilon){
    float prev=0.;
    for(int i=0;i<9;i++){
     float u=(float(i)+.65+.66*jitter)/9.;
     float d=reach*u*u;
     vec3 q=p+d*dir;
     if(-q.z<optics.z)break;
     vec2 uv=.5+.5*(optics.xy*q.xy/(-q.z)-shift);
     vec2 margin=min(uv,1.-uv);
     float border=min(margin.x,margin.y);
     if(border<=.0)break;
     float delta=-q.z-depthAt(uv);
     // Finite thickness rejects the unrelated foreground when a ray
     // crosses an edge. A miss never stretches the last screen texel.
     float shell=epsilon*2.+(d-prev)*(.74+.52*abs(dir.z));
     if(delta>epsilon*.16&&delta<shell){
      float confidence=smoothstep(0.,.038,border)*(1.-smoothstep(.57,1.,delta/shell));
      return vec3(uv,confidence*(1.-smoothstep(.19,1.,u)));
     }
     prev=d;
    }
    return vec3(0.);
   }
   void main(){
    // Address the same source texel on all drivers, including odd sizes.
    vec2 uv=(floor(tc/pixel-.25)+.5)*pixel;
    float z=depthAt(uv);
    if(z>125.){gl_FragColor=vec4(1.,1.,1.,126.);return;}
    vec3 p=unproject(uv,z);
    vec3 n=normalize(cross(tangentAt(uv,vec2(pixel.x,0.),p),tangentAt(uv,vec2(0.,pixel.y),p)));
    vec3 axis=abs(n.z)<.96?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec3 a=normalize(cross(axis,n)),b=cross(n,a);
    float eps=max(.0014,1.72*z*pixel.y/optics.y);
    p+=eps*n;
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    float radius=min(14.,z*.56);
    float ao=0.;
    vec3 incoming=vec3(0.);
    // Four cosine-weighted directions. Keep the pattern fixed across
    // frames so opening a replay at a given tick reproduces the result.
    for(int i=0;i<4;i++){
     float u=(float(i)+.52)*.25;
     float theta=6.283185*(noise+.618034*float(i));
     vec3 dir=(cos(theta)*a+sin(theta)*b)*sqrt(u)+n*sqrt(1.-u);
     vec3 hit=castRay(p,dir,radius,fract(noise+u),eps);
     if(hit.z>0.){
      vec3 radiance=textureLod(image,hit.xy,0.).rgb;
      incoming+=min(radiance,vec3(1.4))*hit.z;
      ao+=hit.z;
     }
    }
    float facing=dot(n,sun);
    float shade=0.;
    if(facing>.0){
     vec3 hit=castRay(p,sun,radius*.84,noise,eps);
     shade=hit.z*smoothstep(.0,.45,facing);
    }
    vec3 albedo=max(textureLod(image,uv,0.).rgb,vec3(0.));
    // Estimate the local diffuse response from linear HDR. Bound the
    // contribution of bright snow bouncing onto a dark suit or cliff.
    vec3 bounce=.38*incoming/(.28+sqrt(albedo));
    float occlusion=ao*.164;
    vec3 factor=vec3(1.-occlusion)+min(bounce,vec3(.58));
    factor*=1.-vec3(.49,.4,.28)*shade;
    gl_FragColor=vec4(mix(factor,vec3(1.),smoothstep(68.,125.,z)),z);
   }
  `
 })
 return {material,orient(cam){
  sun.value.set(-66,65,-36).transformDirection(cam.matrixWorldInverse)
  const m=cam.projectionMatrix.elements
  shift.value.set(m[8],m[9])
 }}
}

// Resolve a half-resolution ray field with a depth-aware spatial filter.
// No history or reprojection ghosts on the hands, lines or camera cuts.
export const rayResolve=`
 uniform highp sampler2D rayLight;
 uniform bool traceEnabled;
 vec3 secondaryLight(float z){
  if(!traceEnabled||z>=125.)return vec3(1.);
  vec3 sum=vec3(0.);
  float total=.0;
  ivec2 size=textureSize(rayLight,0);
  vec2 samplePos=tc*vec2(size)-.5;
  ivec2 base=ivec2(floor(samplePos));
  // Fetch depth before interpolation, or an edge texel can carry the
  // foreground hand's illumination across many metres of empty space.
  for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
   ivec2 coord=clamp(base+ivec2(x,y),ivec2(0),size-1);
   vec2 off=vec2(coord)-samplePos;
   vec4 hit=texelFetch(rayLight,coord,0);
   float d=(hit.w-z)/max(.009,z*.04);
   float w=max(0.,1.-.23*dot(off,off))/(1.+d*d*4.);
   sum+=hit.rgb*w;
   total+=w;
  }
  return mix(vec3(1.),sum/max(total,.0001),smoothstep(.04,.56,total));
 }
`
