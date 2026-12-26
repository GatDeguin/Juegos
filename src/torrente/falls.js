import * as T from 'three'
import {grid,object} from './land.js'
import {atmosphere} from './air.js'
import {centre,river,width,rng} from './course.mjs'

// The same lip feeds a dense core, separated jets and a veil of spray.
// The vertical coordinate is flight time, so streaks accelerate under gravity.
export function waterfalls(U){
 const sheets=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:`
   attribute vec4 info;
   uniform float time;
   uniform sampler2D grain;
   varying vec3 P;
   varying vec4 flow;
   varying vec2 border;
   void main(){
    float layer=info.x,side=info.y,age=1.-uv.y;
    float across=info.z+layer*4.271;
    float travel=age*info.w-time;
    vec2 p=vec2(across*.226,travel*.81+layer*.192);
    float pulse=textureLod(grain,p,1.).r-.5;
    float wind=textureLod(grain,p.yx*1.76,1.).r-.5;
    P=position;
    float fan=age*(.34+.118*layer);
    P.x+=side*fan*(pulse+.35*wind);
    P.z+=fan*(wind-.33*pulse);
    flow=vec4(across,travel,age,layer);
    // Soften the silhouette where a fold turns nearly edge-on.
    float facing=abs(dot(normal,normalize(cameraPosition-P)));
    border=vec2(min(uv.x,1.-uv.x),smoothstep(.015,.43,facing));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:atmosphere+`
   uniform sampler2D grain,foam;
   varying vec3 P;
   varying vec4 flow;
   varying vec2 border;
   void main(){
    float x=flow.x,t=flow.y,age=flow.z,layer=flow.w;
    float plume=texture2D(grain,vec2(x*.178,t*.96+layer*.23)).r;
    float drift=texture2D(grain,vec2(t*1.54,x*.45)).r;
    // Adjacent sheets share the rock channels at the lip, then drift
    // apart in flight. Long threads turn to foam as their speed rises.
    float warp=age*(.31*(plume-.5)+.072*(drift-.5));
    float lip=x-layer*4.271+warp+.17*age*layer;
    float channel=texture2D(grain,vec2(lip*.198,.231+.067*age)).r;
    float strand=texture2D(grain,vec2(lip*.544,t*.294+layer*.14)).r;
    vec2 path=vec2(x+warp,t);
    vec2 threads=texture2D(grain,path*vec2(1.61,1.49)).rg;
    float churn=texture2D(grain,path*vec2(.72,4.51)).r;
    float flecks=texture2D(foam,path*vec2(.64,2.31)+.036*churn).r;
    float fringe=border.x+.126*(churn-.5)+.111*(plume-.5);
    float coverage=smoothstep(.016,.173,fringe)*smoothstep(0.,.062,border.x);
    coverage*=mix(.36,1.,border.y);
    float body=.25*channel+.255*strand+.225*plume+.16*threads.r+.11*churn;
    float cut=.25+.096*layer+.111*age;
    float alpha=smoothstep(cut,cut+.224,body+.092*flecks)*coverage*(.95-.065*layer);
    // Cooler water in the lee of an outer jet, white aerated tips in front.
    float air=smoothstep(.288,.803,body+.16*(churn-.5)+.16*(drift-.5)+.132*flecks);
    float rim=max(0.,threads.g-.5)*smoothstep(.46,.83,threads.r+flecks);
    vec3 tint=mix(vec3(.093,.277,.344),vec3(1.04,1.11,1.15),air);
    tint*=.548+.116*layer+.149*plume;
    tint+=vec3(.15,.157,.16)*(flecks+.94*rim);
    gl_FragColor=vec4(radiance(mist(tint,P,0.)),alpha);
   }`
 })
 const splash=new T.ShaderMaterial({
  uniforms:U,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float time;
   attribute vec3 origin;
   attribute vec4 jet;
   varying vec2 st;
   varying vec3 params;
   void main(){
    float age=fract(time/jet.y+jet.x);
    vec3 p=origin+vec3(jet.z*age,4.905*jet.y*jet.y*age*(1.-age),jet.w*age);
    vec4 eye=viewMatrix*vec4(p,1.);
    float diameter=(.44+1.23*age)*(.56+jet.y);
    eye.xy+=position.xy*diameter*vec2(1.,.83);
    // Dilute each plume as it spreads. Fade it before its projection
    // fills the frame on close passes.
    float opacity=smoothstep(.2,2.8,-eye.z)/(1.+1.21*diameter*diameter);
    gl_Position=projectionMatrix*eye;
    st=uv;
    params=vec3(jet.x,age,opacity*smoothstep(0.,.17,age)*(1.-smoothstep(.5,1.,age)));
   }`,
  fragmentShader:`
   uniform sampler2D grain,foam;
   varying vec2 st;
   varying vec3 params;
   void main(){
    vec2 q=st-.5;
    vec2 p=q*.59+params.x*8.7-vec2(.03,.31)*params.y;
    float billow=texture2D(grain,p).r;
    float spray=texture2D(foam,p*.82).r;
    float fade=1.-smoothstep(.06,.5,length(q));
    float froth=smoothstep(.26,.91,billow+.28*spray);
    vec3 col=mix(vec3(.22,.39,.46),vec3(1.08,1.15,1.21),froth);
    gl_FragColor=vec4(col,params.z*fade*(.079+.58*froth));
   }`
 })
 return (land,d,side,h,span)=>{
  const duration=Math.sqrt(2*(h+1)/9.81)
  for(let layer=0;layer<3;layer++){
   const curtain=grid(64,48,(u,t)=>{
    const s=d+(u-.5)*span*(.91+.095*layer)+.35*layer
    const flow=.32*Math.sin(s*1.87+layer)+.14*Math.sin(s*4.37+layer*3.4)
    const reach=.74*t+.26*(1-(1-t)**5)
    const offset=width(s)+5.5-(6.72+.78*layer+flow)*reach
    return [centre(s)+side*offset,river(s)+h-(h+1)*t*t,-s,layer,side,s,duration]
   })
   object(land,curtain,sheets).renderOrder=1+layer
  }
  // Let the rebound cross the intersection of the river and the falling jets.
  const random=rng(531+d),origins=[],jets=[]
  const geo=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry()
  geo.setIndex(quad.index);geo.setAttribute('position',quad.attributes.position)
  geo.setAttribute('uv',quad.attributes.uv)
  geo.instanceCount=Math.ceil(span*17)
  for(let i=0;i<geo.instanceCount;i++){
   const s=d+(random()-.5)*span*.96
   origins.push(centre(s)+side*(width(s)-1.85-random()*.95),river(s)+.23,-s)
   jets.push(random(),.452+random()**2*.72,-side*(.24+random()*1.95),(random()-.45)*2.4)
  }
  geo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origins),3))
  geo.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4))
  geo.boundingSphere=new T.Sphere().setFromPoints(Array.from({length:geo.instanceCount},(_,i)=>new T.Vector3().fromArray(origins,i*3)))
  geo.boundingSphere.radius+=5
  object(land,geo,splash).renderOrder=4
 }
}
