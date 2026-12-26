import * as T from 'three'

// Tileable scalar density volume. Coarse octaves supply the cloud bodies,
// the last two octaves erode the sun-facing edges. No network textures.
export function densityVolume(){
 const n=64,data=new Float32Array(n**3)
 let seed=9127
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let stride=4;stride<=64;stride*=2){
   const noise=Float32Array.from({length:stride**3},()=>random()-.5)
   const mask=stride-1
   const at=(x,y,z)=>noise[(x&mask)+stride*((y&mask)+stride*(z&mask))]
   const curve=f=>f*f*(3-2*f),mix=(a,b,t)=>a+t*(b-a)
   const gain=.94*(4/stride)**.73
   for(let z=0;z<n;z++)for(let y=0;y<n;y++){
     const v=y*stride/n,w=z*stride/n,j=v|0,k=w|0
     const b=curve(v-j),c=curve(w-k)
     const line=x=>mix(mix(at(x,j,k),at(x,j+1,k),b),mix(at(x,j,k+1),at(x,j+1,k+1),b),c)
     for(let x=0;x<n;x++){
       const u=x*stride/n,i=u|0
       data[x+n*(y+n*z)]+=gain*mix(line(i),line(i+1),curve(u-i))
     }
   }
 }
 const bytes=Uint8Array.from(data,v=>Math.min(255,Math.max(0,128+250*v)))
 const tex=new T.Data3DTexture(bytes,n,n,n)
 tex.format=T.RedFormat
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Broad, single discharge with a soft decay. No strobing in a storm.
// The timeline is sampled from game time and never from the wall clock.
export function discharge(t,storm,reduced){
 if(!storm||reduced)return 0
 const age=(t+4.04)%9.9
 return age>.92?0:Math.pow(Math.sin(Math.PI*age/.92),2)*Math.exp(-age*.94)
}

// The same spherical optical-depth map drives sky, transmitted light and
// reflections. One pass for the entire hemisphere, even in portrait mode.
export function weather(renderer,lighting){
 const target=new T.WebGLRenderTarget(768,160,{depthBuffer:false})
 target.texture.name='BRAVA · Nubosidad'
 target.texture.wrapS=T.RepeatWrapping
 const volume=densityVolume()
 Object.assign(lighting,{cloudMap:{value:target.texture},vapour:{value:volume},
   gameTime:{value:0},discharge:{value:0},seaFog:{value:1}})
 const scene=new T.Scene(),cam=new T.Camera()
 const mat=new T.ShaderMaterial({
   uniforms:lighting,depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 q;
     void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
   varying vec2 q;
   uniform highp sampler3D vapour;
   uniform float gameTime,storm;
   float sampleCloud(vec3 p){
     vec3 st=p*vec3(.124,.199,.124)+vec3(.0053,.00065,-.002)*gameTime;
     float mass=texture(vapour,st).r;
     float wisps=texture(vapour,st*4.71+vec3(.61,.16,.7)).r;
     float y=(p.y-1.)/.66;
     float edge=smoothstep(.0,.24,y)*(1.-smoothstep(.43,1.,y));
     return smoothstep(.54-.19*storm,.83,mass+.47*(wisps-.5)-.2*(1.-edge))*edge;
   }
   void main(){
     if(q.y<.26){gl_FragColor=vec4(0.);return;}
     float az=(q.x-.5)*6.2831853;
     float elevation=q.y*q.y;
     vec3 d=vec3(sin(az)*cos(elevation),sin(elevation),-cos(az)*cos(elevation));
     vec3 toSun=normalize(vec3(-.3,.32,-1.));
     float lengthStep=.066/max(.072,d.y);
     float T=1.,scatter=0.,tower=0.;
     for(int i=0;i<10;i++){
       vec3 p=d*((1.+.066*(float(i)+.5))/max(.072,d.y));
       float rho=sampleCloud(p);
       if(rho<.009)continue;
       float trans=exp(-rho*lengthStep*(2.45+1.18*storm));
       float sun=exp(-2.66*sampleCloud(p+toSun*.27)-1.75*sampleCloud(p+toSun*.69));
       scatter+=T*(1.-trans)*sun;
       tower+=T*(1.-trans)*(p.y-1.)*1.51;
       T*=trans;
       if(T<.02)break;
     }
     gl_FragColor=vec4(1.-T,scatter,tower,1.);
   }`
 })
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 screen.frustumCulled=false;scene.add(screen)
 let stamp=-1,wind
 return (s,reduced,full,under)=>{
   lighting.discharge.value=discharge(s.t,s.wind,reduced)
   lighting.seaFog.value=under?0:1
   if(under)return
   const hz=full?24:12
   const next=Math.floor(s.t*hz)/hz
   if(next===stamp&&wind===s.wind)return
   stamp=next;wind=s.wind
   lighting.gameTime.value=stamp
   const previous=renderer.getRenderTarget()
   renderer.setRenderTarget(target)
   renderer.render(scene,cam)
   renderer.setRenderTarget(previous)
 }
}

export const atmosphere=`
 uniform sampler2D cloudMap;
 uniform float discharge;
 vec3 skyAir(vec3 d,float az,vec3 plate){
   float sunlit=pow(max(0.,dot(d,solar)),5.);
   float height=max(0.,d.y);
   float angle=asin(min(1.,height));
   vec3 cloud=texture2D(cloudMap,vec2(.5+az*.159154943,sqrt(angle))).rgb;
   float veil=smoothstep(.068,.173,height);
   // Horizon remains a surveyed panorama. Above it the sky changes with
   // elevation, forward scattering, cloud extinction and the weather.
   vec3 zenith=mix(vec3(.083,.245,.5),vec3(.035,.096,.173),storm);
   vec3 horizon=mix(vec3(1.,.57,.295),vec3(.51,.665,.77),storm);
   vec3 air=mix(zenith,horizon,exp(-4.62*height));
   air+=vec3(.187,.087,.036)*sunlit*(1.-storm);
   vec3 base=mix(plate,air,veil*(.28+.27*storm));
   float lighting=cloud.g/max(.013,cloud.r);
   float top=cloud.b/max(.013,cloud.r);
   vec3 dark=mix(vec3(.23,.26,.40),vec3(.055,.113,.177),storm);
   vec3 lit=mix(vec3(1.11,.723,.452),vec3(.57,.717,.836),storm);
   vec3 mass=mix(dark,lit,clamp(.095+.84*lighting+.22*top,0.,1.));
   mass+=vec3(.61,.246,.091)*sunlit*lighting*(1.-storm);
   vec3 result=mix(base,mass,veil*cloud.r*(.69+.3*storm));
   result+=vec3(.28,.438,.565)*discharge*exp(-9.*abs(az+.32))*veil*(.34+.66*cloud.r);
   return result;
 }`

// Successive octaves move the trunk and the split channels together.
export const forkLight=`
 float boltNoise(float y){
   float i=floor(y);
   vec2 h=fract(sin(vec2(i,i+1.)*31.179+6.7)*1179.24);
   return mix(h.x,h.y,fract(y))-.5;
 }
 float lightning(float az,float y){
   if(discharge<.001||abs(az+.32)>.26||y<.006||y>.337)return 0.;
   float x=az+.297+.205*(y-.12);
   float f=14.,a=.068;
   for(int i=0;i<6;i++){
     x+=a*boltNoise(y*f);
     f*=2.17;a*=.56;
   }
   float fork=.64*max(0.,.221-y);
   float branch=abs(x+fork+.021*boltNoise(97.*y));
   float twig=abs(x-.51*max(0.,.139-y)+.012*boltNoise(71.*y));
   float root=abs(x);
   float spark=exp(-root*768.)+.32*exp(-root*99.);
   spark+=.44*exp(-branch*774.)*smoothstep(.07,.145,y)*(1.-smoothstep(.19,.24,y));
   spark+=.31*exp(-twig*870.)*smoothstep(.059,.104,y)*(1.-smoothstep(.108,.14,y));
   return discharge*spark*smoothstep(.006,.028,y)*(1.-smoothstep(.205,.327,y));
 }`
