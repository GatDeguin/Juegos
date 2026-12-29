// Render HDR: oclusión y rebote de luz en pantalla, rayos volumétricos con el
// mapa de sombras, niebla baja, exposición automática, foco y corrección de color.
import * as T from 'three'
import {st} from './estado.mjs'

const VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const COMMON=`varying vec2 vUv;
vec3 viewAt(sampler2D d,mat4 inv,vec2 uv){vec4 p=inv*vec4(uv*2.-1.,textureLod(d,uv,0.).x*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// Una normal degenerada en una hebra no debe contaminar todo el radio
// del rebote y el bloom. Rechazarla antes de la primera convolución.
vec3 irradianceAt(sampler2D t,vec2 uv){
 vec3 c=textureLod(t,uv,0.).rgb;
 return any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,200.);
}
`
const pass=(uniforms,fragmentShader,defines={})=>new T.ShaderMaterial({uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,v])=>[k,{value:v}])),vertexShader:VERT,fragmentShader,defines,depthTest:false,depthWrite:false})

const GI=`uniform sampler2D tDepth,tColor;uniform mat4 uProj,uInv;uniform vec2 uRes;uniform float uTime;${COMMON}
void main(){
 float z=texture(tDepth,vUv).x; if(z>=.99999){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec3 P=viewAt(tDepth,uInv,vUv);vec2 px=1./uRes;
 vec3 r=viewAt(tDepth,uInv,vUv+vec2(px.x,0.)),l=viewAt(tDepth,uInv,vUv-vec2(px.x,0.)),u=viewAt(tDepth,uInv,vUv+vec2(0.,px.y)),d=viewAt(tDepth,uInv,vUv-vec2(0.,px.y));
 vec3 dx=abs(r.z-P.z)<abs(l.z-P.z)?r-P:P-l,dy=abs(u.z-P.z)<abs(d.z-P.z)?u-P:P-d;vec3 N=normalize(cross(dx,dy));
 float rad=clamp(-P.z*.11,.35,3.2),pr=clamp(rad*uProj[1][1]/-P.z*.5,.006,.16),a0=ign(gl_FragCoord.xy)*6.2832,ao=0.;vec3 gi=vec3(0.);
 for(int i=0;i<NS;i++){
  float f=(float(i)+.5)/float(NS),a=a0+float(i)*2.39996;vec2 o=vec2(cos(a)*uRes.y/uRes.x,sin(a))*pr*f*mix(f,1.,.35);vec2 uv=vUv+o;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)continue;
  vec3 S=viewAt(tDepth,uInv,uv)-P;float q=dot(S,S),n=dot(S,N)-.012*rad,w=max(0.,1.-q/(rad*rad));
  float k=max(n,0.)/(q+.0015*rad)*w;
  float contact=1.-smoothstep(.0,.042,q);
  ao+=min(k,2.4)*(1.+.36*contact);
  // No derramar el color de las zonas especulares sobre las suelas.
  vec3 incoming=irradianceAt(tColor,uv);
  gi+=incoming/(1.+.22*max(incoming.r,max(incoming.g,incoming.b)))*min(k*.55,1.)*w;
 }
 ao=max(0.,1.-ao*1.15/float(NS)*rad*.9/max(rad,.5));
 gl_FragColor=vec4(gi*2.2/float(NS),ao);
}`
const BLUR=`uniform sampler2D tMap,tDepth;uniform vec2 uDir,uRes;uniform float uNear,uFar;${COMMON}
float ld(vec2 uv){float z=textureLod(tDepth,uv,0.).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
void main(){float d0=ld(vUv);vec4 s=vec4(0.);float w=0.;
 for(int i=-3;i<=3;i++){vec2 uv=vUv+uDir*float(i)*1.35/uRes;float d=ld(uv),k=exp(-float(i*i)/7.)*exp(-abs(d-d0)/(.035*d0+.02)*2.);s+=texture(tMap,uv)*k;w+=k;}
 gl_FragColor=s/w;}`
// Proyectar dos escalas de cobertura sobre el relieve siguiendo los
// rayos del sol. Compartir el campo entre las superficies y la bruma.
const CLOUDS=`
uniform vec2 uCloud;
float cloudAt(vec3 p){
 vec2 q=p.xz-p.y*uSun.xz/max(.24,uSun.y)+vec2(1.,.64)*uCloud.x;
 vec2 base=textureLod(uNoise,q/395.,1.).rg;
 float detail=textureLod(uNoise,q/157.+base*.08,1.).r;
 float cover=dot(base,vec2(.55,.28))+.17*detail;
 return smoothstep(.48,.625,cover+.12*(uCloud.y-.36));
}`
const VOL=`uniform highp sampler2DShadow tShadow;uniform sampler2D tDepth,uHeight,uNoise;uniform mat4 uInv,uCam,uShadowM;uniform vec3 uEye,uSun,uSunC,uSky;uniform vec2 uRes;uniform float uTime,uShafts,uMist,uTop,uAuto;uniform vec2 uWind;${COMMON}${CLOUDS}
float hAt(vec2 p){return textureLod(uHeight,(p+320.5)/641.,0.).r;}
void main(){
 vec3 V=viewAt(tDepth,uInv,vUv),D=mat3(uCam)*V;float L=length(D);D/=L;float far=min(L,FAR),j=ign(gl_FragCoord.xy);
 float mu=dot(D,uSun),g=.76,ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.0796,g2=.35,ph2=(1.-g2*g2)/pow(1.+g2*g2-2.*g2*mu,1.5)*.0796;
 // Low sun can turn the entire fairway white. Compress just the forward
 // scattering peak, leaving the sky and direct light on the ground alone.
 ph/=1.+uAuto*3.7*ph;
 vec3 acc=vec3(0.);float T=1.,prev=0.,shade=0.;
 for(int i=0;i<STEPS;i++){
  float f=(float(i)+1.)/float(STEPS),end=far*f*mix(f,1.,.3);
  float dt=end-prev,t=mix(prev,end,j);prev=end;vec3 p=uEye+D*t;
  float gnd=hAt(p.xz),up=p.y-gnd;
  float lit=1.;vec4 sc=uShadowM*vec4(p,1.);sc.xyz/=sc.w;
  if(all(greaterThan(sc.xyz,vec3(0.)))&&all(lessThan(sc.xyz,vec3(1.))))lit=textureLod(tShadow,vec3(sc.xy,sc.z-.0006),0.);
  if(i%4==0)shade=cloudAt(p);
  lit*=1.-.66*shade;
  float sm=uShafts*.00085*exp(-max(up,0.)*.026);
  float m=0.;
  if(uMist>0.){vec2 q=p.xz+uWind*uTime*.25;float n=textureLod(uNoise,q/74.+p.y*.013,0.).r*.65+textureLod(uNoise,q/21.-p.y*.03,0.).g*.35;
   m=uMist*.024*exp(-max(up,0.)/uTop)*smoothstep(.36+.095*uAuto,.68,n)*smoothstep(1.+uAuto*10.,9.+uAuto*31.,t);}
  float s=sm+m;vec3 in_=uSunC*lit*(sm*ph*2.6+m*(ph*.55+ph2*.5))+uSky*m*.32;
  // Integración exacta de la extinción en cada segmento. La componente
  // uniforme de la atmósfera ya se atenúa en MIX.
  float tr=exp(-m*dt);acc+=T*in_*(m>.00001?(1.-tr)/m:dt);T*=tr;
 }
 gl_FragColor=vec4(acc,T);
}`
const MIX=`uniform sampler2D tColor,tDepth,tGI,tVol,uNoise;uniform mat4 uInv,uCam;uniform vec3 uEye,uFogC,uSunFogC,uSun;uniform vec2 uHalf;uniform float uDens,uFall,uAuto,uAO,uGI,uExp,uNear,uFar,uDebug;${COMMON}${CLOUDS}
float ld(vec2 uv){float z=textureLod(tDepth,uv,0.).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
vec4 up(sampler2D t,float d0){vec2 b=(floor(vUv*uHalf-.5)+.5)/uHalf;vec4 s=vec4(0.);float w=0.;
 for(int i=0;i<4;i++){vec2 uv=b+vec2(i&1,i>>1)/uHalf;vec2 f=1.-abs(vUv-uv)*uHalf;float k=max(f.x*f.y,.01)/(.02+abs(ld(uv)-d0)/d0);s+=texture(t,uv)*k;w+=k;}return s/w;}
void main(){
 vec3 c=irradianceAt(tColor,vUv);float z=texture(tDepth,vUv).x,d0=ld(vUv);
 vec3 V=viewAt(tDepth,uInv,vUv),D=mat3(uCam)*V;float L=length(D);D/=L;
 if(z<.99999){
  vec4 g=up(tGI,d0);float ao=mix(1.,g.a,uAO);float lum=dot(c,vec3(.2126,.7152,.0722));
  vec3 al=clamp(c/(lum+.02)*.28,0.,.7);
  // Oclusión con tinte: los rincones conservan el color del material.
  c*=mix(vec3(ao),pow(vec3(ao),1.-.45*al),.7);c+=g.rgb*al*uGI;
 }
 // La geometría distante conserva bruma aun fuera del alcance del pase de oclusión.
 if(z<1.){
  // El sol directo es cálido. Bajo las nubes queda más luz del cielo.
  // Conservar las altas luces de emisores y el brillo de la pelota.
  float shade=cloudAt(uEye+D*L);
  float weight=(1.-smoothstep(800.,1700.,L))*(1.-smoothstep(4.,14.,max(c.r,max(c.g,c.b))));
  vec3 daylight=mix(vec3(1.17,1.115,1.04),vec3(.55,.66,.83),shade);
  c*=mix(vec3(1.),daylight,weight);
  float dy=D.y*L,it=abs(dy)>.01?(1.-exp(-uFall*dy))/(uFall*D.y):L,od=uDens*exp(-uFall*uEye.y)*it;
  // Keep depth cues on the distant hills but preserve contrast at the
  // playing distances, including the long par 5 on the coast.
  float protect=uAuto*(1.-smoothstep(430.,1100.,L));
  od*=1.-.77*protect;
  vec3 e=exp(-od*vec3(.78,.92,1.18));
  vec3 fc=mix(uFogC,uSunFogC,(1.-.75*protect)*pow(max(dot(D,uSun),0.),6.));
  c=c*e+fc*(1.-e);
 }
 vec4 v=up(tVol,d0);c=c*v.a+v.rgb;
 gl_FragColor=vec4(min(c,vec3(200.))*uExp,1.);
}`
const DOF=`uniform sampler2D tColor,tDepth;uniform float uNear,uFar,uFocus,uAperture;uniform vec2 uRes;${COMMON}
float ld(vec2 uv){float z=textureLod(tDepth,uv,0.).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
float coc(float d){float c=uAperture*abs(d-uFocus)/max(d,.01)*(uRes.y/1080.)*14./max(uFocus*.08+.6,.6);return clamp(c,0.,9.*(uRes.y/1080.));}
void main(){
 vec3 b=texture(tColor,vUv).rgb;float d0=ld(vUv),c0=coc(d0);if(c0<.35){gl_FragColor=vec4(b,1.);return;}
 float ws=1.,r0=ign(gl_FragCoord.xy)*6.28;vec3 a=b;
 int taps=c0<1.5?8:(c0<3.?15:30);
 for(int i=1;i<taps;i++){float r=sqrt(float(i)/float(taps))*c0,an=r0+float(i)*2.39996;vec2 o=vec2(cos(an),sin(an))*r/uRes;float ds=ld(vUv+o),cs=coc(ds);
  vec3 s=textureLod(tColor,vUv+o,0.).rgb;float w=clamp((ds<d0?cs:min(cs,c0))-r+1.,0.,1.)*(1.+min(dot(s,vec3(.33)),6.)*.5);
  if(ds<d0*.88)w*=smoothstep(.18,1.,cs);
  a+=s*w;ws+=w;}
 gl_FragColor=vec4(a/ws,1.);}`
const ADAPT=`uniform sampler2D tColor,tPrev;uniform float uRate;${COMMON}
void main(){float s=0.,w=0.;for(int y=0;y<7;y++)for(int x=0;x<9;x++){vec2 u=(vec2(x,y)+.5)/vec2(9.,7.);float k=exp(-dot(u-vec2(.5,.45),u-vec2(.5,.45))*5.);s+=log(max(dot(texture(tColor,u).rgb,vec3(.2126,.7152,.0722)),1e-3))*k;w+=k;}
 float p=texture(tPrev,vec2(.5)).r;gl_FragColor=vec4(mix(p,exp(s/w),uRate),0.,0.,1.);}`
const FINAL=`uniform sampler2D tColor,tAdapt,tDepth;uniform float uTime,uVig,uGrain,uCA,uSat,uContrast,uFlare,uBars,uSharp,uFade;uniform vec2 uRes;uniform vec3 uSun,uLift,uGamma,uGain,uWhite;varying vec2 vUv;
TONEMAP
float hash(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
vec3 flare(vec2 uv){if(uFlare<=0.)return vec3(0.);vec2 sp=uSun.xy,dir=.5-sp;vec3 a=vec3(0.);float asp=uRes.x/uRes.y;
 float vis=0.;
 for(int i=0;i<4;i++){
  vec2 p=sp+(vec2(i&1,i>>1)-.5)*5./uRes;
  vis+=.25*step(.999997,textureLod(tDepth,p,0.).x);
 }
 if(vis==0.)return vec3(0.);
 for(int i=1;i<6;i++){float k=float(i)*.38+.1;vec2 dd=(uv-sp-dir*k*2.)*vec2(asp,1.);float r=.02+.035*float(i%3);a+=smoothstep(r,r*.75,length(dd))*vec3(.25+.1*float(i%2),.22,.15+.1*float(i%3))*.04;}
 vec2 h=(uv-sp)*vec2(asp,1.);a+=vec3(1.,.8,.55)*(.05*exp(-abs(h.y)*90.)*exp(-abs(h.x)*2.5)+.05*exp(-length(h)*5.));return a*uFlare*vis;}
void main(){
 vec2 cc=vUv-.5;float r2=dot(cc,cc);vec2 o=cc*uCA*(1.+r2*4.),px=1./uRes;
 vec3 c=texture(tColor,vUv).rgb;c.r=texture(tColor,vUv-o).r;c.b=texture(tColor,vUv+o).b;
 vec3 nb=texture(tColor,vUv+vec2(px.x,0.)).rgb+texture(tColor,vUv-vec2(px.x,0.)).rgb+texture(tColor,vUv+vec2(0.,px.y)).rgb+texture(tColor,vUv-vec2(0.,px.y)).rgb;
 vec3 hi=c-nb*.25;c=max(c+clamp(hi*uSharp,-.12*c-.004,.12*c+.004),0.);
 float ad=texture(tAdapt,vec2(.5)).r;c*=clamp(pow(.19/max(ad,.01),.42),.62,1.28);
 c=c*uWhite+flare(vUv);
 vec3 m=AgX(c);float l=dot(m,vec3(.2126,.7152,.0722));m=max(mix(vec3(l),m,uSat),0.);
 // Contraste alrededor del gris medio. Una recta con pendiente >1
 // recortaba negros antes de teñirlos, sobre todo en pelo y pantalón.
 m*=pow(clamp(l/.18,.012,1.),uContrast-1.);
 m+=max(m-.18,0.)*(uContrast-1.)*(1.-m);
 vec3 lift=uLift*(1.-m)*(1.-m)*.52;
 m=pow(max(m*uGain+lift,0.),1./uGamma);
 m*=1.-uVig*smoothstep(.15,.85,r2*1.9);
 vec3 s=toSRGB(clamp(m,0.,1.));s+=(hash(vUv*uRes+fract(uTime*7.13)*100.)-.5)*uGrain*(1.-s*.6);
 s*=uFade*smoothstep(uBars-.001,uBars+.001,min(vUv.y,1.-vUv.y));
 gl_FragColor=vec4(s,1.);}`
const TONEMAP=`
vec3 agxc(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 AgX(vec3 c){
 const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),B=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
 const mat3 I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
 const mat3 O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
 c=I*(A*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);c=agxc(c);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.25));c=l+1.08*(c-l);
 return clamp(B*pow(max(O*c,0.),vec3(2.2)),0.,1.);}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}`

const LEVEL={high:{ns:14,steps:30,half:2,samples:4},med:{ns:9,steps:18,half:2,samples:2},low:{ns:6,steps:10,half:3,samples:0}}
export class Post{
 constructor(renderer,w,h){
  this.renderer=renderer
  this.params={ao:.82,gi:1,exposure:.245,dof:1,focus:10,aperture:.6,vignette:.28,grain:.015,ca:2.4e-4,bloom:.035,flare:1,sharp:.24,bars:0,fade:1}
  const half={type:T.HalfFloatType,depthBuffer:false},lv=this.level=LEVEL[st.quality]||LEVEL.high
  const depth=new T.DepthTexture(w,h);depth.type=T.FloatType
  this.rtScene=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:lv.samples,depthTexture:depth,depthBuffer:true})
  this.full=[0,1].map(()=>new T.WebGLRenderTarget(w,h,half));this.gi=[0,1].map(()=>new T.WebGLRenderTarget(2,2,half));this.vol=[0,1].map(()=>new T.WebGLRenderTarget(2,2,half))
  this.adapt=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{...half,minFilter:T.NearestFilter,magFilter:T.NearestFilter}))
  const m4=()=>new T.Matrix4(),v3=()=>new T.Vector3(),v2=()=>new T.Vector2()
  this.giMat=pass({tDepth:null,tColor:null,uProj:m4(),uInv:m4(),uRes:v2(),uTime:0},GI,{NS:lv.ns})
  this.blurMat=pass({tMap:null,tDepth:null,uDir:v2(),uRes:v2(),uNear:.1,uFar:1e3},BLUR)
  this.volMat=pass({tShadow:null,tDepth:null,uHeight:null,uNoise:null,uInv:m4(),uCam:m4(),uShadowM:m4(),uEye:v3(),uSun:v3(),uSunC:v3(),uSky:v3(),uRes:v2(),uTime:0,uShafts:1,uMist:0,uTop:5,uAuto:1,uWind:v2()},VOL,{STEPS:lv.steps,FAR:'230.'})
  this.mixMat=pass({tColor:null,tDepth:null,tGI:null,tVol:null,uInv:m4(),uCam:m4(),uEye:v3(),uFogC:v3(),uSunFogC:v3(),uSun:v3(),uHalf:v2(),uDens:0,uAuto:1,uFall:.001,uAO:1,uGI:1,uExp:1,uNear:.1,uFar:1e3,uDebug:0},MIX)
  const clouds={value:v2()}
  this.volMat.uniforms.uCloud=this.mixMat.uniforms.uCloud=clouds
  this.mixMat.uniforms.uNoise=this.volMat.uniforms.uNoise
  this.dofMat=pass({tColor:null,tDepth:null,uNear:.1,uFar:1e3,uFocus:10,uAperture:.1,uRes:v2()},DOF)
  this.adaptMat=pass({tColor:null,tPrev:null,uRate:1},ADAPT)
  this.finalMat=pass({tColor:null,tAdapt:null,tDepth:null,uWhite:v3(),uTime:0,uVig:.3,uGrain:.03,uCA:0,uSat:1,uContrast:1,uFlare:0,uBars:0,uSharp:.3,uFade:1,uRes:v2(),uSun:v3(),uLift:v3(),uGamma:v3(),uGain:v3()},FINAL.replace('TONEMAP',TONEMAP))
  this.bloom=new st.api.Bloom(new T.Vector2(w,h),this.params.bloom,.5,1.9)
  this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.giMat);this.quad.frustumCulled=false;this.scene=new T.Scene().add(this.quad)
  this.reset=3;this.last=0;this.setSize(w,h)
 }
 setSize(w,h){
  this.w=w;this.h=h;const k=this.level.half,a=Math.ceil(w/k),b=Math.ceil(h/k)
  this.rtScene.setSize(w,h);for(const r of this.full)r.setSize(w,h);for(const r of [...this.gi,...this.vol])r.setSize(a,b)
  for(const m of [this.giMat,this.blurMat,this.volMat])m.uniforms.uRes.value.set(a,b)
  this.mixMat.uniforms.uHalf.value.set(a,b);this.dofMat.uniforms.uRes.value.set(w,h);this.finalMat.uniforms.uRes.value.set(w,h);this.bloom.setSize(w,h)
 }
 draw(mat,target){this.quad.material=mat;this.renderer.setRenderTarget(target);this.renderer.render(this.scene,this.cam)}
 blur(pair,cam){
  const u=this.blurMat.uniforms;u.tDepth.value=this.rtScene.depthTexture;u.uNear.value=cam.near;u.uFar.value=cam.far
  u.tMap.value=pair[0].texture;u.uDir.value.set(1,0);this.draw(this.blurMat,pair[1]);u.tMap.value=pair[1].texture;u.uDir.value.set(0,1);this.draw(this.blurMat,pair[0])
 }
 render(scene,cam,time,sun){
  const r=this.renderer,p=this.params,{course,light}=st,depth=this.rtScene.depthTexture,map=st.api.sun.shadow
  r.setRenderTarget(this.rtScene);r.clear();r.render(scene,cam)
  const g=this.giMat.uniforms;g.tDepth.value=depth;g.tColor.value=this.rtScene.texture;g.uProj.value.copy(cam.projectionMatrix);g.uInv.value.copy(cam.projectionMatrixInverse)
  this.draw(this.giMat,this.gi[0]);this.blur(this.gi,cam)
  const v=this.volMat.uniforms,f=course.fog
  v.tShadow.value=map.map?.depthTexture||null;v.tDepth.value=depth;v.uHeight.value=st.height;v.uNoise.value=st.noise;v.uInv.value.copy(cam.projectionMatrixInverse);v.uCam.value.copy(cam.matrixWorld);v.uShadowM.value.copy(map.matrix)
  v.uEye.value.setFromMatrixPosition(cam.matrixWorld);v.uSun.value.copy(light.sunDir);v.uSunC.value.setFromColor(light.sunColor).multiplyScalar(light.sunIntensity);v.uSky.value.setFromColor(light.skyAvg)
  const mode=st.preferences.fog,auto=mode==='auto',off=mode==='off'
  v.uCloud.value.set(st.time*course.sky.cloudSpeed*62000,course.sky.cloudCoverage)
  v.uTime.value=time;v.uAuto.value=auto?1:0;v.uWind.value.set(st.wind.x,st.wind.z)
  v.uShafts.value=off?0:f.shafts*(auto?.41:1)
  v.uMist.value=off?0:auto?f.lowMist:f.mist
  v.uTop.value=auto?(f.lowTop||2):(f.mistTop||5)
  if(!off&&v.tShadow.value){this.draw(this.volMat,this.vol[0]);this.blur(this.vol,cam)}else{r.setRenderTarget(this.vol[0]);r.setClearColor(0,1);r.clear()}
  const m=this.mixMat.uniforms;m.tColor.value=this.rtScene.texture;m.tDepth.value=depth;m.tGI.value=this.gi[0].texture;m.tVol.value=this.vol[0].texture
  m.uInv.value.copy(cam.projectionMatrixInverse);m.uCam.value.copy(cam.matrixWorld);m.uEye.value.copy(v.uEye.value);m.uFogC.value.setFromColor(light.fogColor);m.uSunFogC.value.setFromColor(light.sunFogColor);m.uSun.value.copy(light.sunDir)
  m.uAuto.value=v.uAuto.value;m.uDens.value=off?0:f.density;m.uFall.value=f.falloff;m.uAO.value=p.ao;m.uGI.value=p.gi;m.uExp.value=p.exposure*light.exposure;m.uNear.value=cam.near;m.uFar.value=cam.far
  this.draw(this.mixMat,this.full[0]);let out=0
  if(p.dof){
   const d=this.dofMat.uniforms,a=st.api.A
   d.tColor.value=this.full[0].texture;d.tDepth.value=depth
   d.uNear.value=cam.near;d.uFar.value=cam.far;d.uFocus.value=p.focus
   // Al apuntar y seguir la pelota, mantené nítida la zona de caída.
   const playing=!a.title&&(a.state==='address'||a.state==='swing'||a.state==='flight'||a.state==='settle')
   d.uAperture.value=p.aperture*(playing?.42:1)
   this.draw(this.dofMat,this.full[1]);out=1
  }
  const a=this.adaptMat.uniforms;a.tColor.value=this.full[out].texture;a.tPrev.value=this.adapt[0].texture
  a.uRate.value=this.reset>0||st.api.test?1:1-Math.exp(-Math.min(.1,Math.max(.001,time-this.last))*1.4);this.reset--;this.last=time
  this.draw(this.adaptMat,this.adapt[1]);this.adapt.reverse()
  const dusk=1-T.MathUtils.smoothstep(course.sky.elev,8,32)
  this.bloom.strength=p.bloom*(1.+.38*dusk);this.bloom.threshold=1.9-.42*dusk
  this.bloom.render(r,null,this.full[out],0,false)
  const q=this.finalMat.uniforms,k=course.grade;q.tColor.value=this.full[out].texture;q.tAdapt.value=this.adapt[0].texture;q.uTime.value=time;q.uVig.value=k.vignette;q.uGrain.value=p.grain;q.uCA.value=p.ca;q.uSat.value=k.sat;q.uContrast.value=k.contrast
  q.uLift.value.set(...k.lift);q.uGamma.value.set(...k.gamma);q.uGain.value.set(...k.gain);q.uSharp.value=p.sharp;q.uBars.value=p.bars;q.uFade.value=p.fade
  // Compensación parcial según la temperatura de la luz directa, en HDR.
  q.tDepth.value=depth
  const {r:red,g:green,b:blue}=light.sunColor
  q.uWhite.value.set((green/red)**.16,1,(green/blue)**.2)
  if(sun){q.uSun.value.copy(sun);q.uFlare.value=p.flare*sun.z}else q.uFlare.value=0
  this.draw(this.finalMat,null)
 }
}
