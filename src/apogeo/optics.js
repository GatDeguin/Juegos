import * as T from 'three'

// Work in linear HDR up to the last pass. The DOM visor and aim point bypass it.
const vs=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const extract=`
uniform sampler2D frame;
uniform vec2 texel;
varying vec2 st;
void main(){
 vec3 c=vec3(0.);
 for(int i=0;i<4;i++){
  vec2 offset=vec2(i%2,i/2)*2.-1.;
  vec3 s=texture2D(frame,st+offset*texel).rgb;
  float b=max(s.r,max(s.g,s.b));
  c+=s*smoothstep(.56,1.65,b)*.25;
 }
 gl_FragColor=vec4(c,1.);
}`
const spread=`
uniform sampler2D source;
uniform vec2 delta;
varying vec2 st;
void main(){
 vec3 c=texture2D(source,st).rgb*.227027;
 c+=(texture2D(source,st+1.3846*delta).rgb+texture2D(source,st-1.3846*delta).rgb)*.316216;
 c+=(texture2D(source,st+3.2308*delta).rgb+texture2D(source,st-3.2308*delta).rgb)*.07027;
 gl_FragColor=vec4(c,1.);
}`
const scatter=`
uniform sampler2D source,distances;
uniform vec3 sun;
uniform vec2 lens;
uniform float warmth;
varying vec2 st;
float aperture(vec2 p,float extent,float edge){
 float a=atan(p.y,p.x);
 float d=length(p)*cos(mod(a+.3927,.785398)-.3927);
 return 1.-smoothstep(extent-edge,extent+edge,d);
}
// Integrate visibility over the finite solar disc. A truss edge hides
// the optical star and ghosts progressively as the camera passes behind.
float visibleSun(){
 float open=0.;
 vec2 v=vec2(.19,.03);
 for(int i=0;i<15;i++){
  vec2 p=sun.xy+v*.00236/lens;
  open+=step(.999999,textureLod(distances,p,0.).r);
  v=mat2(-.7374,.67549,-.67549,-.7374)*v;
  v*=sqrt(1.+1./(float(i)+.52));
 }
 return open/15.;
}
vec3 glass(vec2 p,float vis){
 float r=length(p);
 vec3 tint=mix(vec3(.89,.95,1.),vec3(1.,.53,.178),warmth);
 // Diffraction spikes in the lens plane, with a short blue horizontal
 // streak and faint reflections between the internal optical elements.
 vec3 light=vec3(0.);
 vec2 v=mat2(.9968,.0799,-.0799,.9968)*p;
 for(int i=0;i<5;i++){
  float k=abs(v.y);
  float spike=.00135/(.00135+k)*exp(-r*(i==0?8.4:16.5));
  light+=vec3(1.,.92,.81)*spike*(.95+.68*exp(-r*37.));
  v=mat2(.809,.587785,-.587785,.809)*v;
 }
 light+=vec3(.25,.53,1.)*(.51*exp(-abs(p.y)*380.)+.12*exp(-abs(p.y)*75.))*exp(-r*5.)*(1.-.71*warmth);
 light+=tint*(.43*exp(-r*8.8)+1.74*exp(-r*29.));
 vec2 axis=(sun.xy-.5)*lens*2.;
 vec2 q=p+axis*1.42;
 light+=vec3(.031,.09,.101)*aperture(q,.026,.009)*.68;
 light+=vec3(.128,.062,.018)*aperture(p+axis*1.84,.065,.014)*.47;
 float ghost=length(p+axis*2.07);
 light+=vec3(.033,.066,.13)*exp(-abs(ghost-.154)*84.)*.28;
 light+=tint*vec3(.13,.06,.017)*exp(-abs(r-.18)*67.)*.28;
 return vis*light;
}
void main(){
 vec3 shafts=vec3(0.);
 vec2 ray=sun.xy-st;
 if(sun.z>0.){
  vec2 p=-ray*lens*2.;
  float vis=warmth<0.?1.:visibleSun();
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<26;i++){
   float t=(float(i)+jitter)*.0375;
   vec3 sampleLight=textureLod(source,st+ray*t,0.).rgb;
   shafts+=min(sampleLight,vec3(2.))*(1.-.75*t);
  }
  shafts*=sun.z*exp(-5.8*length(ray))*.013*(.12+.88*vis);
  if(warmth>=0.)shafts+=glass(p,vis)*sun.z;
 }
 gl_FragColor=vec4(shafts,1.);
}`
const resolve=`
uniform sampler2D frame,distances,bloom,wide,rays;
uniform vec2 texel,clip,lens;
uniform float ao;
uniform vec3 sun;
uniform bool totality;
varying vec2 st;
float viewZ(vec2 p){
 float z=textureLod(distances,p,0.).x;
 return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
}
vec3 viewPoint(vec2 p){return vec3((2.*p-1.)*lens,-1.)*viewZ(p);}
float occlusion(){
 vec3 p=viewPoint(st);
 if(ao==0.||p.z<-.96*clip.y)return 1.;
 vec3 a=viewPoint(st+vec2(texel.x,0.))-p;
 vec3 b=p-viewPoint(st-vec2(texel.x,0.));
 vec3 c=viewPoint(st+vec2(0.,texel.y))-p;
 vec3 d=p-viewPoint(st-vec2(0.,texel.y));
 vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float reach=clamp(-p.z*.062,.025,1.9);
 vec2 scale=vec2(texel.x/texel.y,1.)*reach/(-2.*p.z*lens.y);
 float sum=0.;
 vec2 axis=vec2(.901,.434);
 for(int i=0;i<12;i++){
  vec2 pos=st+scale*axis*(.06+float(i)*.075);
  vec3 v=viewPoint(pos)-p;
  float l=length(v);
  sum+=max(0.,dot(n,v)/max(.00001,l)-.095)*(1.-smoothstep(.02,1.,l/reach));
  axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
 }
 return mix(max(.46,1.-.162*sum),1.,smoothstep(87.,230.,-p.z));
}
// At long range a narrow antenna or handrail can cover only a fraction
// of a pixel. Limit high-contrast glints and follow the local edge in
// linear light. Keep the sky and the nearby instrument lettering sharp.
float perceptual(vec3 c){
 float y=dot(c,vec3(.2126,.7152,.0722));
 return sqrt(max(0.,y/(1.+y)));
}
vec3 distantDetail(){
 vec3 c=texture2D(frame,st).rgb;
 float z=viewZ(st);
 if(z<5.||z>.97*clip.y)return c;
 vec2 x=vec2(texel.x,0.),y=vec2(0.,texel.y);
 vec3 l=textureLod(frame,st-x,0.).rgb,r=textureLod(frame,st+x,0.).rgb;
 vec3 t=textureLod(frame,st+y,0.).rgb,b=textureLod(frame,st-y,0.).rgb;
 float L=perceptual(l),R=perceptual(r),T=perceptual(t),B=perceptual(b),C=perceptual(c);
 float low=min(C,min(min(L,R),min(T,B))),high=max(C,max(max(L,R),max(T,B)));
 if(high-low<.11)return c;
 vec2 tangent=vec2(T-B,L-R);
 vec2 stepUV=texel*tangent/(.021+length(tangent))*.78;
 vec3 along=.5*(textureLod(frame,st+stepUV,0.).rgb+textureLod(frame,st-stepUV,0.).rgb);
 vec3 surrounding=.25*(l+r+t+b);
 float isolated=abs(C-.25*(L+R+T+B));
 vec3 a=mix(along,surrounding,smoothstep(.116,.46,isolated));
 return mix(c,min(a,c+.33),smoothstep(.102,.37,high-low)*.42);
}
void main(){
 vec3 hdr=distantDetail()*occlusion();
 vec3 glare=texture2D(bloom,st).rgb*.122+texture2D(wide,st).rgb*.116+texture2D(rays,st).rgb*.35;
 // Preserve the shadow of the lunar disc at telephoto magnification.
 if(totality){
  vec3 d=normalize(vec3((st-.5)*2.*lens,-1.));
  vec3 s=normalize(vec3((sun.xy-.5)*2.*lens,-1.));
  float r=length(d-s)/.004649;
  if(r<2.&&textureLod(distances,st,0.).r>.999999){
   glare*=.016+.984*smoothstep(.81,1.24,r);
   hdr*=.043+.957*smoothstep(.89,1.03,r);
  }
 }
 hdr+=glare;
 gl_FragColor=vec4(hdr,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function optics(renderer,compact){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const makeImage=count=>new T.WebGLRenderTarget(1,1,{type,count,samples:compact?0:Math.min(4,renderer.capabilities.maxSamples),
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 let image=makeImage(1)
 const buffer=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
 const bright=buffer(),temp=buffer(),blur=buffer(),small=buffer(),wide=buffer(),rays=buffer()
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false
 const mat=(fragmentShader,params)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader,
  uniforms:Object.fromEntries(Object.entries(params).map(([key,value])=>[key,{value}])),
  depthTest:false,depthWrite:false,toneMapped:fragmentShader===resolve})
 const texel=new T.Vector2(),clip=new T.Vector2(),lens=new T.Vector2(),sun=new T.Vector3()
 const highlights=mat(extract,{frame:image.texture,texel})
 const gaussian=mat(spread,{source:null,delta:new T.Vector2()})
 const shafts=mat(scatter,{source:bright.texture,sun,distances:image.depthTexture,lens,warmth:-1})
 const final=mat(resolve,{frame:image.texture,distances:image.depthTexture,bloom:blur.texture,
  wide:wide.texture,rays:rays.texture,texel,clip,lens,sun,totality:false,ao:compact?0:1})
 renderer.toneMapping=T.ACESFilmicToneMapping
 const size=new T.Vector2()
 function draw(m,to){
  quad.material=m;renderer.setRenderTarget(to);renderer.render(quad,cam)
 }
 function spreadPass(from,to,x,y){
  gaussian.uniforms.source.value=from.texture
  gaussian.uniforms.delta.value.set(x/from.width,y/from.height)
  draw(gaussian,to)
 }
 function targets(rt){
  const count=rt?2:1
  if(image.textures.length===count)return
  image.dispose()
  image=makeImage(count)
  final.uniforms.distances.value=image.depthTexture
 }
 const finish=(scene,camera,sunDir,strength,exposure,rt=null,warmth=-1,totality=false)=>{
  targets(rt)
  renderer.getDrawingBufferSize(size)
  if(size.x!==image.width||size.y!==image.height){
    image.setSize(size.x,size.y)
    for(const t of [bright,temp,blur,small,wide,rays]){
     const div=t===small||t===wide?12:4
     t.setSize(Math.ceil(size.x/div),Math.ceil(size.y/div))
    }
    texel.set(1/size.x,1/size.y)
  }
  renderer.toneMappingExposure=exposure
  renderer.setRenderTarget(image);renderer.render(scene,camera)
  clip.set(camera.near,camera.far)
  lens.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
  const lit=rt?rt.apply(image,draw,lens,clip):image.texture
  highlights.uniforms.frame.value=lit;final.uniforms.frame.value=lit
  sun.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
  const front=Math.abs(sun.z)<1.e-6?1.e-6:-sun.z
  final.uniforms.totality.value=totality&&front>0
  sun.set(.5+.5*sun.x/(front*lens.x),.5+.5*sun.y/(front*lens.y),front>0?strength:0)
  if(sun.x<0||sun.x>1||sun.y<0||sun.y>1)sun.z=0
  draw(highlights,bright)
  spreadPass(bright,temp,1,0);spreadPass(temp,blur,0,1)
  spreadPass(blur,small,3,0);spreadPass(small,wide,0,1)
  shafts.uniforms.distances.value=image.depthTexture;shafts.uniforms.warmth.value=warmth
  draw(shafts,rays);draw(final,null)
 }
 // Link the costly variants together before the first draw. Queue the
 // scene with its actual lights and the post passes with their own output
 // colour space. On KHR_parallel_shader_compile this leaves the UI live.
 finish.prepare=async(scene,camera,rt,render,extra=[])=>{
  targets(rt)
  const screen=new T.Scene(),visible=new T.Group()
  for(const material of [...(rt?.passes||[]),...extra,highlights,gaussian,shafts]){
   screen.add(new T.Mesh(quad.geometry,material))
  }
  scene.traverseVisible(o=>{if(o.isMesh||o.isLine||o.isPoints)visible.children.push(o)})
  const prev=renderer.getRenderTarget()
  renderer.setRenderTarget(image)
  const passes=renderer.compileAsync(screen,cam)
  const objects=renderer.compileAsync(visible,camera,scene)
  renderer.setRenderTarget(null)
  const tone=renderer.compileAsync(new T.Mesh(quad.geometry,final),cam)
  renderer.setRenderTarget(prev)
  await Promise.all([passes,objects,tone,rt?.build(true)])
  // Submit the expensive uploads before issuing draws. Otherwise each
  // material's first use can force a wait on the previous batch of draws.
  let start=performance.now()
  const textures=new Set()
  function add(tex){
   if(tex?.isTexture&&!tex.isRenderTargetTexture&&!tex.isDepthTexture)textures.add(tex)
  }
  for(const o of [...visible.children,...screen.children]){
   const mat=o.material
   for(const val of Object.values(mat))add(val)
   for(const u of Object.values(mat.uniforms||{}))add(u.value)
  }
  for(const resource of [...(renderer.info.programs||[]),...textures]){
   if(resource.isTexture)renderer.initTexture(resource)
   else resource.getUniforms?.()
   if(performance.now()-start>15){
    await new Promise(resolve=>setTimeout(resolve,0))
    start=performance.now()
   }
  }
  render()
  // ANGLE may defer work until the first draw. Keep the loading overlay
  // up until it completes so input never gets queued behind that draw.
  const gl=renderer.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(fence){
   gl.flush()
   const limit=performance.now()+12000
   while(performance.now()<limit&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
    await new Promise(resolve=>setTimeout(resolve,16))
   }
   gl.deleteSync(fence)
  }
 }
 return finish
}
