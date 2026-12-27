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
  shot:{value:frame.texture},dip:{value:0},side:{value:0},grain:U.grain,haze:{value:0},runtime:{value:0},pulse:{value:0},res:{value:size},wet:{value:0},speed:{value:0},clock:{value:0},seed:{value:0},
  mistMap:{value:scatter.texture},glowMap:{value:blur.texture},effects:{value:0},toneMappingExposure:{value:1.03}
 }
 const film=pass(`
   #include <tonemapping_pars_fragment>
   varying vec2 tc;
   uniform sampler2D shot,mistMap,glowMap,grain;
   uniform float haze,runtime,pulse,dip,side;
   uniform vec2 res;
   uniform float wet,speed,clock,seed,effects;
   vec3 hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1139,.1173,.1031));
    q+=dot(q,q.yzx+19.19);
    return fract((q.xxy+q.yxx)*q.zyx);
   }
   // Each patch of liquid has a pinned upper rim and a moving lower bulb.
   // Staggered birth times keep fresh spray and draining beads independent.
   vec4 beads(vec2 p,float scale,float speedOfFall,float id){
    vec2 cell=p*scale;
    vec2 key=floor(cell);
    vec3 rnd=hash(key+id);
    float age=fract(runtime*speedOfFall+4.66*rnd.z);
    float life=smoothstep(0.,.085,age)*(1.-smoothstep(.74,1.,age));
    float slide=age*age*(.19+.26*rnd.y);
    vec2 q=fract(cell)-vec2(.5,.71)+vec2(.54,.19)*(rnd.xy-.5);
    q.y+=slide;
    q.x+=.021*sin(17.*q.y+42.*rnd.z)+.006*sin(38.*q.y+.7*id);
    float r=.042+.129*pow(rnd.y,3.);
    float trail=(1.-smoothstep(.012,.038,abs(q.x)))*smoothstep(.035,.13,q.y)*(1.-smoothstep(slide,slide+.08,q.y));
    q.y*=.82-.12*rnd.z+.09*sin(q.x*14.);
    vec2 norm=q/r;
    float d=length(norm);
    float weight=life*smoothstep(.21,.45,rnd.x);
    float body=(1.-smoothstep(.64,1.14,d))*weight;
    float rim=body*smoothstep(.29,.88,d);
    return vec4(norm*body*(.48+rnd.y*.52),body+.22*weight*trail,rim);
   }
   // Small entrained air pockets catch the bright surface above the eye.
   // Larger bubbles rise faster and their caps wobble under drag.
   float bubbles(vec2 p,float scale,float speed){
    vec2 v=p*scale-vec2(.14*sin(5.*runtime+4.*p.y),runtime*speed);
    vec3 h=hash(floor(v));
    vec2 q=fract(v)-.5+(h.xy-.5)*.61;
    q.x+=.024*sin(runtime*7.+h.z*22.);
    q.y*=1.24+.21*sin(runtime*13.+h.x*26.);
    vec2 local=q/(.036+.129*h.z*h.z);
    float d=length(local);
    float rim=smoothstep(.46,.94,d)*(1.-smoothstep(.94,1.21,d));
    float glint=1.-smoothstep(.07,.39,length(local-vec2(.26,.57)));
    return (rim*(.2+.57*max(local.y,0.))+glint)*smoothstep(.34,.87,h.y);
   }
   void main(){
    vec2 xy=tc-.5;
    vec2 p=xy*vec2(res.x/res.y,1.);
    float edge=smoothstep(.12,.64,length(xy));
    vec4 drop=vec4(0.);
    vec2 film=vec2(0.);
    float veil=0.;
    if(wet>.005){
     float deposit=smoothstep(.035,.74,wet);
     drop=beads(p,10.,.27,13.)*.87+beads(p,25.,.43,7.)*.58;
     drop+=beads(p,16.,.24,51.)*.38*smoothstep(.45,.92,wet);
     drop*=deposit*(.16+1.19*edge);
     if(pulse>.002){
      vec2 runoff=p+vec2(.008*sin(p.y*8.+2.*clock),.084*clock*clock);
      drop+=beads(runoff,7.5,.054,seed)*pulse*(.22+edge);
      drop+=beads(runoff,40.,.15,seed+17.)*pulse*.54;
      vec4 flow=textureLod(grain,vec2(p.x*.93,p.y*.34+clock*.32),2.5);
      float runoffLine=smoothstep(.18,.9,edge+flow.g*.35+(.4-p.y)*.18);
      float splash=pulse*(.73+.46*pulse)*smoothstep(.23,.73,flow.r+edge*.19)*(.24+1.16*runoffLine);
      film=(flow.gb-.5)*.051*splash;
      veil=splash*.21;
     }
    }
    vec2 uv=clamp(tc-drop.xy*vec2(res.y/res.x,1.)*.041+film,.001,.999);
    float flood=0.,line=0.;
    if(dip>0.){
     vec4 wash=textureLod(grain,p*vec2(.65,1.4)+vec2(.18*runtime,.37*runtime),1.65);
     float y=xy.y+side*.148*xy.x+.084*(wash.r-.5)+.018*sin(p.x*16.+runtime*8.)+.76-1.52*dip;
     flood=1.-smoothstep(-.046,.057,y);
     line=exp(-abs(y)*52.);
     uv=clamp(uv+(wash.gb-.5)*(.024*flood+.17*line),.001,.999);
    }
    vec2 v=xy*edge*speed*.017;
    vec3 col=texture2D(shot,uv).rgb;
    vec3 blur=texture2D(shot,uv-v*.55).rgb+texture2D(shot,uv-v).rgb;
    col=mix(col,blur*.5,.48*edge);
    float halo=clamp(drop.z,0.,1.);
    col*=1.-.24*drop.w-.09*halo;
    col+=vec3(.77,.9,1.)*(.035*halo+drop.w*(.086+.79*max(0.,-drop.y-.18)));
    col=mix(col,vec3(.57,.75,.79),veil+haze*edge*.103);

    if(effects>.5){
     vec4 fog=texture2D(mistMap,uv);
     col=col*fog.a+fog.rgb+.118*texture2D(glowMap,uv).rgb;
    }
    if(dip>0.){
     vec2 q=p+vec2(.074*side*runtime,0.);
     vec3 ambient=vec3(.007,.11,.151)+vec3(.04,.28,.27)*pow(tc.y,2.);
     float shaft=texture2D(grain,q*vec2(1.63,.24)+runtime*.13).r;
     float air=bubbles(q,6.,5.6)*.7+bubbles(q,17.,9.4)*.78+bubbles(q,39.,12.3)*.69;
     vec3 submerged=ambient*(.66+.72*shaft)+min(col,vec3(1.8))*vec3(.067,.42,.45);
     submerged+=vec3(.46,.85,.94)*air;
     col=mix(col,submerged,flood)+line*vec3(.21,.41,.39);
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
 function finish(f,calm,detailed,still){
  uniforms.dip.value=still?0:f.dip
  uniforms.side.value=f.spillSide
  ctx.depthRange(0,1)
  const elapsed=Math.max(0,f.t-f.sprayAt)
  uniforms.speed.value=calm?0:Math.min(1.6,Math.max(0,(Math.hypot(f.speed,f.airSpeed)-11)/18)+f.landing*.58)
  uniforms.wet.value=calm?0:f.wet
  uniforms.haze.value=calm?0:f.mist+.25*f.wet
  uniforms.pulse.value=calm?0:f.film*Math.min(1,elapsed*14)
  uniforms.clock.value=Math.min(1.5,elapsed)
  uniforms.runtime.value=f.t
  uniforms.seed.value=Math.floor(f.sprayS)+22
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
