import {Matrix4} from 'three'

const plane=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`

// Integración de una fuente gaussiana a lo largo del tramo visible del rayo.
// En el sistema local del haz, z sigue el eje y xy su sección. Las dos
// primitivas en los extremos evitan iluminar un cuerpo delante del haz.
export const stadiumAir={
 uniforms:{tDiffuse:{value:null},depthMap:{value:null},eyeWorld:{value:new Matrix4()},
  invP:{value:new Matrix4()},rain:{value:0},day:{value:0}},
 vertexShader:plane,
 fragmentShader:`
 varying vec2 vUv;
 uniform sampler2D tDiffuse,depthMap;
 uniform mat4 eyeWorld,invP;
 uniform float day,rain,moment;
 uniform vec2 flow;
 float integral(float x){
  return x*inversesqrt(.66+x*x);
 }
 float shaft(vec3 origin,vec3 ray,float endT,vec3 source,vec3 axis){
  vec3 rel=origin-source;
  // Transformación que hace esférico el volumen elipsoidal.
  vec3 o=rel-axis*(.67*dot(rel,axis)+2.8);
  vec3 d=ray-.67*axis*dot(ray,axis);
  float k=inversesqrt(dot(d,d));
  float along=dot(o,d)*k;
  float radius2=max(0.,dot(o,o)-along*along);
  float reach=endT/k;
  float lengthInBeam=integral((along+reach)*.269)-integral(along*.269);
  float forward=1.-dot(ray,axis);
  return max(0.,lengthInBeam)*k*exp2(-.096*radius2)*(.28+.33*forward*forward);
 }
 void main(){
  vec3 color=texture2D(tDiffuse,vUv).rgb;
  if(any(isnan(color))||any(isinf(color)))color=vec3(0.);
  float z=texture2D(depthMap,vUv).r;
  vec4 v=invP*vec4(vUv*2.-1.,z*2.-1.,1.);
  vec3 p=mat3(eyeWorld)*(v.xyz/v.w);
  float dist=length(p),endT=min(125.,dist);
  vec3 ray=p/max(dist,.001),eye=eyeWorld[3].xyz;
  float night=1.-day;
  // La niebla del fondo procede del estadio. Acá sólo se integra el
  // estrato húmedo, más denso justo encima de las hojas del campo.
  float h0=max(0.,eye.y),h1=max(0.,eye.y+ray.y*endT);
  float dh=(h1-h0)*.34;
  float column=exp(-.34*h0);
  if(abs(dh)>.01)column=(column-exp(-.34*h1))/dh;
  vec2 drift=eye.xz+ray.xz*(endT*.61)-flow*moment*.27;
  float wave=sin(dot(drift,vec2(.21,.32))+sin(drift.y*.73-moment*.21));
  float moisture=1.+.27*wave+.15*sin(drift.x*.51-.77*drift.y+wave);
  float optical=endT*column*(.00022+.00181*rain*moisture);
  vec3 mist=mix(vec3(.192,.274,.38),vec3(.63,.72,.8),day);
  color=mix(mist,color,exp(-optical));
  if(night>.01 && endT>1.){
   // Centros de los bancos del alero, con la misma orientación que la
   // iluminación cruzada. El contraluz revela más gotas en suspensión.
   float west=shaft(eye,ray,endT,vec3(-12.4,18.56,-1.56),normalize(vec3(.38,-.77,.58)));
   float east=shaft(eye,ray,endT,vec3(12.4,18.56,-1.56),normalize(vec3(-.38,-.77,.58)));
   float side=shaft(eye,ray,endT,vec3(34.56,18.56,12.),normalize(vec3(-.83,-.54,.18)))
             +shaft(eye,ray,endT,vec3(-34.56,18.56,34.),normalize(vec3(.83,-.54,-.18)));
   float back=shaft(eye,ray,endT,vec3(14.,18.56,106.56),normalize(vec3(-.36,-.68,-.63)));
   vec3 light=vec3(1.,.88,.73)*west+vec3(.6,.79,1.)*(east+side+back);
   color+=light*night*(.008+.019*rain*(.74+.26*moisture));
  }
  gl_FragColor=vec4(clamp(color,vec3(0.),vec3(60.)),1.);
 }`
}

// Disco de apertura de área uniforme. Filtrar sólo fuera del círculo
// de confusión tolerable. Rechazar muestras del primer plano para que
// el contorno nítido de la pelota no se duplique sobre la tribuna.
const taps=Array.from({length:16},(_,i)=>{
 const a=i*2.39996323,r=Math.sqrt((i+.5)/16)
 return 'sampleLens(vec2('+(r*Math.cos(a)).toFixed(6)+','+(r*Math.sin(a)).toFixed(6)+'));'
}).join('\n')
export const broadcastLens={
 uniforms:{tColor:{value:null},tDepth:{value:null},aspect:{value:1},nearClip:{value:.05},
  farClip:{value:900},focus:{value:30},aperture:{value:.00002},maxblur:{value:.006}},
 vertexShader:plane,
 fragmentShader:`
 varying vec2 vUv;
 uniform sampler2D tColor,tDepth;
 uniform float aspect,focus,aperture,maxblur,nearClip,farClip;
 vec2 radius;
 mat2 iris;
 vec3 sum;
 float weight,limit;
 float meters(vec2 uv){
  return nearClip*farClip/(farClip-texture2D(tDepth,uv).x*(farClip-nearClip));
 }
 void sampleLens(vec2 delta){
  vec2 at=vUv+(iris*delta)*radius;
  float w=smoothstep(.72*limit,limit,meters(at));
  sum+=w*texture2D(tColor,at).rgb;
  weight+=w;
 }
 void main(){
  float z=meters(vUv);
  float coc=min(maxblur,abs(focus-z)*aperture*min(1.,(focus+3.)/z));
  radius=coc*vec2(1.,aspect);
  sum=texture2D(tColor,vUv).rgb;
  weight=1.;
  if(coc*float(textureSize(tColor,0).x)>.47){
   limit=max(.01,min(z*.91,focus*1.18));
   // Rotar el disco en una trama fija evita repetir el contorno de
   // los tirantes sin introducir parpadeo en tomas quietas ni en pausa.
   float a=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   vec2 cs=vec2(cos(a),sin(a));
   iris=mat2(cs,vec2(-cs.y,cs.x));
   ${taps}
  }
  gl_FragColor=vec4(sum/weight,1.);
 }`
}
