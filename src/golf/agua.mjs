// Lagunas y mar: reflejo plano, absorción por profundidad, espuma de orilla y
// una simulación de la ecuación de onda que responde a cada salpicadura.
import * as T from 'three'
import {st} from './estado.mjs'

export class Waves{
 constructor(n=128,size=20){
  this.n=n;this.size=size;this.h=new Float32Array(n*n);this.v=new Float32Array(n*n);this.mask=new Uint8Array(n*n).fill(1)
  this.data=new Float32Array(n*n*4);this.tex=new T.DataTexture(this.data,n,n,T.RGBAFormat,T.FloatType)
  this.tex.minFilter=this.tex.magFilter=T.LinearFilter;this.box=new T.Vector4(0,0,size,0);this.energy=0
 }
 drop(x,z,amp,level,height,r=.5){
  const {n,size}=this
  if(this.energy<.002||Math.abs(x-this.box.x)>size*.32||Math.abs(z-this.box.y)>size*.32){
   this.box.set(x,z,size,1);this.h.fill(0);this.v.fill(0)
   for(let j=0;j<n;j++)for(let i=0;i<n;i++)this.mask[j*n+i]=height(x+((i+.5)/n-.5)*size,z+((j+.5)/n-.5)*size)<level-.02?1:0
  }
  const ci=((x-this.box.x)/size+.5)*n,cj=((z-this.box.y)/size+.5)*n,R=r/size*n
  for(let j=Math.max(1,Math.floor(cj-3*R));j<Math.min(n-1,cj+3*R);j++)for(let i=Math.max(1,Math.floor(ci-3*R));i<Math.min(n-1,ci+3*R);i++){
   const d=((i-ci)**2+(j-cj)**2)/(R*R);this.h[j*n+i]-=amp*(1-d)*Math.exp(-d)*this.mask[j*n+i]
  }
  this.energy=1
 }
 update(dt){
  if(this.energy<.002){this.box.w=0;return}
  const {n,h,v,mask,size,data}=this,dx=size/n,c=2.4,steps=Math.max(1,Math.ceil(Math.min(dt,.05)*c/dx/.55)),s=Math.min(dt,.05)/steps,k=c*c*s/(dx*dx),damp=Math.exp(-s*.85)
  let e=0
  for(let t=0;t<steps;t++){
   for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const a=j*n+i;if(!mask[a])continue
    const q=h[a],l=mask[a-1]?h[a-1]:q,r=mask[a+1]?h[a+1]:q,u=mask[a-n]?h[a-n]:q,d=mask[a+n]?h[a+n]:q // la orilla refleja la onda
    v[a]=(v[a]+(l+r+u+d-4*q)*k)*damp}
   for(let a=0;a<n*n;a++)h[a]+=v[a]*s
   for(let i=0;i<n;i++)for(const a of [i,(n-1)*n+i,i*n,i*n+n-1]){h[a]*=.6;v[a]*=.6}
  }
  for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const a=j*n+i,f=Math.min(1,Math.min(i,j,n-1-i,n-1-j)/12);data[4*a]=h[a];data[4*a+1]=(h[a+1]-h[a-1])/(2*dx)*f;data[4*a+2]=(h[a+n]-h[a-n])/(2*dx)*f;e=Math.max(e,Math.abs(h[a]))}
  this.energy=e;this.tex.needsUpdate=true
 }
}

const FRAG=`
uniform sampler2D mirrorSampler,normalSampler,uHeight,uWave;
uniform vec4 uWaveBox; uniform vec3 sunColor,sunDirection,eye,uDeep,uAbsorb,uSky; uniform float time,uLevel,uAmp,uIsSea;
varying vec4 mirrorCoord,worldPosition;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
float bedAt(vec2 p){vec2 g=clamp(p+320.,vec2(0.),vec2(639.9));vec2 i=floor(g),f=g-i;ivec2 n=ivec2(i);
 return mix(mix(texelFetch(uHeight,n,0).r,texelFetch(uHeight,n+ivec2(1,0),0).r,f.x),mix(texelFetch(uHeight,n+ivec2(0,1),0).r,texelFetch(uHeight,n+ivec2(1,1),0).r,f.x),f.y);}
vec2 nt(vec2 u){return texture(normalSampler,u).xy*2.-1.;}
void main(){
 vec2 p=worldPosition.xz; float inside=1.-smoothstep(312.,319.,max(abs(p.x),abs(p.y)));
 float depth=mix(7.,uLevel-bedAt(p),inside); if(depth<-.015)discard;
 vec3 toEye=eye-worldPosition.xyz; float dist=length(toEye); vec3 V=toEye/dist;
 float t=time; vec2 w=vec2(.83,.56);
 vec2 n=nt(p/3.1+w*t*.035)*.5+nt(p.yx/1.27-w.yx*t*.05)*.28+nt(p/11.+w*t*.012)*.5;
 if(uIsSea>.5)n+=nt(p/37.+w*t*.016)*1.1+nt(p.yx/83.-w*t*.01)*.8;
 float calm=smoothstep(0.,.7,depth)*.8+.2;
 n*=uAmp*calm*.16*mix(1.,.32,smoothstep(30.,700.,dist));
 vec3 wv=vec3(0.);
 if(uWaveBox.w>.5){vec2 q=(p-uWaveBox.xy)/uWaveBox.z+.5; if(all(greaterThan(q,vec2(.01)))&&all(lessThan(q,vec2(.99))))wv=texture(uWave,q).rgb;}
 n-=wv.yz*1.6;
 vec3 N=normalize(vec3(n.x,1.,n.y));
 vec2 uv=mirrorCoord.xy/mirrorCoord.w; float spread=.072+.78/(1.+dist*.15);
 // En el borde del espejo no repetir la última columna del paisaje.
 vec2 guard=min(uv,1.-uv);
 uv+=N.xz*vec2(.68,1.)*spread*.56*smoothstep(.0,.075,min(guard.x,guard.y));
 vec3 R=texture(mirrorSampler,clamp(uv,.002,.998)).rgb;
 float nv=max(dot(N,V),0.02),F=.02+.98*pow(1.-nv,5.); F=min(F,.94);
 float sh=getShadowMask();
 // Brillo del sol con rugosidad que crece con la distancia.
 vec3 H=normalize(V+sunDirection); float ro=mix(.035,.16,smoothstep(4.,500.,dist))*(1.+uAmp*.25),a2=ro*ro,nh=max(dot(N,H),0.),dd=nh*nh*(a2*a2-1.)+1.;
 float spec=min(a2*a2/(3.1416*dd*dd)*.25,60.)*max(dot(N,sunDirection),0.);
 // Refracción aire/agua. Reproyectar sobre el lecho, corregir una vez
 // con su altura y dejar que el fondo real contribuya en la orilla.
 vec3 ray=refract(-V,N,1./1.333);
 float path=max(depth,0.)/max(.45,-ray.y);
 vec3 bottom=vec3(0.); float bedMix=0.;
 if(dist<105. && depth<4. && inside>.5){
  vec2 hit=p+ray.xz*path;
  float bedDepth=clamp(uLevel-bedAt(hit),.0,depth*2.+.05);
  path=mix(path,bedDepth/max(.45,-ray.y),.72);
  hit=p+ray.xz*path;
  vec2 silt=nt(hit*.65)+.47*nt(hit*3.9);
  float veins=pow(1.-abs(sin(dot(hit,vec2(4.7,8.1))+silt.x*3.4+t*.83)),5.);
  bottom=mix(vec3(.089,.106,.054),vec3(.32,.253,.156),clamp(.55+.63*silt.y,0.,1.));
  bottom*=.84+.45*silt.x+.36*veins*sh;
  bedMix=.86*smoothstep(.015,.26,depth)*(1.-smoothstep(2.3,4.,depth))*(1.-smoothstep(64.,105.,dist));
 }
 vec3 Tr=exp(-uAbsorb*path*1.6);
 vec3 light=sunColor*max(sunDirection.y,.05)*mix(.4,1.,sh)*.32+uSky;
 float crest=uIsSea*pow(max(dot(-V,sunDirection),0.),3.)*max(0.,.5-N.y+.5+length(n)*.9);
 vec3 scatter=uDeep*light*(1.+crest*5.);
 vec3 col=R*F+sunColor*spec*(.02+.98*pow(1.-max(dot(H,V),0.),5.)+.04)*sh+scatter*(1.-Tr)*(1.-F);
 float foam=0.;
 float fn=texture(normalSampler,p/2.3+w*t*.02).x*texture(normalSampler,p.yx/5.7-w*t*.015).y*1.9;
 if(uIsSea>.5){
  float ph=depth*2.6+t*.85+texture(normalSampler,p/47.).x*5.; float roll=smoothstep(.55,1.,sin(ph))*(1.-smoothstep(.1,2.1,depth));
  foam=roll*smoothstep(.3,.62,fn)+(1.-smoothstep(0.,.35,depth))*smoothstep(.28,.5,fn);
  foam+=smoothstep(.62,.95,texture(normalSampler,p/19.+w*t*.02).y*texture(normalSampler,p/71.-w*t*.012).x*1.75)*smoothstep(.35,.6,fn)*.55*step(2.2,uAmp);
 }else foam=(1.-smoothstep(0.,.07,depth))*.12;
 foam=clamp(foam+clamp(abs(wv.x)*6.-.4,0.,.38)*smoothstep(.2,.6,texture(normalSampler,p*1.7+t*.05).x),0.,1.);
 vec3 fc=vec3(.78,.82,.82)*(sunColor*max(sunDirection.y,.12)*mix(.3,1.,sh)*.32+uSky);
 col+=bottom*light*Tr*bedMix*(1.-F);
 float al=1.-(1.-F)*dot(Tr,vec3(.3333))*(1.-bedMix); float edge=smoothstep(-.015,.05,depth);
 col=mix(col,fc,foam*.85); al=max(al,foam*.85);
 gl_FragColor=vec4(col*edge,al*edge);
}`

export function makeWater({normals,height,hide,Mirror,blob}){
 const {course,light}=st,list=[],waves=st.waves=new Waves(),skip=st.quality==='high'?1:2
 const add=(geo,x,z,level,sea)=>{
  const m=new Mirror(geo,{textureWidth:sea?768:512,textureHeight:sea?432:512,waterNormals:normals,sunDirection:light.sunDir.clone(),sunColor:new T.Color(light.sunColor).multiplyScalar(light.sunIntensity),fog:false})
  const mat=m.material,w=course.water
  Object.assign(mat.uniforms,{uHeight:{value:height},uWave:{value:waves.tex},uWaveBox:{value:waves.box},uDeep:{value:new T.Vector3(...w.deep).multiplyScalar(sea?1:1.4)},uAbsorb:{value:new T.Vector3(...w.absorb)},
   uSky:{value:new T.Vector3(light.skyAvg.r,light.skyAvg.g,light.skyAvg.b).multiplyScalar(2)},uLevel:{value:level},uAmp:{value:w.waves},uIsSea:{value:sea&&course.id==='costa'?1:0}})
  mat.fragmentShader=FRAG;mat.transparent=true;mat.blending=T.CustomBlending;mat.blendEquation=T.AddEquation;mat.blendSrc=T.OneFactor;mat.blendDst=T.OneMinusSrcAlphaFactor;mat.depthWrite=true
  m.rotation.x=-Math.PI/2;m.position.set(x,level,z);m.receiveShadow=true;m.renderOrder=-1;m.name=sea?'mar':'laguna'
  const mirror=m.onBeforeRender,last=new T.Matrix4(),projection=new T.Matrix4()
  let stamp=-Infinity,frame=0
  m.onBeforeRender=function(r,s,c){
   mat.uniforms.eye.value.setFromMatrixPosition(c.matrixWorld)
   if(c.userData.noMirror||c.position.y<level)return
   const elapsed=st.time-stamp
   if(elapsed<.12 && c.matrixWorld.equals(last)&&c.projectionMatrix.equals(projection))return
   if(frame++%skip && frame>3 && elapsed<.067 && projection.equals(c.projectionMatrix) &&
    Math.hypot(last.elements[12]-c.position.x,last.elements[13]-c.position.y,last.elements[14]-c.position.z)<.6)return
   // Evitar que dos espejos vuelvan a dibujarse entre sí con cámaras
   // invertidas y sobrescriban la posición del ojo del pase principal.
   const off=[...list,...hide,...(st.hideInMirror||[])].filter(o=>o!==this&&o.visible)
   off.forEach(o=>o.visible=false)
   try{
    mirror.call(this,r,s,c)
    last.copy(c.matrixWorld);projection.copy(c.projectionMatrix);stamp=st.time
   }finally{off.forEach(o=>o.visible=true)}
  }
  list.push(m)
 }
 for(const p of st.api.ponds){
  const s=new T.Shape(),n=120
  for(let i=0;i<n;i++){const a=i/n*2*Math.PI,f=1.32*(1+blob(a,p.seed)),x=Math.cos(a)*f*p.r[0],y=Math.sin(a)*f*p.r[1],c=Math.cos(p.rot),d=Math.sin(p.rot);s[i?'lineTo':'moveTo'](c*x-d*y,-(d*x+c*y))}
  add(new T.ShapeGeometry(s),p.c[0],p.c[1],p.level,false)
 }
 if(course.sea!==undefined)add(course.id==='costa'?new T.PlaneGeometry(2.4e4,2.4e4):new T.PlaneGeometry(3600,170),course.id==='costa'?1.1e4:0,course.id==='costa'?0:10,course.sea,true)
 return list
}
export function splash(x,z,level,power){
 st.waves?.drop(x,z,Math.min(.34,.05+power*.012),level,st.api.height,.32+Math.min(.5,power*.016))
}
