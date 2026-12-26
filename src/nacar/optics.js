import * as T from 'three'
import {bubblePass} from './bubbles.js'

// Orthographic projection shared by the sun pass, the medium and the surface shaders.
export const sun=new T.Vector3(.34,.9,-.31).normalize()
export const lightGLSL=`
uniform sampler2D sunDepth,flux;
uniform mat4 sunView,fromSun;
uniform float penumbra;
uniform vec3 toSun;
const vec2 kernel[8]=vec2[8](vec2(.18,.25),vec2(-.47,-.11),vec2(.55,-.31),vec2(-.31,.64),
  vec2(-.2,-.72),vec2(.73,.43),vec2(-.88,.29),vec2(.32,-.91));

vec3 sunlight(vec3 p,vec3 n,out float visibility){
  vec3 sc=(sunView*vec4(p+.034*n,1.)).xyz*.5+.5;
  float edge=smoothstep(.39,.49,max(abs(sc.x-.5),abs(sc.y-.5)));
  visibility=1.;
  if(edge>=1.)return vec3(0.);
  float bias=.00038+.00062*(1.-abs(dot(toSun,n)));
  float lit=0.;
  vec3 bounced=vec3(0.);
  for(int i=0;i<8;i++){
    vec2 offset=kernel[i];
    lit+=step(sc.z-bias,textureLod(sunDepth,sc.xy+offset*penumbra,0.).r);
    // Approximate one diffuse bounce from nearby texels of the reflective shadow map.
    vec2 uv=sc.xy+offset*vec2(.064,.046);
    vec3 q=(fromSun*vec4(uv*2.-1.,textureLod(sunDepth,uv,0.).r*2.-1.,1.)).xyz;
    vec3 delta=q-p;
    float power=max(0.,dot(n,delta))*max(0.,-dot(toSun,delta)+.38);
    bounced+=textureLod(flux,uv,0.).rgb*power/pow(.3+dot(delta,delta),2.);
  }
  visibility=mix(lit*.125,1.,edge);
  return bounced*.55*(1.-edge);
}`

const fullscreen=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const depthGLSL=`
uniform sampler2D zTex;
uniform vec2 clipRange,lens,pixel;
float viewZ(vec2 uv){
  float z=textureLod(zTex,uv,0.).x;
  return clipRange.x/(1.-z*(1.-clipRange.x/clipRange.y));
}
vec3 positionAt(vec2 uv){return vec3((uv*2.-1.)*lens,-1.)*viewZ(uv);}
`

// Integrate the sun through suspended particulate matter up to the actual opaque depth.
const volumeGLSL=depthGLSL+`
uniform mat4 eyeWorld,sunView;
uniform sampler2D sunDepth,wave;
uniform float travel,time,deep;
varying vec2 vUv;
void main(){
  vec3 p=positionAt(vUv);
  float farEnd=min(length(p),43.);
  vec3 ray=mat3(eyeWorld)*normalize(p);
  vec3 origin=eyeWorld[3].xyz;
  float stepSize=farEnd/16.;
  // Stationary stratification avoids diagonal patterns through long water columns.
  vec3 h=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  float jitter=.06+.88*fract((h.x+h.y)*h.z);
  float light=0.,density=0.;
  float column=(ray.x-.36*ray.y)/max(.16,.95-ray.y);
  float shafts=texture2D(wave,vec2(column*.75,time*.018)).g;
  shafts=.72*shafts+.28*texture2D(wave,vec2(column*3.4,time*-.02)).g;
  shafts=pow(smoothstep(.29,.84,shafts),2.35);
  for(int i=0;i<16;i++){
    float d=stepSize*(float(i)+jitter);
    vec3 samplePos=origin+ray*d;
    vec3 uvw=(sunView*vec4(samplePos,1.)).xyz*.5+.5;
    float openSky=step(uvw.z-.0008,textureLod(sunDepth,uvw.xy,0.).x);
    if(max(abs(uvw.x-.5),abs(uvw.y-.5))>.495)openSky=.65;
    vec2 q=(samplePos.xz-vec2(0.,travel)-samplePos.y*vec2(.378,-.344))*.062;
    float clouds=textureLod(wave,q+vec2(.013,.018)*time,1.).g;
    float scatter=textureLod(wave,q*2.83-vec2(.019,.008)*time,1.).g;
    float streak=pow(smoothstep(.36,.79,clouds*.62+.38*scatter),2.);
    float haze=exp(-max(samplePos.y+4.8,0.)*.61)*(.5+scatter);
    float path=exp(-.083*d)*stepSize;
    density+=path*haze;
    light+=openSky*path*(.008+.195*streak+.18*shafts)*(.65+clouds);
  }
  float toward=pow(max(0.,dot(ray,normalize(vec3(.34,.9,-.65)))),4.);
  vec3 beams=mix(vec3(.096,.36,.54),vec3(.043,.116,.27),deep)*light*(.16+toward);
  gl_FragColor=vec4(beams+density*vec3(.002,.006,.011),1.);
}`

// Use the same exposure and grade on the reef and on its image through the air.
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 film=gl_FragColor.rgb;
  float luma=dot(film,vec3(.2126,.7152,.0722));
  gl_FragColor.rgb=clamp((mix(vec3(luma),film,1.21)-.4)*1.055+.383,0.,1.);`

// Depth discontinuities use the closer derivative so silhouettes do not bleed into the sand.
const compose=depthGLSL+`
uniform sampler2D frameTex,scatterTex,glowTex;
varying vec2 vUv;
float ambient(vec3 p){
  if(-p.z>28.)return 1.;
  vec3 left=positionAt(vUv-vec2(pixel.x,0.))-p,right=positionAt(vUv+vec2(pixel.x,0.))-p;
  vec3 up=positionAt(vUv+vec2(0.,pixel.y))-p,down=positionAt(vUv-vec2(0.,pixel.y))-p;
  vec3 n=normalize(cross(abs(left.z)<abs(right.z)?-left:right,abs(up.z)<abs(down.z)?up:-down));
  float radius=clamp(-p.z*.12,.027,.68);
  vec2 disk=radius/(-2.*p.z*lens);
  vec2 dir=vec2(.89,.456);
  float ao=0.;
  for(int i=0;i<12;i++){
    vec3 v=positionAt(vUv+disk*dir*(.10+float(i)*.075))-p;
    float d=length(v);
    ao+=max(0.,dot(n,v)/max(d,.0001)-.08)*(1.-smoothstep(.07*radius,1.6*radius,d));
    dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
  }
  return 1.-min(.52,ao*.155)*(1.-smoothstep(10.,20.,-p.z));
}
void main(){
  vec3 p=positionAt(vUv);
  vec3 color=texture2D(frameTex,vUv).rgb;
  color*=ambient(p);
  vec2 s=1.8*pixel;
  vec3 mist=.27*texture2D(scatterTex,vUv).rgb;
  mist+=.1825*(texture2D(scatterTex,vUv+s.xy).rgb+texture2D(scatterTex,vUv-s.xy).rgb
               +texture2D(scatterTex,vUv+vec2(s.x,-s.y)).rgb+texture2D(scatterTex,vUv+vec2(-s.x,s.y)).rgb);
  color+=mist+texture2D(glowTex,vUv).rgb*.19;
  gl_FragColor=vec4(max(vec3(0.),color),1.);
  ${finish}
}`
const extract=`
uniform sampler2D frameTex;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 uv=vUv+pixel*vec2(i<2?-1.:1.,i%2==0?-1.:1.);
    vec3 c=clamp(texture2D(frameTex,uv).rgb,vec3(0.),vec3(6.));
    sum+=c*smoothstep(.74,1.47,max(max(c.r,c.g),c.b));
  }
  gl_FragColor=vec4(sum*.25,1.);
}`
const blur=`
uniform sampler2D image;
uniform vec2 delta;
varying vec2 vUv;
void main(){
  vec3 c=texture2D(image,vUv).rgb*.227;
  for(int i=-1;i<=1;i+=2){
    vec2 stepUV=float(i)*delta;
    c+=texture2D(image,vUv+stepUV*1.385).rgb*.3162;
    c+=texture2D(image,vUv+stepUV*3.231).rgb*.0703;
  }
  gl_FragColor=vec4(c,1.);
}`

export function optics(renderer,scene,camera,uniforms,bubbleSeeds){
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.91
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const mobile=matchMedia('(pointer:coarse)').matches
  let size=mobile?768:1536
  const sunlight=new T.OrthographicCamera(-13,13,17,-17,.2,56)
  const mirror=camera.clone()
  sunlight.layers.set(1)
  mirror.layers.set(1)
  const shadow=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
  const makeTarget=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer})
  const main=makeTarget(true),reflected=makeTarget(true),haze=makeTarget(),glow=makeTarget(),temp=makeTarget()
  main.depthTexture=new T.DepthTexture(1,1)
  main.samples=mobile||!hdr?0:Math.min(2,renderer.capabilities.maxSamples)
  const shared={
    ...uniforms,eyeWorld:{value:camera.matrixWorld},frameTex:{value:main.texture},
    zTex:{value:main.depthTexture},scatterTex:{value:haze.texture},glowTex:{value:glow.texture},
    clipRange:{value:new T.Vector2(camera.near,camera.far)},lens:{value:new T.Vector2()},pixel:{value:new T.Vector2()}
  }
  const bubbles=bubblePass(renderer,camera,shared,bubbleSeeds,depthGLSL,finish)
  const shader=(fragmentShader,variables={})=>new T.ShaderMaterial({
    uniforms:{...shared,...variables},vertexShader:fullscreen,fragmentShader,depthWrite:false,depthTest:false})
  const volume=shader(volumeGLSL),composite=shader(compose),bright=shader(extract)
  const blurX=shader(blur,{image:{value:glow.texture},delta:{value:new T.Vector2()}})
  const blurY=shader(blur,{image:{value:temp.texture},delta:{value:new T.Vector2()}})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),composite)
  quad.frustumCulled=false
  const flatCamera=new T.Camera()
  function pass(target,mat){
    renderer.setRenderTarget(target)
    quad.material=mat
    renderer.render(quad,flatCamera)
  }
  const focus=new T.Vector3()
  const casters=[],terrain=[]
  scene.traverse(obj=>{
    if(obj.material?.sunMaterial){
      obj.layers.enable(1)
      if(obj.userData.far)terrain.push({obj,main:obj.geometry})
      casters.push([obj,obj.material,obj.material.sunMaterial])
    }
  })
  uniforms.penumbra.value=2.45/size
  uniforms.reflection.value=reflected.texture
  uniforms.toSun.value.copy(sun)
  function resize(quality='high'){
    const eco=quality==='eco',balanced=quality==='medium',ultra=quality==='ultra'
    size=eco?640:balanced?1024:ultra?2048:1536
    shadow.setSize(size,size)
    uniforms.penumbra.value=2.45/size
    const samples=eco||balanced||!hdr?0:Math.min(ultra?4:2,renderer.capabilities.maxSamples)
    if(samples!==main.samples){main.dispose();main.samples=samples}
    const {width:w,height:h}=renderer.domElement
    main.setSize(w,h)
    const step=eco?3:2
    haze.setSize(Math.ceil(w/step),Math.ceil(h/step))
    const mirrorScale=eco?6:balanced?4:ultra?2:3
    reflected.setSize(Math.ceil(w/mirrorScale),Math.ceil(h/mirrorScale))
    glow.setSize(Math.ceil(w/4),Math.ceil(h/4));temp.setSize(glow.width,glow.height)
    shared.pixel.value.set(1/w,1/h)
    shared.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    blurX.uniforms.delta.value.set(1.18/glow.width,0)
    blurY.uniforms.delta.value.set(0,1.18/glow.height)
  }
  function render(){
    const travel=uniforms.travel.value
    focus.set(0,0,-11+travel% (34/size))
    sunlight.position.copy(focus).addScaledVector(sun,26)
    sunlight.lookAt(focus)
    sunlight.updateMatrixWorld()
    uniforms.sunView.value.multiplyMatrices(sunlight.projectionMatrix,sunlight.matrixWorldInverse)
    uniforms.fromSun.value.copy(uniforms.sunView.value).invert()
    for(const tile of terrain){
      tile.main=tile.obj.geometry
      tile.obj.geometry=tile.obj.userData.far
    }
    for(const [obj,,mat] of casters)obj.material=mat
    renderer.setRenderTarget(shadow)
    renderer.render(scene,sunlight)
    for(const [obj,mat] of casters)obj.material=mat
    uniforms.sunDepth.value=shadow.depthTexture
    uniforms.flux.value=shadow.texture

    mirror.copy(camera,false)
    mirror.layers.set(1)
    mirror.position.y=2*uniforms.level.value-camera.position.y
    mirror.rotation.x=-camera.rotation.x
    mirror.rotation.z=-camera.rotation.z
    mirror.updateMatrixWorld()
    uniforms.reflectView.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    uniforms.mirrorPass.value=true
    renderer.setRenderTarget(reflected)
    renderer.setClearColor(0x186293)
    renderer.render(scene,mirror)
    uniforms.mirrorPass.value=false
    for(const tile of terrain)tile.obj.geometry=tile.main
    renderer.setRenderTarget(main)
    renderer.render(scene,camera)
    pass(haze,volume)
    pass(glow,bright)
    pass(temp,blurX)
    pass(glow,blurY)
    pass(null,composite)
    bubbles()
  }
  async function compile(){
    const jobs=[]
    // Submit GPU programs in the same target colour space as the actual draw.
    renderer.setRenderTarget(main)
    jobs.push(renderer.compileAsync(scene,camera))
    for(const [object,,material] of casters)object.material=material
    renderer.setRenderTarget(shadow)
    jobs.push(renderer.compileAsync(scene,sunlight))
    for(const [object,material] of casters)object.material=material
    for(const material of [volume,bright,blurX,blurY,composite]){
      if(material===composite)renderer.setRenderTarget(null)
      quad.material=material
      jobs.push(renderer.compileAsync(quad,flatCamera))
    }
    await Promise.all(jobs)
  }
  return {render,resize,compile}
}
