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
   varying float edge;
   void main(){
    float layer=info.x,side=info.y,age=1.-uv.y;
    float across=info.z+layer*4.271;
    float travel=age*info.w-time;
    vec2 p=vec2(across*.226,travel*.81+layer*.192);
    float pulse=textureLod(grain,p,1.).r-.5;
    float wind=textureLod(grain,p.yx*1.76,1.).r-.5;
    P=position;
    float fan=age*(.28+.095*layer);
    P.x+=side*fan*(pulse+.35*wind);
    P.z+=fan*(wind-.33*pulse);
    flow=vec4(across,travel,age,layer);
    edge=min(uv.x,1.-uv.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:atmosphere+`
   uniform sampler2D grain,foam;
   varying vec3 P;
   varying vec4 flow;
   varying float edge;
   void main(){
    float x=flow.x,t=flow.y,age=flow.z,layer=flow.w;
    // Bands follow fixed channels at the lip. The faster, aerated tips
    // stretch, break apart and reveal the deeper jets through the gaps.
    float plume=texture2D(grain,vec2(x*.178,t*.96+layer*.23)).r;
    float drift=texture2D(grain,vec2(t*1.54,x*.45)).r;
    float warp=age*(.21*(plume-.5)+.08*(drift-.5));
    float channel=texture2D(grain,vec2((x+warp)*.24,layer*.34+.117)).r;
    vec2 path=vec2(x+warp,t);
    float filaments=texture2D(grain,path*vec2(1.26,1.91)).r;
    float churn=texture2D(grain,path*vec2(.72,4.51)).r;
    float flecks=texture2D(foam,path*vec2(.49,2.73)+.064*churn).r;
    float strands=.39*channel+.24*plume+.21*filaments+.16*churn;
    float slit=texture2D(grain,vec2(x*.604+warp*.42,.4*t)).r;
    float fringe=edge+.112*(churn-.5)+.07*(plume-.5);
    float coverage=smoothstep(.014,.158,fringe)*smoothstep(0.,.056,edge);
    float density=strands+.125*flecks+.115*coverage+.28*(slit-.6);
    float cut=.337+.116*layer+.09*age;
    float alpha=smoothstep(cut,cut+.23,density)*coverage*(.92-.117*layer);
    float white=smoothstep(.38,.926,strands+.175*(churn-.6)+.163*(slit-.6)+.18*flecks);
    vec3 tint=mix(vec3(.125,.287,.37),vec3(1.05,1.1,1.16),white);
    tint*=.72+.065*layer+.17*plume;
    tint+=flecks*vec3(.15,.16,.17);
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
    float diameter=(.47+1.25*age)*(.61+jet.y);
    eye.xy+=position.xy*diameter;
    gl_Position=projectionMatrix*eye;
    st=uv;
    params=vec3(jet.x,age,smoothstep(0.,.22,age)*(1.-smoothstep(.4,1.,age)));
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
    float fade=1.-smoothstep(.16,.50,length(q));
    float froth=smoothstep(.34,.86,billow+.42*spray);
    vec3 col=mix(vec3(.38,.56,.65),vec3(1.03,1.11,1.18),froth);
    gl_FragColor=vec4(col,params.z*fade*(.041+.48*froth));
   }`
 })
 return (land,d,side,h,span)=>{
  const duration=Math.sqrt(2*(h+1)/9.81)
  for(let layer=0;layer<3;layer++){
   const curtain=grid(64,48,(u,t)=>{
    const s=d+(u-.5)*span*(.91+.095*layer)+.35*layer
    const flow=.21*Math.sin(s*1.87+layer)+.09*Math.sin(s*4.37+layer*3.4)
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
   jets.push(random(),.48+random()*.72,-side*(.33+random()*2.3),(random()-.45)*2.4)
  }
  geo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origins),3))
  geo.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4))
  geo.boundingSphere=new T.Sphere().setFromPoints(Array.from({length:geo.instanceCount},(_,i)=>new T.Vector3().fromArray(origins,i*3)))
  geo.boundingSphere.radius+=5
  object(land,geo,splash).renderOrder=4
 }
}
