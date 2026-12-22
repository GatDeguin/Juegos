import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import evening from '../../docs/tenis/belfast_sunset_puresky_1k.hdr'
import stops from './exposicion.json'

// Compensación de exposición en tramos de sombra o sol continuo.
// La posición permite rebobinar sin historial ni adaptación acumulada.
function exposure(s){
  const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  const span=(a,b,fade)=>ease((s-a)/fade)*ease((b-s)/fade)
  return 2**(stops.calle*span(26,131,29)+stops.parque*span(196,366,38)+
    stops.plaza*span(460,567,35)+stops.techos*span(562,706,41)+
    stops.cruce*span(709,774,21)+stops.salida*span(758,883,24))
}

// El HDRI ilumina el equipo y el pavimento. La vista de Praga sigue siendo
// el horizonte visible. Ambos se empacan también en la edición sin conexión.
export function lightProbe(scene){
  const rgbe=Uint8Array.from(atob(evening.slice(evening.indexOf(',')+1)),c=>c.charCodeAt(0))
  const {data,width,height,type}=new HDRLoader().parse(rgbe.buffer)
  const env=new T.DataTexture(data,width,height,T.RGBAFormat,type)
  env.colorSpace=T.LinearSRGBColorSpace
  env.minFilter=env.magFilter=T.LinearFilter
  env.flipY=env.needsUpdate=true
  env.mapping=T.EquirectangularReflectionMapping
  scene.environment=env
  scene.environmentIntensity=.32
  scene.environmentRotation.y=-.67
}

// No se acumulan cuadros. Una pausa, una foto y un salto en la repetición
// se resuelven solamente con el color y la profundidad del instante actual.
const vertexShader=`
varying vec2 v;
void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const fragmentShader=`
varying vec2 v;
uniform sampler2D beauty,depth;
uniform vec2 px,frustum,lightUV;
uniform vec2 sensor;
uniform float speed,ev;
uniform mat4 firstRay,lastRay;
uniform vec3 shutter;
uniform float nearClip,farClip;
vec3 eye(vec2 uv){
  float d=texture2D(depth,uv).x;
  float z=nearClip*farClip/(nearClip+(1.-d)*(farClip-nearClip));
  return vec3((2.*uv-1.)*frustum,-1.)*z;
}
vec3 closeEdge(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:-b;}
float contact(vec3 p){
  if(p.z < -54.)return 1.;
  vec3 dx=closeEdge(eye(v+vec2(px.x,0.))-p,eye(v-vec2(px.x,0.))-p);
  vec3 dy=closeEdge(eye(v+vec2(0.,px.y))-p,eye(v-vec2(0.,px.y))-p);
  vec3 n=normalize(cross(dx,dy)+vec3(0.,0.,1e-12));
  float span=clamp(-p.z*.085,.085,.88);
  vec2 stepUV=px*min(46.,span/(-p.z*frustum.y*2.*px.y));
  float occ=0.;
  vec2 axis=vec2(.9239,.3827);
  for(int i=0;i<12;i++){
    float r=(float(i)+1.)/12.;
    vec3 delta=eye(v+axis*stepUV*(.08+.92*r*r))-p;
    float dist=length(delta);
    float cosA=(dot(delta,n)-.001*span)/max(dist,.00001);
    occ+=max(0.,cosA-.095)*(1.-smoothstep(.18,1.1,dist/span));
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
  }
  return mix(1.,max(.48,1.-occ*.151),1.-smoothstep(23.,54.,-p.z));
}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 scatter(vec2 d){
  vec3 c=texture2D(beauty,v+px*d).rgb;
  return c*smoothstep(.50,1.45,luma(c));
}
// Movimiento espacial en el plano del sensor. Los dos extremos incluyen
// traslación, rotación y cambios de focal. No mezclar encima de la bici.
vec3 integrate(vec3 p,vec3 lit,vec4 source){
  if(speed<=0.||source.a<.01||p.z< -155.)return lit;
  vec4 a=firstRay*vec4(p,1.),b=lastRay*vec4(p,1.);
  vec2 span=.5*(b.xy/max(.01,b.w)-a.xy/max(.01,a.w));
  float pixels=length(span/px);
  if(pixels<.38)return lit;
  span*=min(1.,shutter.x/(px.y*720.*pixels));
  vec3 sum=source.rgb;
  float mass=1.;
  for(int i=-4;i<=4;i++){
    if(i==0)continue;
    vec2 at=v+span*(float(i)/9.);
    vec4 q=texture2D(beauty,at);
    float dz=abs(eye(at).z-p.z)/max(.05,-p.z);
    float w=q.a*(1.-smoothstep(shutter.z,2.*shutter.z,dz));
    sum+=w*q.rgb;
    mass+=w;
  }
  float k=shutter.y*source.a*smoothstep(.38,1.75,pixels);
  vec3 ratio=clamp((lit+.018)/(source.rgb+.018),vec3(.53),vec3(1.18));
  return mix(lit,sum/mass*ratio,k);
}
void main(){
  vec3 p=eye(v);
  vec4 source=texture2D(beauty,v);
  vec3 c=source.rgb;
  // Usar la segunda derivada en cada eje. Una baranda fina tiene una
  // curvatura grande en un eje, un destello aislado la tiene en ambos.
  vec3 horiz=(texture2D(beauty,v+vec2(px.x,0.)).rgb+texture2D(beauty,v-vec2(px.x,0.)).rgb)*.5;
  vec3 vert=(texture2D(beauty,v+vec2(0.,px.y)).rgb+texture2D(beauty,v-vec2(0.,px.y)).rgb)*.5;
  vec3 blur=.5*(horiz+vert);
  float ax=abs(luma(c-horiz)),ay=abs(luma(c-vert));
  float spike=smoothstep(.045,.31,min(ax,ay)/(.046+luma(blur)));
  vec3 along=mix(horiz,vert,(ax+.01)/(ax+ay+.02));
  vec3 edge=c+clamp((c-blur)*sensor.x,vec3(-.017),vec3(.048));
  c=max(mix(edge,along,sensor.y*spike),0.)*contact(p);
  c=integrate(p,c,source);
  vec3 glow=scatter(vec2(-4.,3.))+scatter(vec2(3.,4.))+scatter(vec2(-3.,-4.))+scatter(vec2(4.,-3.));
  glow+=.55*(scatter(vec2(9.,4.))+scatter(vec2(-4.,9.))+scatter(vec2(-9.,-4.))+scatter(vec2(4.,-9.)));
  c+=.011*glow;

  // Cada muestra de la columna de luz requiere una abertura real al cielo.
  vec2 uvSun=lightUV-v;
  float angular=length(uvSun*frustum);
  float rays=0.;
  float attenuation=smoothstep(.6,5.,-p.z);
  if(angular<.68&&attenuation>0.){
    for(int i=0;i<12;i++){
      vec2 at=v+uvSun*((float(i)+.5)/12.);
      vec2 border=min(at,1.-at);
      float mask=smoothstep(0.,.05,min(border.x,border.y));
      float sky=smoothstep(82.,156.,-eye(at).z);
      rays+=mask*sky;
    }
    float halo=(1.-smoothstep(0.,.68,angular));
    c+=vec3(1.,.64,.33)*(rays/12.)*attenuation*halo*halo*(.108+1.38*exp(-angular*26.));
  }
  float y=luma(c);
  c*=mix(vec3(.934,.966,1.015),vec3(1.015,1.006,1.012),smoothstep(.014,.50,y));
  c*=1.047-.64*dot(v-.5,v-.5);
  c*=mix(.59,.95,smoothstep(.012,.44,y));
  // Una curva más contrastada en la sombra de los tilos conserva los brillos del cielo.
  c*=mix(.81,1.,smoothstep(.012,.107,y))+.055*smoothstep(.11,.41,y)*(1.-smoothstep(.39,1.,y));
  c*=1.+(ev-1.)*smoothstep(.004,.05,y)*(1.-smoothstep(.42,1.15,y));
  // Curva con hombro suave. Conservar textura en yesos claros y metal.
  vec3 excess=max(c-.54,0.);
  c=min(c,vec3(.54))+.46*excess/(excess+.46);
  c=mix(vec3(luma(c)),c,1.07);
  gl_FragColor=vec4(max(c,0.)+.0007,1.);
  #include <colorspace_fragment>
  #include <dithering_fragment>
}
`

export function optics(engine,cam,profile){
  const hdr=engine.extensions.has('EXT_color_buffer_float')
  const pass=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const solar=new T.Vector3(.81,.245,-1)
  const u={ev:{value:1},lightUV:{value:new T.Vector2()},speed:{value:0},beauty:{value:null},depth:{value:null},px:{value:new T.Vector2()},frustum:{value:new T.Vector2()},
    firstRay:{value:new T.Matrix4()},lastRay:{value:new T.Matrix4()},shutter:{value:new T.Vector3()},sensor:{value:new T.Vector2()},
    nearClip:{value:cam.near},farClip:{value:cam.far}}
  const m=new T.ShaderMaterial({vertexShader,fragmentShader:'#include <common>\n#include <dithering_pars_fragment>\n'+fragmentShader,
    uniforms:u,depthWrite:false,depthTest:false,dithering:true})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),m)
  quad.frustumCulled=false;pass.add(quad)
  let target
  return {
    open:u.firstRay.value,close:u.lastRay.value,
    resize(w,h,low){
      if(low||!hdr){
        target?.dispose();target=null
        u.beauty.value=u.depth.value=null
        return
      }
      if(!target)target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4,
        depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
      target.setSize(w,h)
      u.px.value.set(1/w,1/h)
      u.beauty.value=target.texture;u.depth.value=target.depthTexture
    },
    render(scene,speed,s=0){
      if(!target){engine.render(scene,cam);return}
      const f=Math.tan(cam.fov*Math.PI/360)
      u.frustum.value.set(f*cam.aspect,f)
      solar.set(.81,.245,-1).add(cam.position).project(cam)
      u.lightUV.value.set(.5+.5*solar.x,.5+.5*solar.y)
      u.speed.value=profile.ms>0&&speed>.05?Math.min(1,speed/20):0
      u.shutter.value.set(profile.limit,profile.mix,profile.edge)
      u.sensor.value.set(profile.sharp,profile.aa)
      u.ev.value=exposure(s)
      engine.setRenderTarget(target)
      engine.render(scene,cam)
      engine.setRenderTarget(null)
      engine.render(pass,lens)
    }
  }
}
