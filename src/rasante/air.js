import * as T from 'three'
import {waterfalls} from './falls.js'
import {slipstream} from './slipstream.js'
import {rng,clamp,blend,path} from './flight.mjs'

// Sunlit drifting spray and two crests of moving water. All particles are in world space.
export function atmosphere(scene,tex){
 const spray=slipstream(scene)
 const rnd=rng(929)
 const mistGeo=new T.BufferGeometry(),flakes=[]
 for(let i=0;i<1300;i++)flakes.push(rnd(),rnd(),rnd())
 mistGeo.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
 const time={value:0},origin={value:new T.Vector3()},intensity={value:1}
 const particles=new T.Points(mistGeo,new T.ShaderMaterial({
  uniforms:{time,origin,intensity},transparent:true,depthWrite:false,
  vertexShader:`
  uniform float time,intensity;
  uniform vec3 origin;
  varying float a;
  void main(){
   vec3 box=vec3(32.,26.,58.);
   vec3 falling=vec3(time*.6,-time*.75,0.);
   vec3 p=origin+mod(position*box+falling-origin,box)-box*.5;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float z=-mv.z;
   a=.78*intensity*smoothstep(.48,3.,z)*(1.-smoothstep(10.,25.,z));
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(20./max(1.,z),1.,7.);
  }`,
  fragmentShader:`varying float a;
  void main(){gl_FragColor=vec4(1.,.965,.875,a*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}`
 }))
 particles.frustumCulled=false;particles.renderOrder=4;scene.add(particles)
 const falls=waterfalls(scene,tex,time)
 const fog=new T.Group();scene.add(fog)
 const cloud=new T.ShaderMaterial({
  uniforms:{tex:{value:tex},time},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 tc; varying float depth;void main(){tc=uv;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec2 tc;varying float depth;uniform sampler2D tex;uniform float time;
  void main(){
   float n=texture2D(tex,tc*.33+vec2(time*.005,0.)).b;
   float fade=(1.-smoothstep(.02,.49,length(tc-.5)))*smoothstep(0.,8.,depth)*(1.-smoothstep(140.,320.,depth));
   gl_FragColor=vec4(mix(vec3(.68,.86,1.),vec3(1.,.84,.72),tc.y),(.09+.34*n)*fade*(.42+.58*smoothstep(.16,.77,tc.y)));
  }`
 })
 for(const [x,s,y,w,h] of [[14,132,-28,154,65],[-11,257,-36,128,81],[-18,1672,-11,51,38],[-6,1680,-23,56,52],[23,1718,-9,90,15],[-6,2083,-22,108,53],[12,2100,-58,195,90],[-35,2170,-70,185,110],[-31,2170,-41,92,79],[-15,2190,-85,107,74],[45,2434,-40,210,110],[0,3660,-15,171,31],[0,3990,-35,481,125]]){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),cloud);m.position.set(x,path(s)+y,-s);m.renderOrder=5;fog.add(m)
 }
 return (f,flow)=>{
  fog.visible=f.id!=='pass'
  spray(f,flow);falls(f)
  time.value=f.t
  origin.value.set(f.x,f.y,-f.s-8)
  intensity.value=clamp((f.speed-10)/50)*(.25+.8*blend(f.s,880,1060)*(1-blend(f.s,2160,2310)))
 }
}
