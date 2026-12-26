import * as T from 'three'

// Direction, wavelength in metres, vertical amplitude, horizontal choppiness.
const waves=[[.48,.88,7.4,.107,1.5],[-.8,.6,4.1,.067,1.48],[.98,.2,2.3,.045,1.54],
 [-.43,.9,1.29,.026,1.6],[.57,-.82,.76,.013,1.22],[.2,.98,.44,.009,1.2]].map(([x,z,l,a,q])=>{
 const k=2*Math.PI/l
 return new T.Vector4(x*k,z*k,a,q)
})

// Invert horizontal offsets before sampling the surface at a fixed hull point.
function surfaceY(x,z,t){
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
export function buoyancy(body){
 const samples=Array.from({length:12},(_,i)=>[Math.sin(i*Math.PI/6)*2.12,Math.cos(i*Math.PI/6)*2.12])
 let heave=0,roll=0,pitch=0,vy=0,vx=0,vz=0
 return (t,dt)=>{
  const x=.084*Math.sin(t*.69),z=.099*Math.cos(t*.83)
  let lift=0,mx=0,mz=0
  for(const [u,v] of samples){
   const depth=surfaceY(x+u,z+v,t)-heave-u*roll+v*pitch
   lift+=depth;mx-=v*depth;mz+=u*depth
  }
  const h=Math.min(.05,dt)
  vy+=(lift*3.8-7*vy)*h;vx+=(mx*1.42-5*vx)*h;vz+=(mz*1.42-5*vz)*h
  heave+=vy*h;pitch+=vx*h;roll+=vz*h
  body.position.set(x,heave-.032,z)
  body.rotation.set(pitch,-.31+.052*Math.sin(.51*t),roll,'ZXY')
 }
}
const vs=`
 uniform float time,heading;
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
  n=normalize(cross(tz,tx));
  jac=tx.x*tz.z-tx.z*tz.x;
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
const fs=noiseGLSL+`
 uniform sampler2D mirror;
 uniform float time;
 uniform vec3 sun,center;
 varying vec3 p,n;
 varying float jac;
 varying vec4 proj;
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
  float beach=7.62-min(2.95,.356*p.x*p.x)+.44*sin(p.x*1.24)+.22*sin(p.x*2.77);
  float depth=max(.06,(beach-p.z)*.255+.13*swell+p.y);
  float path=depth/max(.2,-refract(-V,N,.75).y);
  vec3 absorb=exp(-path*vec3(1.8,.64,.5));
  float lattice=depth<2.7?caustic(coord*.47+N.xz*.063):0.;
  vec3 bottom=vec3(.43,.44,.28)*(.54+.87*lattice*exp(-depth)+.26*swell);
  vec3 water=mix(vec3(.008,.082,.117),bottom,absorb);
  float occluder=smoothstep(2.06,2.66,d);
  vec2 axis=normalize(sun.xz),rel=coord-center.xz;
  float shadow=1.-.75*(1.-smoothstep(1.3,2.52,abs(dot(vec2(-axis.y,axis.x),rel))))*
   smoothstep(-1.,1.,dot(-rel,axis))*(1.-smoothstep(4.,11.,d));
  water*=shadow*(.25+.75*occluder);
  vec3 color=mix(water,reflected,.19+.8*fresnel);
  float sunGlint=max(0.,dot(reflect(-V,N),sun));
  color+=vec3(1.,.54,.23)*shadow*(7.*pow(sunGlint,1150.)+.31*pow(sunGlint,42.));
  float churn=fbm(coord*12.+ripple*.55+shift*.35);
  float foam=1.-smoothstep(.4,.72,jac+.3*(churn-.5));
  foam+=1.-smoothstep(.03,.33,abs(d-2.42+.12*swell));
  foam+=1.-smoothstep(.01,.34,depth);
  foam=clamp(foam,0.,1.)*smoothstep(.29,.75,churn)*.92*(1.-smoothstep(16.,38.,r));
  color=mix(color,vec3(.77,.84,.81)*(.51+.49*shadow),foam);
  color=mix(color,vec3(.47,.44,.405),1.-exp(-.013*max(0.,r-12.)));
  gl_FragColor=vec4(color,1.);
 }`

export function ocean(renderer,scene,camera,uniforms,compact){
 const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirror=new T.PerspectiveCamera(),matrix=new T.Matrix4(),size=new T.Vector2()
 const heading={value:0}
 const mat=new T.ShaderMaterial({uniforms:{...uniforms,wave:{value:waves},mirror:{value:target.texture},mirrorView:{value:matrix},heading},
  vertexShader:vs,fragmentShader:fs,side:T.DoubleSide})
 const geo=new T.PlaneGeometry(1,1,compact?164:320,compact?162:294)
 const sea=new T.Mesh(geo,mat);sea.frustumCulled=false;scene.add(sea)
 const plane=new T.Plane(new T.Vector3(0,1,0),0)
 const look=new T.Vector3()
 return yaw=>{
  heading.value=yaw
  renderer.getDrawingBufferSize(size)
  target.setSize(Math.ceil(size.x/(compact?3:2)),Math.ceil(size.y/(compact?3:2)))
  mirror.copy(camera);mirror.position.y*=-1
  mirror.up.set(0,-1,0)
  camera.getWorldDirection(look);look.y*=-1
  mirror.lookAt(look.add(mirror.position));mirror.updateMatrixWorld()
  matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  // Render only the half-space above the mean sea surface.
  sea.visible=false
  const prev=renderer.clippingPlanes
  renderer.clippingPlanes=[plane]
  renderer.setRenderTarget(target);renderer.render(scene,mirror)
  renderer.clippingPlanes=prev;renderer.setRenderTarget(null);sea.visible=true
 }
}
