import * as T from 'three'
import {light} from './lighting.js'

const vertexShader=`
 varying vec2 tc;
 void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
`

// Screen-space ambient occlusion and shadowed, single-scattering fog.
// The two depth ranges keep the paddle and bow in front of crests while
// retaining linearizable world depth behind them. No temporal history.
const volume=light+`
 varying vec2 tc;
 uniform sampler2D depthMap,grain;
 uniform float time,dark;
 uniform vec2 res,clipRange;
 uniform mat4 worldFromClip;
 float eyeZ(float d){
  float depth=d<.125?d*8.:(d-.125)/.875;
  return (clipRange.x*clipRange.y)/(clipRange.y-depth*(clipRange.y-clipRange.x));
 }
 float horizon(vec2 delta,float z,float radius){
  float sampleZ=eyeZ(textureLod(depthMap,tc+delta,0.).r);
  float gap=(z-sampleZ)/radius;
  return clamp(gap,-1.,1.)*(1.-smoothstep(.45,1.35,abs(gap)));
 }
 void main(){
  float d=texture2D(depthMap,tc).r;
  float z=eyeZ(d);
  float radius=clamp(z*.092,.057,1.46);
  float pixelRadius=clamp(radius*res.y*.52/z,2.,58.);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float ao=0.;
  if(z<95.){
   vec2 v=vec2(cos(3.14*jitter),sin(3.14*jitter));
   for(int i=0;i<5;i++){
    vec2 delta=v*(.15+.166*float(i))*pixelRadius/res;
    ao+=max(0.,horizon(delta,z,radius)+horizon(-delta,z,radius)-.038);
    v=mat2(.362,.932,-.932,.362)*v;
   }
  }
  float scatter=0.,density=0.;
  if(d>=.125){
   vec4 endPoint=worldFromClip*vec4(2.*tc-1.,(d-.125)/.875*2.-1.,1.);
   vec3 ray=endPoint.xyz/endPoint.w-cameraPosition;
   float reach=min(73.,length(ray));
   vec3 dir=normalize(ray);
   float phase=.49+2.32*pow(max(0.,dot(dir,sunlight)),4.);
   for(int i=0;i<10;i++){
    vec3 p=cameraPosition+dir*reach*(float(i)+jitter)*.1;
    float low=exp(-max(0.,p.y-cameraPosition.y)*.12);
    float fog=texture2D(grain,p.xz*.024+p.y*.013+time*vec2(.01,-.006)).r;
    float stepTau=low*(.3+fog)*reach*.000127;
    density+=stepTau;
    scatter+=stepTau*visibility(lightUV(p))*phase;
   }
  }
  vec3 tint=mix(vec3(.38,.57,.69),vec3(.027,.18,.25),dark);
  vec3 haze=tint*density*.4+(1.-dark)*vec3(1.,.87,.62)*scatter;
  gl_FragColor=vec4(haze,1.-min(.41,ao*.201+density*.33));
 }
`

// Prefilter high radiance before the film curve, then blur at quarter scale.
const glow=`
 varying vec2 tc;
 uniform sampler2D source;
 uniform vec2 axis;
 uniform float threshold;
 vec3 tap(vec2 uv){
  vec3 c=texture2D(source,uv).rgb;
  float l=max(c.r,max(c.g,c.b));
  return min(c,vec3(5.))*mix(1.,smoothstep(.87,1.55,l),threshold);
 }
 void main(){
  vec3 c=tap(tc)*.227;
  c+=.316*(tap(tc+axis*1.385)+tap(tc-axis*1.385));
  c+=.0705*(tap(tc+axis*3.231)+tap(tc-axis*3.231));
  gl_FragColor=vec4(c,1.);
 }
`

export function lens(gl,U,cam){
 const ctx=gl.getContext(),hdr=gl.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const frame=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const small=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
 const scatter=small(),bright=small(),blur=small()
 const size=new T.Vector2(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad)
 const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,vertexShader,fragmentShader})
 const worldFromClip=new T.Matrix4()
 const fog=pass(volume,{...U,res:{value:size},worldFromClip:{value:worldFromClip},depthMap:{value:frame.depthTexture},clipRange:{value:new T.Vector2(cam.near,cam.far)}})
 const horizontal=pass(glow,{source:{value:frame.texture},axis:{value:new T.Vector2()},threshold:{value:1}})
 const vertical=pass(glow,{source:{value:bright.texture},axis:{value:new T.Vector2()},threshold:{value:0}})
 const uniforms={
  shot:{value:frame.texture},res:{value:size},wet:{value:0},speed:{value:0},clock:{value:0},seed:{value:0},
  mistMap:{value:scatter.texture},glowMap:{value:blur.texture},effects:{value:0},toneMappingExposure:{value:1.03}
 }
 const film=pass(`
   #include <tonemapping_pars_fragment>
   varying vec2 tc;
   uniform sampler2D shot,mistMap,glowMap;
   uniform vec2 res;
   uniform float wet,speed,clock,seed,effects;
   vec3 hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1139,.1173,.1031));
    q+=dot(q,q.yzx+19.19);
    return fract((q.xxy+q.yxx)*q.zyx);
   }
   vec3 beads(vec2 p,float scale,float age,float id){
    p*=scale;
    vec2 cell=floor(p);
    vec3 rnd=hash(cell+id);
    vec2 q=fract(p)-.5+.51*(rnd.xy-.5);
    q.y+=age*.2*(rnd.x-.45);
    float r=(.04+.17*rnd.z*rnd.z)*smoothstep(.0,.39,1.-age)*smoothstep(.21,.34,rnd.y);
    q.x*=1.+.14*(rnd.x-.5);
    q.y*=.77+.29*rnd.y;
    q.x+=.009*sin(q.y*29.+rnd.x*23.);
    q.y+=.015*sin(q.x*22.+rnd.y*22.);
    q.x+=.005*sin(q.y*49.+rnd.z*7.);
    float d=length(q);
    float k=1.-smoothstep(r*.51,r+.004,d);
    return vec3(q*k,k);
   }
   void main(){
    vec2 xy=tc-.5;
    vec2 p=(tc-.5)*vec2(res.x/res.y,1.);
    float edge=smoothstep(.12,.67,length(xy));
    vec3 drop=vec3(0.);
    if(wet>.0){
     p.y+=.048*clock*clock;
     drop=beads(p,9.,clock,seed)+beads(p,22.,clock,seed+7.)*.79+beads(p,41.,clock,seed+2.)*.52;
     drop*=min(1.,wet*2.8)*(.19+.9*edge);
    }
    vec2 uv=tc-drop.xy*.21;
    vec2 v=xy*edge*speed*.012;
    vec3 col=texture2D(shot,uv).rgb;
    vec3 blur=texture2D(shot,uv-v*.55).rgb+texture2D(shot,uv-v).rgb;
    col=mix(col,blur*.5,.55*edge);
    float halo=clamp(drop.z,0.,1.);
    col*=1.-.11*halo;
    col+=vec3(.88,.96,1.)*halo*(.042+max(0.,-drop.y)*3.55+max(0.,drop.y-.046)*3.4);

    if(effects>.5){
     vec4 fog=texture2D(mistMap,uv);
     col=col*fog.a+fog.rgb+.118*texture2D(glowMap,uv).rgb;
    }
    // Retain a small amount of the original toe for visibility under rocks.
    vec3 mapped=ACESFilmicToneMapping(max(col,0.));
    mapped=mix(mapped,min(col,1.),.23+.31*(1.-smoothstep(.0,.19,max(col.r,max(col.g,col.b)))));
    gl_FragColor=vec4(linearToOutputTexel(vec4(mapped,1.)).rgb,1.);
   }`,uniforms)
 function draw(target,material){
  quad.material=material;gl.setRenderTarget(target);gl.render(scene,camera)
 }
 function begin(detailed){
  gl.getDrawingBufferSize(size)
  const samples=detailed&&hdr?4:0
  if(frame.samples!==samples){frame.samples=samples;frame.dispose()}
  frame.setSize(size.x,size.y)
  gl.setRenderTarget(frame)
  ctx.depthRange(.125,1)
 }
 function near(){ctx.depthRange(0,.125)}
 let lastWet=0,at=-80,amount=0,start=-1
 function finish(f,calm,detailed){
  ctx.depthRange(0,1)
  if(f.t<start-.2){lastWet=0;at=-80}
  start=f.t
  if(f.impact>lastWet+.04){at=f.t;amount=f.impact;uniforms.seed.value=Math.floor(f.s)}
  lastWet=f.impact
  const elapsed=f.t-at
  uniforms.speed.value=calm?0:Math.min(1,Math.max(0,(f.speed-13)/17))
  uniforms.wet.value=calm?0:Math.max(0,amount-elapsed*.65)
  uniforms.clock.value=Math.min(1,elapsed*.65/Math.max(.01,amount))
  uniforms.effects.value=detailed?1:0
  if(detailed){
   worldFromClip.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
   camera.position.copy(cam.position)
   scatter.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2))
   bright.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4))
   blur.setSize(bright.width,bright.height)
   horizontal.uniforms.axis.value.set(1/bright.width,0)
   vertical.uniforms.axis.value.set(0,1/bright.height)
   draw(scatter,fog);draw(bright,horizontal);draw(blur,vertical)
  }
  draw(null,film)
 }
 return {begin,near,finish}
}
