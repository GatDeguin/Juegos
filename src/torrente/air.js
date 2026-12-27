import * as T from 'three'
import {light} from './lighting.js'

export const atmosphere=light+`
uniform float dark;
uniform sampler2D sky;
uniform vec3 frente,haz;
// Hotspot, penumbra y derrame del faro. La posición física es común a las
// dos vistas. Al reflejar en el río no se mueve el emisor de la linterna.
float frontal(vec3 world){
 vec3 d=world-frente;
 float axis=max(0.,dot(haz,normalize(d)));
 float spill=smoothstep(.56,.953,axis);
 float spot=smoothstep(.907,.999,axis);
 return (.12*spill+.69*spot+.33*pow(axis,45.))/(1.+.00236*dot(d,d));
}
vec3 mist(vec3 col,vec3 P,float underground){
 float d=distance(cameraPosition,P);
 vec3 haze=mix(vec3(.75,.864,.936),vec3(.069,.225,.295),dark);
 // Analytic integral of exponentially stratified mist above the river.
 float height=clamp((P.y-cameraPosition.y)*.113,-1.,7.);
 float average=abs(height)<.001?1.:(1.-exp(-height))/height;
 float k=1.-exp(-max(d-6.,0.)*(.002+.0016*average+.007*dark));
 float fog=max(k,smoothstep(133.,269.,d));
 if(d>88.){
  vec3 dir=normalize(P-cameraPosition);
  vec2 uv=vec2(.518+atan(dir.x,-dir.z)*.36,.168+asin(dir.y)*1.27);
  vec3 ridge=texture2D(sky,uv).rgb;
  haze=mix(haze,ridge,smoothstep(88.,230.,d)*smoothstep(-.08,.075,dir.y)*(1.-dark));
 }
 vec3 filtered=col*mix(vec3(1.),vec3(.19,.41,.53),underground);
 return mix(filtered,haze,fog);
}
`

export function skyDome(scene,U){
 const sky=new T.Mesh(new T.SphereGeometry(520,44,24),new T.ShaderMaterial({
  uniforms:U,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:light+`
  varying vec3 ray;
  uniform sampler2D sky,grain;
  uniform float dark,time,detailLevel;
  float density(vec3 p){
   // Wind advects a continuous field sampled between successive noise slices.
   vec2 uv=(p.xz+vec2(4.,1.6)*time)*.00073;
   float h=p.y*.013;
   vec2 slice=vec2(.267,.373);
   float a=textureLod(grain,uv+floor(h)*slice,1.).r;
   float b=textureLod(grain,uv+(floor(h)+1.)*slice,1.).r;
   float shape=mix(a,b,smoothstep(0.,1.,fract(h)))+.22*textureLod(grain,uv*3.71-p.y*.002,1.).r;
   float envelope=1.-smoothstep(26.,88.,abs(p.y-440.));
   return smoothstep(.76,1.11,shape)*envelope;
  }
  vec3 clouds(vec3 bg,vec3 d,float forward){
   vec3 result=vec3(0.);
   float trans=1.;
   float dy=max(.13,d.y);
   vec3 p=vec3(cameraPosition.x,0.,cameraPosition.z)+d*(359./dy);
   float stepLen=15./dy;
   for(int i=0;i<11;i++){
    float rho=density(p);
    if(rho>.003){
     float shade=exp(-2.6*density(p+sunlight*39.));
     vec3 illum=mix(vec3(.57,.692,.85),vec3(1.18,1.15,1.09),shade);
     illum+=shade*forward*.84;
     float opacity=1.-exp(-rho*stepLen*.042);
     result+=trans*opacity*illum;
     trans*=1.-opacity;
    }
    if(trans<.024)break;
    p+=d*stepLen;
   }
   return bg*trans+result;
  }
  void main(){
   vec3 d=normalize(ray);
   float az=atan(d.x,-d.z),alt=asin(d.y);
   vec2 st=vec2(.518+az*.36,.168+alt*1.27);
   st.x=1.-abs(1.-mod(st.x,2.));
   vec3 ridge=texture2D(sky,st).rgb;
   float mu=max(dot(d,sunlight),0.);
   float forward=pow(mu,12.);
   vec3 horizon=vec3(.76,.878,.961);
   vec3 air=mix(horizon,vec3(.072,.325,.67),pow(max(0.,d.y),.38));
   air+=vec3(1.,.91,.72)*(.15*forward+1.9*pow(mu,380.)+5.*pow(mu,3800.));
   // Preserve the photographed mountain silhouette below the moving cloud deck.
   float peak=max(1.-smoothstep(.012,.061,abs(st.x-.273)),1.-smoothstep(.012,.057,abs(st.x-.671)));
   float edge=.58+.16*peak;
   float blend=smoothstep(edge,edge+.19,st.y)*mix(.72,1.,smoothstep(.82,1.,st.y));
   if(blend>.002&&detailLevel>.5)air=clouds(air,d,forward);
   vec3 col=mix(ridge,air,blend);
   col=mix(horizon,col,smoothstep(-.085,.075,alt));
   col+=vec3(1.,.91,.68)*.16*forward;
   gl_FragColor=vec4(radiance(mix(col,vec3(.069,.225,.295),dark*smoothstep(.03,.39,-alt))),1.);
  }`
 }))
 sky.renderOrder=4;sky.frustumCulled=false;scene.add(sky)
 return sky
}
