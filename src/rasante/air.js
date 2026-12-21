import * as T from 'three'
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
 const walls=[]
 function curtain(x,s,top,height,width,spread,lateral=0){
  const geo=new T.PlaneGeometry(width,height,45,64)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
   const u=pos.getX(i)/width,v=.5-pos.getY(i)/height
   const z=spread*Math.sqrt(v)+.33*Math.sin(u*38+v*2)+rnd()*.11
   const drift=lateral*(1-Math.exp(-Math.sqrt(v)*4))
   pos.setXYZ(i,x+u*width*(1+.58*v)+drift,path(s)+top-v*height,-s-z-lateral*u*.78)
  }
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time,tex:{value:tex}},
   vertexShader:`varying vec2 v; varying float d;
   void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z;gl_Position=projectionMatrix*p;}`,
   fragmentShader:`uniform sampler2D tex; uniform float time; varying vec2 v; varying float d;
   void main(){
    float a=texture2D(tex,vec2(v.x*1.4,v.y*.47+time*.28)).g;
    float b=texture2D(tex,vec2(v.x*.72,v.y*.11+time*.074)).b;
    float strand=texture2D(tex,vec2(3.3*v.x+.018*a,v.y*.38+time*.33)).g;
    float fade=smoothstep(.0,.26,v.y)*(1.-smoothstep(.94,1.,v.y))*(1.-smoothstep(.26,.49,abs(v.x-.5)+.057*strand));
    fade*=.5+.86*strand;
    gl_FragColor=vec4(.73+.36*b,.9+.14*a,1.,clamp(a*.65+b,.1,.96)*fade*(1.-smoothstep(80.,210.,d)));
   }`
  }))
  mesh.renderOrder=3;scene.add(mesh)
  walls.push(mesh)
 }
 curtain(-4.9,1679,3.2,83,2.95,9)
 curtain(-14,2050,-2.2,169,22,36)
 curtain(-19,2050,-2.5,156,9,45)
 curtain(-45,2179,41,219,23,14,32)
 curtain(-40,2175,39,203,9,17,30)
 curtain(-36,2170,32,195,6,21,24)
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
  spray(f,flow)
  time.value=f.t
  origin.value.set(f.x,f.y,-f.s-8)
  intensity.value=clamp((f.speed-10)/50)*(.25+.8*blend(f.s,880,1060)*(1-blend(f.s,2160,2310)))
 }
}
