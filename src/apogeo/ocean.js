import * as T from 'three'
import {acceleration} from './bvh.js'
import {intersections} from './intersections.js'

// Direction, wavelength in metres, vertical amplitude, horizontal choppiness.
const waves=[[.48,.88,7.4,.107,1.5],[-.8,.6,4.1,.067,1.48],[.98,.2,2.3,.045,1.54],
 [-.43,.9,1.29,.026,1.6],[.57,-.82,.76,.013,1.22],[.2,.98,.44,.009,1.2]].map(([x,z,l,a,q])=>{
 const k=2*Math.PI/l
 return new T.Vector4(x*k,z*k,a,q)
})

// Invert horizontal offsets before sampling the surface at a fixed hull point.
export function surfaceY(x,z,t){
 let u=x,v=z,y=0
 for(let pass=0;pass<3;pass++){
  let dx=0,dz=0;y=0
  for(const w of waves){
   const k=Math.hypot(w.x,w.y)
   const phi=u*w.x+v*w.y-Math.sqrt(9.81*k)*t
   const s=w.z*w.w*Math.cos(phi)/k
   y+=w.z*Math.sin(phi);dx+=w.x*s;dz+=w.y*s
  }
  u=x-dx;v=z-dz
 }
 return y
}
// Sample the actual Gerstner field at the waterline. The slope of the
// best-fitting plane gives the pitch and roll equilibrium, with damping
// relative to the moving water instead of a stationary horizontal plane.
export class Waterline{
 constructor(beam,length,stiffness=32,drag=7){
  this.sites=Array.from({length:8},(_,i)=>[beam*Math.cos(i*Math.PI/4),length*Math.sin(i*Math.PI/4)])
  this.beam=beam;this.length=length;this.k=stiffness;this.drag=drag
  this.acc=this.y=this.v=this.roll=this.w=this.pitch=this.r=0
  this.initial=true
 }
 step(t,dt,x,z,yaw=0,impact=null){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  let y=0,roll=0,pitch=0
  for(const [u,v] of this.sites){
   const wave=surfaceY(x+u*c+v*s,z+v*c-u*s,t)
   y+=wave;roll+=u*wave;pitch-=v*wave
  }
  y/=8;roll/=4*this.beam**2;pitch/=4*this.length**2
  if(impact||this.initial){
   this.initial=false
   this.y=y+(impact?.height||0);this.v=-(impact?.speed||0)
   this.pitch=impact?.pitch??pitch;this.roll=impact?.roll??roll
   this.w=impact?.spin||0;this.r=0
   this.lastY=y;this.acc=0
  }
  const h=1/120,waterSpeed=dt?Math.max(-.72,Math.min(.72,(y-this.lastY)/dt)):0
  this.acc+=dt
  while(this.acc>=h-1e-9){
   this.acc-=h
   const dv=this.v-waterSpeed
   const depth=y-this.y
   const contact=Math.min(1,Math.max(0,1+depth*2.1))
   const lift=Math.max(-9.81,depth*this.k-dv*contact*(this.drag+Math.abs(dv)*.9))
   this.load=1+lift/9.81
   this.v+=h*lift
   this.y+=h*this.v
   this.w+=h*((roll-this.roll)*this.k*.86-this.drag*.59*this.w)
   this.r+=h*((pitch-this.pitch)*this.k*.86-this.drag*.59*this.r)
   this.roll+=this.w*h;this.pitch+=this.r*h
  }
  this.lastY=y
  return this
 }
}
export function buoyancy(body){
 const water=new Waterline(2.12,2.12,44,6.6)
 let last=null,runout=0,drift=0
 return (t,dt,q)=>{
  const k=q?.segment,d=q?.descent
  if(k==='canopy'){
   body.position.set(d.drift,d.height+.55,0)
   body.rotation.set(.035*d.wind,-.31,.62*d.swing,'YXZ')
   last=q;return
  }
  let impulse=null
  if(k==='splash'&&last!==q){
   runout=d.drift;drift=.35*d.wind
   impulse={height:.55,speed:d.speed,pitch:.035*d.wind,roll:.62*d.swing,spin:d.swingRate*.62+.39*d.swing}
  }
  if(!q||k==='escape'&&last?.segment!=='splash')runout=drift=0
  last=q
  drift+=dt*(-1.88*runout-2.55*drift)
  runout+=dt*drift
  const x=runout+.084*Math.sin(t*.69),z=.099*Math.cos(t*.83)
  const yaw=-.31+.052*Math.sin(.51*t)
  water.step(t,dt,x,z,yaw,impulse)
  if(q)q.load=water.load??1
  body.position.set(x,water.y-.032,z)
  body.rotation.set(water.pitch,yaw,water.roll,'YXZ')
 }
}
const vs=`
 uniform float time,heading,impact;
 uniform vec3 center;
 uniform vec4 wave[6];
 uniform mat4 mirrorView;
 varying vec3 p,n;
 varying float jac;
 varying vec4 proj;
 void main(){
  float a=heading+(uv.x-.5)*3.58;
  float r=.04+uv.y*uv.y*(23.+pow(uv.y,18.)*920.);
  vec2 base=cameraPosition.xz-vec2(sin(a),cos(a))*r;
  p=vec3(base.x,0.,base.y);
  vec3 tx=vec3(1,0,0),tz=vec3(0,0,1);
  for(int i=0;i<6;i++){
   vec4 w=wave[i];
   float k=length(w.xy);
   vec2 d=w.xy/k;
   float phase=dot(base,w.xy)-sqrt(9.81*k)*time;
   float amp=w.z*(1.-smoothstep(20.,65.,r));
   float c=amp*cos(phase),s=amp*sin(phase);
   p+=vec3(d.x*w.w*c,s,d.y*w.w*c);
   vec3 grad=vec3(-d.x*w.w*s,c,-d.y*w.w*s);
   tx+=grad*w.x;tz+=grad*w.y;
  }
  // Rebounded waves run out from the moving flotation collar.
  vec2 rel=p.xz-center.xz;
  float dist=length(rel),edge=dist-2.35;
  float phase=8.6*edge-3.82*time+.5*sin(dot(rel,vec2(.97,1.72))+time);
  float amp=.052*exp(-1.69*abs(edge))*(1.-smoothstep(.24,1.25,center.y));
  p.y+=amp*(.61+sin(phase));
  vec2 grad=amp*(8.6*cos(phase)-1.69*sign(edge)*(.61+sin(phase)))*rel/max(.01,dist);
  tx.y+=dot(grad,tx.xz);tz.y+=dot(grad,tz.xz);
  if(impact>=0.){
   float rim=edge-2.6*impact;
   float pulse=.48*exp(-1.18*impact-2.81*rim*rim);
   p.y+=pulse;
   vec2 slope=-5.62*rim*pulse*rel/max(.01,dist);
   tx.y+=slope.x;tz.y+=slope.y;
  }
  n=normalize(cross(tz,tx));
  jac=tx.x*tz.z-tx.z*tz.x;
  // Compress the final offshore strip to meet the sky exactly, even
  // viewed from under the canopies at the top of the descent.
  p.y+=cameraPosition.y*smoothstep(540.,940.,r);
  proj=mirrorView*vec4(p.x,0.,p.z,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
export const noiseGLSL=`
 float rand2(vec2 a){
  vec3 q=fract(a.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float noise2(vec2 v){
  vec2 i=floor(v),f=fract(v);
  f=f*f*(3.-2.*f);
  return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),mix(rand2(i+vec2(0,1)),rand2(i+1.),f.x),f.y);
 }
 float fbm(vec2 v){
  float s=0.;
  for(int i=0;i<5;i++){
   s+=noise2(v)*exp2(-1.-float(i));v=mat2(1.67,1.18,-1.18,1.67)*v+13.;
  }
  return s;
 }`
const waterInputs=noiseGLSL+intersections+`
 uniform mat4 hullLocal;
 uniform bool traceHull;
 uniform sampler2D mirror;
 uniform float time,impact;
 uniform vec3 sun,center;
 varying vec3 p,n;
 varying float jac;
 varying vec4 proj;
 uniform sampler2D bouncedLight;
 uniform vec2 screen;
 `
const fs=waterInputs+`
 float shelf(vec2 point){
  float x=point.x;
  float beach=7.62-min(2.95,.356*x*x)+.44*sin(x*1.24)+.22*sin(x*2.77);
  return .255*(beach-point.y);
 }
 float caustic(vec2 st){
  vec2 p=st*3.1+vec2(noise2(st*4.+time*.23),noise2(st*5.-time*.15))*.52;
  vec2 cell=floor(p);
  vec2 nearest=vec2(5.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 id=cell+vec2(i,j);
   vec2 seed=id+.5+.408*sin(time*.8+vec2(rand2(id),rand2(id+4.57))*6.28);
   float d=distance(p,seed);
   nearest=vec2(min(d,nearest.x),min(max(d,nearest.x),nearest.y));
  }
  return exp(-17.*(nearest.y-nearest.x));
 }
 void main(){
  vec3 V=normalize(cameraPosition-p);
  float r=distance(cameraPosition,p);
  vec2 coord=p.xz;
  float swell=noise2(coord*3.-time*.25);
  vec2 shift=vec2(time*.68,time*.42);
  vec2 ripple=vec2(noise2(coord*16.+shift),noise2(coord*19.-shift))-.5;
  ripple+=.4*(vec2(noise2(coord*44.-shift),noise2(coord*37.+shift))-.5);
  vec3 N=normalize(n+vec3(ripple.x,0.,ripple.y)*.176*(1.-smoothstep(6.,23.,r)));
  float facing=clamp(dot(V,N),0.,1.);
  float fresnel=.034+.966*pow(1.-facing,4.5);
  vec2 st=proj.xy/proj.w*.5+.5;
  vec3 rn=mix(n,N,.42);
  st+=vec2(dot(rn.xz,vec2(-V.z,V.x)),dot(rn.xz,V.xz))*vec2(.109,.105)*min(1.,6./r);
  vec3 reflected=textureLod(mirror,clamp(st,.002,.998),1.43+.85*swell).rgb;
  // Optical path to the sloping sand shelf, including refraction.
  float d=length(coord-center.xz);
  float depth=max(.06,shelf(coord)+.13*swell+p.y);
  vec3 transmission=refract(-V,N,.75);
  float path=depth/max(.2,-transmission.y);
  vec2 sand=coord;
  if(traceHull&&depth<4.){
   for(int j=0;j<3;j++){
    sand=coord+transmission.xz*path;
    path=max(.026,(shelf(sand)+.12*noise2(3.*sand)+p.y)/max(.2,-transmission.y));
   }
  }
  vec3 absorb=exp(-path*vec3(1.8,.64,.5));
  float lattice=depth<2.7?caustic(sand*.47+N.xz*.063):0.;
  vec3 bottom=vec3(.43,.44,.28)*(.54+.87*lattice*exp(-depth)+.26*swell);
  vec3 water=mix(vec3(.008,.082,.117),bottom,absorb);
  float occluder=smoothstep(2.18,2.83,d);
  vec2 axis=normalize(sun.xz),rel=coord-center.xz;
  float shadow=1.-.75*(1.-smoothstep(1.3,2.52,abs(dot(vec2(-axis.y,axis.x),rel))))*
   smoothstep(-1.,1.,dot(-rel,axis))*(1.-smoothstep(4.,11.,d));
  if(traceHull){
   // Reconstruct the glossy component separately from foam and sun glints.
   // Use a small footprint tied to the ripples, in screen pixels.
   vec2 tile=gl_FragCoord.xy/screen;
   vec2 stepUV=vec2(1.+.8*swell)/vec2(textureSize(bouncedLight,0));
   vec4 light=textureLod(bouncedLight,tile,0.)*.32;
   light+=textureLod(bouncedLight,tile+stepUV*vec2(.87,.49),0.)*.17;
   light+=textureLod(bouncedLight,tile-stepUV*vec2(.87,.49),0.)*.17;
   light+=textureLod(bouncedLight,tile+stepUV*vec2(-.49,.87),0.)*.17;
   light+=textureLod(bouncedLight,tile-stepUV*vec2(-.49,.87),0.)*.17;
   float range=1.-smoothstep(11.,32.,d);
   reflected=mix(reflected,light.rgb,range);
   // Sun and sky illuminate the sand through a finite patch of the
   // moving surface. Expand that footprint away from the collar.
   float blur=clamp((d-2.35)*.83,0.,3.96);
   float diffuseShadow=textureLod(bouncedLight,tile,blur).a;
   shadow=mix(1.,mix(light.a,diffuseShadow,.91),range);
   if(d<3.98){
    vec3 start=(hullLocal*vec4(p,1.)).xyz;
    vec3 through=mat3(hullLocal)*transmission;
    Hit wet=emptyHit(path);
    if(walk(start,through,station,false,wet)){
     water=mix(vec3(.008,.082,.117),baseColor(wet)*vec3(.28,.47,.53),exp(-wet.t*vec3(2.8,1.24,1.15)));
    }
   }
  }
  water*=shadow*(.25+.75*occluder);
  vec3 color=mix(water,reflected,.19+.8*fresnel);
  float sunGlint=max(0.,dot(reflect(-V,N),sun));
  color+=vec3(1.,.54,.23)*shadow*(7.*pow(sunGlint,1150.)+.31*pow(sunGlint,42.));
  float churn=fbm(coord*12.+ripple*.55+shift*.35);
  float foam=1.-smoothstep(.4,.72,jac+.3*(churn-.5));
  foam+=1.-smoothstep(.055,.39,abs(d-2.42+.13*swell-.07*sin(4.*time+coord.x*3.)));
  foam+=1.-smoothstep(.01,.34,depth);
  foam=clamp(foam,0.,1.)*smoothstep(.29,.75,churn)*.92*(1.-smoothstep(16.,38.,r));
  if(impact>=0.){
   float front=d-2.35-2.6*impact+.63*(swell-.5);
   float wash=(1.-smoothstep(.26,1.46,abs(front)))*smoothstep(.13,.66,churn);
   foam=max(foam,wash*(1.-smoothstep(.41,3.27,impact)));
  }
  color=mix(color,vec3(.77,.84,.81)*(.51+.49*shadow),foam);
  color=mix(color,vec3(.47,.44,.405),1.-exp(-.013*max(0.,r-12.)));
  // The near-field wave grid flattens towards the horizon. Recover
  // high frequency glints and the dark water below a descending camera.
  if(cameraPosition.y>5.){
   float along=dot(coord,normalize(sun.xz));
   vec2 sea=vec2(coord.x-.46*coord.y,along);
   float wind=fbm(sea*vec2(.09,.58)+time*.45);
   float fleck=noise2(sea*vec2(.46,2.91)+wind+time);
   float shine=pow(max(dot(normalize(-V.xz),normalize(sun.xz)),0.),46.);
   vec3 distant=mix(vec3(.015,.074,.125),vec3(.36,.53,.60),wind*(.35+fleck*.51));
   distant+=vec3(1.,.62,.28)*shine*pow(max(0.,wind+.39*fleck),5.)*2.1;
   float air=exp(-.0013*max(0.,r-44.))*smoothstep(.0,.135,V.y);
   color=mix(color,mix(vec3(.47,.44,.405),distant,air),smoothstep(5.,27.,cameraPosition.y));
  }
  gl_FragColor=vec4(color,1.);
 }`

// Reflected and solar rays share the buoyant craft frame. A broader
// footprint reduces sparkle as a wave crosses the thin recovery collar.
const castWater=waterInputs+`
 void main(){
  vec3 V=normalize(cameraPosition-p);
  float r=distance(cameraPosition,p);
  vec2 coord=p.xz;
  float d=length(coord-center.xz);
  if(d>32.)discard;
  vec2 shift=vec2(time*.68,time*.42);
  vec2 ripple=vec2(noise2(coord*12.+shift),noise2(coord*15.-shift))-.5;
  vec3 N=normalize(n+vec3(ripple.x,0.,ripple.y)*.058*(1.-smoothstep(6.,23.,r)));
  vec2 st=proj.xy/proj.w*.5+.5;
  st+=vec2(dot(N.xz,vec2(-V.z,V.x)),dot(N.xz,V.xz))*vec2(.109,.105)*min(1.,6./r);
  vec3 radiance=textureLod(mirror,clamp(st,.002,.998),1.84).rgb;
  vec3 start=(hullLocal*vec4(p,1.)).xyz;
  vec3 beam=mat3(hullLocal)*sun;
  float shadow=1.;
  if(d<29.&&dot(start.xz,beam.xz)<2.52){
   Hit blocker=emptyHit(30.);
   if(walk(start,beam,station,true,blocker))shadow=.46;
  }
  vec3 bounced=mat3(hullLocal)*reflect(-V,N);
  if(dot(start.xz,bounced.xz)<0.){
   Hit hit=emptyHit(36.);
   if(walk(start,bounced,station,false,hit)){
    vec3 base=baseColor(hit),normal=normalize(hit.normal);
    float sunlit=max(dot(normal,beam),0.);
    float rim=pow(max(0.,1.+dot(normal,bounced)),3.);
    float glint=pow(max(0.,dot(reflect(bounced,normal),beam)),74.);
    vec3 illum=vec3(.55,.48,.47)+vec3(1.31,.731,.32)*sunlit;
    radiance=base*illum+vec3(1.,.43,.18)*glint*1.7+vec3(.094,.157,.21)*rim;
   }
  }
  gl_FragColor=vec4(radiance,shadow);
 }`
export function ocean(renderer,scene,camera,uniforms,compact,craft){
 const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirror=new T.PerspectiveCamera(),matrix=new T.Matrix4(),size=new T.Vector2()
 const heading={value:0}
 const hullLocal=new T.Matrix4()
 const returnPass=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const u={bouncedLight:{value:returnPass.texture},screen:{value:size},hullLocal:{value:hullLocal},traceHull:{value:false},bvh:{value:null},facets:{value:null},layers:{value:null},station:{value:new T.Vector2()}}
 const mat=new T.ShaderMaterial({uniforms:{...uniforms,...u,wave:{value:waves},mirror:{value:target.texture},mirrorView:{value:matrix},heading},
  vertexShader:vs,fragmentShader:fs,side:T.DoubleSide})
 const rays=new T.ShaderMaterial({uniforms:mat.uniforms,vertexShader:vs,fragmentShader:castWater,side:T.DoubleSide})
 const geo=new T.PlaneGeometry(1,1,compact?164:320,compact?162:294)
 const sea=new T.Mesh(geo,mat);sea.frustumCulled=false;scene.add(sea)
 const plane=new T.Plane(),clip=new T.Vector4(),far=new T.Vector4()
 const look=new T.Vector3()
 const reflect=(yaw,trace,loadStep)=>{
  u.traceHull.value=trace
  if(trace){
   craft.body.updateMatrixWorld(true)
   hullLocal.copy(craft.body.matrixWorld).invert()
   if(!u.bvh.value){
    const tree=acceleration([[craft.shell]],hullLocal)
    u.bvh.value=tree.bounds;u.facets.value=tree.faces;u.layers.value=tree.albedo
    u.station.value=tree.ranges[0]
   }
  }
  heading.value=yaw
  renderer.getDrawingBufferSize(size)
  target.setSize(Math.ceil(size.x/(compact?3:2)),Math.ceil(size.y/(compact?3:2)))
  mirror.copy(camera);mirror.position.y*=-1
  mirror.up.set(0,-1,0)
  camera.getWorldDirection(look);look.y*=-1
  mirror.lookAt(look.add(mirror.position));mirror.updateMatrixWorld()
  matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  // Use the sea plane as the reflected camera's oblique near plane.
  // The reflected and direct views can then share their PBR programs.
  plane.setComponents(0,1,0,0).applyMatrix4(mirror.matrixWorldInverse)
  const p=mirror.projectionMatrix.elements,n=plane.normal
  clip.set(n.x,n.y,n.z,plane.constant)
  far.set((Math.sign(n.x)+p[8])/p[0],(Math.sign(n.y)+p[9])/p[5],-1,(1+p[10])/p[14])
  clip.multiplyScalar(2/clip.dot(far))
  p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
  sea.visible=false
  craft.shell.visible=!trace
  renderer.setRenderTarget(target);renderer.render(scene,mirror)
  renderer.setRenderTarget(null);sea.visible=true;craft.shell.visible=true
  if(trace){
   const budget=compact?145000:qualityBudget(loadStep)
   const scale=Math.min(.67,Math.sqrt(budget/(size.x*size.y)))
   returnPass.setSize(Math.ceil(size.x*scale),Math.ceil(size.y*scale))
   sea.material=rays
   renderer.setRenderTarget(returnPass);renderer.render(sea,camera)
   renderer.setRenderTarget(null);sea.material=mat
   renderer.shadowMap.needsUpdate=true
  }
 }
 reflect.rays=rays
 return reflect
}
const qualityBudget=step=>[510000,310000,224000,155000][step]
