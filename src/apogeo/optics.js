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
uniform sampler2D source;
uniform vec3 sun;
varying vec2 st;
void main(){
 vec3 shafts=vec3(0.);
 vec2 ray=sun.xy-st;
 if(sun.z>0.){
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<24;i++){
   float t=(float(i)+jitter)*.038;
   vec3 sampleLight=textureLod(source,st+ray*t,0.).rgb;
   shafts+=sampleLight*(1.-.57*t);
  }
  shafts*=sun.z*exp(-4.2*length(ray))*.025;
 }
 gl_FragColor=vec4(shafts,1.);
}`
const resolve=`
uniform sampler2D frame,distances,bloom,wide,rays;
uniform vec2 texel,clip,lens;
uniform float ao;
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
 return max(.46,1.-.162*sum);
}
void main(){
 vec3 hdr=texture2D(frame,st).rgb*occlusion();
 hdr+=texture2D(bloom,st).rgb*.122+texture2D(wide,st).rgb*.116+texture2D(rays,st).rgb*.35;
 gl_FragColor=vec4(hdr,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function optics(renderer,compact){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const image=new T.WebGLRenderTarget(1,1,{type,samples:compact?0:Math.min(4,renderer.capabilities.maxSamples),
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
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
 const shafts=mat(scatter,{source:bright.texture,sun})
 const final=mat(resolve,{frame:image.texture,distances:image.depthTexture,bloom:blur.texture,
  wide:wide.texture,rays:rays.texture,texel,clip,lens,ao:compact?0:1})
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
 return (scene,camera,sunDir,strength,exposure)=>{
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
  sun.copy(sunDir).applyQuaternion(camera.quaternion.clone().invert())
  const front=-sun.z
  sun.set(.5+.5*sun.x/(front*lens.x),.5+.5*sun.y/(front*lens.y),front>0?strength:0)
  if(sun.x<0||sun.x>1||sun.y<0||sun.y>1)sun.z=0
  draw(highlights,bright)
  spreadPass(bright,temp,1,0);spreadPass(temp,blur,0,1)
  spreadPass(blur,small,3,0);spreadPass(small,wide,0,1)
  draw(shafts,rays);draw(final,null)
 }
}
