import * as T from 'three'
import {sunMist} from './sunlight.js'
import {path} from './flight.mjs'
import {bouncePass,rayResolve} from './raytrace.js'

// Resolve a short virtual shutter from camera-space velocity and scene depth.
// No history textures: orbit, replays, camera cuts and seeking stay deterministic.
export function flightLens(engine,sunField,vapour){
 const gl=engine.getContext()
 const hdr=engine.extensions.has('EXT_color_buffer_float')
 if(!hdr)return null
 const msaa=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
 const size=new T.Vector2(),velocity=new T.Vector3(),optics=new T.Vector4()
 let target,glow,buffer,mist,bounce
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={image:{value:null},distanceMap:{value:null},pixel:{value:new T.Vector2()},
  velocity:{value:velocity},optics:{value:optics}}
 const vertexShader=`
  varying vec2 tc;
  void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
 `
 // Integrate broad glare at one sixth of the linear resolution. Filter the
 // linear highlights before tonemapping so the snow retains its own detail.
 const source={value:null},stride={value:new T.Vector2()}
 const bright=new T.ShaderMaterial({
  uniforms:{image:uniforms.image,pixel:uniforms.pixel},depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:`
   uniform sampler2D image;
   uniform vec2 pixel;
   varying vec2 tc;
   void main(){
    vec3 glow=vec3(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
     vec3 c=texture2D(image,tc+pixel*vec2(float(x),float(y))*2.).rgb;
     float key=max(c.r,.69*c.g+.31*c.b);
     glow+=min(c,vec3(2.5))*smoothstep(.36,.89,key);
    }
    gl_FragColor=vec4(glow/9.,1.);
   }`
 })
 const blur=new T.ShaderMaterial({
  uniforms:{source,stride},depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:`
   uniform sampler2D source;
   uniform vec2 stride;
   varying vec2 tc;
   void main(){
    vec3 c=.227027*texture2D(source,tc).rgb;
    vec2 d=stride*1.384615;
    c+=.316216*(texture2D(source,tc+d).rgb+texture2D(source,tc-d).rgb);
    d=stride*3.230769;
    c+=.070270*(texture2D(source,tc+d).rgb+texture2D(source,tc-d).rgb);
    gl_FragColor=vec4(c,1.);
   }`
 })
 const airTime={value:0},baseHeight={value:0}
 const shafts=sunMist({sunField,vapour,airTime,baseHeight,eyeToWorld:{value:null},distanceMap:uniforms.distanceMap,optics:uniforms.optics},vertexShader)
 uniforms.toneMappingExposure={value:.80}
 uniforms.bloom={value:null}
 uniforms.mist={value:null}
 uniforms.traceEnabled={value:false}
 uniforms.rayLight={value:null}
 const rays=bouncePass(uniforms,vertexShader)
 const resolve=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:`
   #include <tonemapping_pars_fragment>
   uniform sampler2D image,distanceMap,bloom,mist;
   uniform vec2 pixel;
   uniform vec3 velocity;
   uniform vec4 optics;
   varying vec2 tc;
   ${rayResolve}
   float brightness(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
   vec3 halo(vec2 offset){
    vec3 c=texture2D(image,tc+pixel*offset).rgb;
    return min(c,vec3(2.))*smoothstep(.43,1.17,brightness(c));
   }
   float viewDepth(vec2 uv){
    float raw=texture2D(distanceMap,uv).r;
    return optics.z/(1.-raw*(1.-optics.z/optics.w));
   }
   // Opposing horizons cancel on a slope. Reject unrelated surfaces across
   // a silhouette and fade distant terrain before depth precision falls off.
   float horizon(vec2 dv,float z,float radius){
    vec2 h=z-vec2(viewDepth(tc+dv),viewDepth(tc-dv));
    vec2 slope=h*inversesqrt(h*h+vec2(radius*radius));
    float edge=max(abs(h.x),abs(h.y));
    return max(0.,slope.x+slope.y-.085)*(1.-smoothstep(2.1,5.3,edge/radius));
   }
   float contact(float z){
    float reach=1.-smoothstep(5.,19.,z);
    if(reach<.001)return 1.;
    float r=max(.0085,6.*pixel.y/optics.y);
    vec2 d=.5*optics.xy*r;
    float a=horizon(vec2(d.x,0.),z,z*r)+horizon(vec2(0.,d.y),z,z*r);
    vec2 diag=2.14*d;
    a+=.69*(horizon(diag,z,3.*z*r)+horizon(vec2(-diag.x,diag.y),z,3.*z*r));
    return 1.-reach*min(.46,.23*a);
   }
   void main(){
    float z=viewDepth(tc);
    vec2 p=tc-.5;
    vec2 du=(.5*velocity.xy*optics.xy+p*velocity.z)/max(1.,z);
    float peripheral=smoothstep(.12,.5,length(p));
    // Exclude the attached suit and helmet, preserve the centre of the line.
    du*=peripheral*smoothstep(4.,5.4,z)*min(1.,18./max(.01,length(du/pixel)));
    vec3 rgb=texture2D(image,tc).rgb;
    if(dot(du,du)>1.e-7){
     vec3 sum=rgb;
     for(int i=1;i<=3;i++){
      vec2 dv=du*(float(i)/6.);
      sum+=texture2D(image,tc+dv).rgb+texture2D(image,tc-dv).rgb;
     }
     rgb=mix(rgb,sum/7.,.83);
    }
    rgb*=contact(z)*secondaryLight(z);
    vec4 shaft=texture2D(mist,tc);
    float hz=min(136.,z);
    float edge=abs(hz-shaft.w)/max(3.,hz);
    float cover=(1.-smoothstep(.04,.43,edge))*smoothstep(2.,7.,hz);
    rgb+=cover*(shaft.rgb-rgb*min(.14,shaft.b*.51));
    vec3 scatter=halo(vec2(2.,1.))+halo(vec2(-1.,2.))+halo(vec2(-2.,-1.))+halo(vec2(1.,-2.));
    vec3 broad=texture2D(bloom,tc).rgb;
    rgb+=scatter*vec3(.009,.008,.007)+broad*vec3(.27,.205,.168);
    rgb*=1.-.48*dot(p,p);
    // One RRT/ODT fit after all HDR effects, never on the reflection pass.
    rgb=max(vec3(0.),rgb);
    vec3 mapped=ACESFilmicToneMapping(rgb+.012*exp(-rgb*11.));
    float lum=brightness(mapped);
    vec3 col=mix(vec3(lum),mapped,.98);
    col*=mix(vec3(.97,.996,1.036),vec3(1.05,1.,.957),smoothstep(.08,.68,lum));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    gl_FragColor.rgb+=grain*.009;
   }
  `
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),resolve)
 scene.add(quad)
 function release(){
  target?.dispose();glow?.dispose();buffer?.dispose();mist?.dispose();bounce?.dispose()
  bounce=uniforms.rayLight.value=null
  target=glow=buffer=mist=source.value=uniforms.bloom.value=uniforms.mist.value=null
  uniforms.image.value=uniforms.distanceMap.value=null
 }
 function resize(enabled){
  if(!enabled){
   release()
   return
  }
  engine.getDrawingBufferSize(size)
  if(target?.width===size.x&&target.height===size.y)return
  release()
  glow=new T.WebGLRenderTarget(Math.ceil(size.x/6),Math.ceil(size.y/6),{type:T.HalfFloatType,depthBuffer:false})
  buffer=glow.clone()
  mist=new T.WebGLRenderTarget(Math.ceil(size.x/3),Math.ceil(size.y/3),{type:T.HalfFloatType,depthBuffer:false})
  uniforms.mist.value=mist.texture
  uniforms.bloom.value=glow.texture
  target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,
   samples:msaa?.includes(2)?2:0,depthTexture:new T.DepthTexture(size.x,size.y)})
  uniforms.image.value=target.texture;uniforms.distanceMap.value=target.depthTexture
  uniforms.pixel.value.set(1/size.x,1/size.y)
 }
 function render(world,cam,f,shutter,trace){
  const c=Math.cos(f.pitch)
  velocity.set(c*Math.sin(f.yaw),Math.sin(f.pitch),-c*Math.cos(f.yaw))
  // A short daylight shutter retains small joints in the rock when the
  // camera skims a wall. The projected blur still scales with depth and speed.
  velocity.transformDirection(cam.matrixWorldInverse).multiplyScalar(shutter?f.speed/460:0)
  optics.set(cam.projectionMatrix.elements[0],cam.projectionMatrix.elements[5],cam.near,cam.far)
  try{
   engine.setRenderTarget(target);engine.render(world,cam)
   uniforms.traceEnabled.value=trace
   if(trace){
    if(!bounce){
     bounce=new T.WebGLRenderTarget(Math.ceil(size.x/2),Math.ceil(size.y/2),{type:T.HalfFloatType,depthBuffer:false})
     uniforms.rayLight.value=bounce.texture
    }
    rays.orient(cam)
    quad.material=rays.material
    engine.setRenderTarget(bounce);engine.render(scene,camera)
   }
   shafts.uniforms.eyeToWorld.value=cam.matrixWorld
   airTime.value=f.t
   baseHeight.value=path(f.s)
   quad.material=shafts
   engine.setRenderTarget(mist);engine.render(scene,camera)
   quad.material=bright
   engine.setRenderTarget(glow);engine.render(scene,camera)
   quad.material=blur
   source.value=glow.texture;stride.value.set(1/glow.width,0)
   engine.setRenderTarget(buffer);engine.render(scene,camera)
   source.value=buffer.texture;stride.value.set(0,1/glow.height)
   engine.setRenderTarget(glow);engine.render(scene,camera)
  }finally{engine.setRenderTarget(null);quad.material=resolve}
  engine.render(scene,camera)
 }
 return {resize,render}
}
