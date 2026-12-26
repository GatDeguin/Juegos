import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import evening from '../../docs/tenis/belfast_sunset_puresky_1k.hdr'
import stops from './exposicion.json'
import {reflections} from './reflections.js'
import {makeRayTracer,resolveRay,wetNormal} from './ray-tracing.js'
import {bloom} from './bloom.js'
import {aerialPerspective,atmosphere} from './atmosphere.js'
import {grit} from './surfaces.js'
import {sunDirection} from './lighting.js'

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
  scene.environmentIntensity=.42
  scene.environmentRotation.y=-.67
}

// No se acumulan cuadros. Una pausa, una foto y un salto en la repetición
// se resuelven solamente con el color y la profundidad del instante actual.
const vertexShader=`
varying vec2 v;
void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const cameraGLSL=`
varying vec2 v;
uniform sampler2D beauty,depth;
uniform vec2 px,frustum,lightUV;
uniform mat4 eyeToWorld;
uniform vec3 sunlight;
uniform float nearClip,farClip;
vec3 eye(vec2 uv){
  float d=texture2D(depth,uv).x;
  float z=nearClip*farClip/(nearClip+(1.-d)*(farClip-nearClip));
  return vec3((2.*uv-1.)*frustum,-1.)*z;
}
`
const geometryGLSL=cameraGLSL+`
vec3 closeEdge(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:-b;}
vec3 surfaceNormal(vec2 uv,vec3 p){
  vec3 dx=closeEdge(eye(uv+vec2(px.x,0.))-p,eye(uv-vec2(px.x,0.))-p);
  vec3 dy=closeEdge(eye(uv+vec2(0.,px.y))-p,eye(uv-vec2(0.,px.y))-p);
  return normalize(cross(dx,dy)+vec3(0.,0.,1e-12));
}
`
const streetShader=geometryGLSL+wetNormal+resolveRay+reflections+`
float contact(vec3 p,out vec3 n,out vec3 indirect){
  indirect=vec3(0.);
  n=vec3(0.,0.,1.);
  if(p.z < -54.)return 1.;
  n=surfaceNormal(v,p);
  float span=clamp(-p.z*.085,.085,.88);
  vec2 stepUV=px*min(46.,span/(-p.z*frustum.y*2.*px.y));
  float occ=0.;
  vec2 axis=vec2(.9239,.3827);
  for(int i=0;i<12;i++){
    float r=(float(i)+1.)/12.;
    vec2 uv=v+axis*stepUV*(.08+.92*r*r);
    vec3 delta=eye(uv)-p;
    float dist=length(delta);
    float cosA=(dot(delta,n)-.001*span)/max(dist,.00001);
    float weight=max(0.,cosA-.095)*(1.-smoothstep(.18,1.1,dist/span));
    occ+=weight;
    // Primer rebote difuso local. El entorno HDR aporta la luz fuera de campo.
    if(weight>.01)indirect+=weight*min(texture2D(beauty,uv).rgb,vec3(1.65));
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
  }
  return mix(1.,max(.39,1.-occ*.21),1.-smoothstep(23.,54.,-p.z));
}
void main(){
  vec3 p=eye(v);
  vec4 source=texture2D(beauty,v);
  vec3 n,indirect;
  float ao=contact(p,n,indirect);
  vec3 rgb=reflectedStreet(source.rgb,p,n,source.a);
  vec3 bounce=indirect*sqrt(max(source.rgb,vec3(0.)))*.058*(1.-smoothstep(23.,54.,-p.z));
  gl_FragColor=vec4(rgb*ao+bounce,min(source.a,1.));
}
`
const fragmentShader=cameraGLSL+aerialPerspective+`
uniform vec2 sensor;
uniform float speed,ev;
uniform mat4 firstRay,lastRay;
uniform vec3 shutter;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
uniform sampler2D smallGlow,largeGlow;
vec3 halo(sampler2D tex,vec2 d){
  return .25*(texture2D(tex,v+d).rgb+texture2D(tex,v-d).rgb+
              texture2D(tex,v+vec2(-d.y,d.x)).rgb+texture2D(tex,v+vec2(d.y,-d.x)).rgb);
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
  c=max(mix(edge,along,sensor.y*spike),0.);
  c=integrate(p,c,source);
  vec3 glow=halo(smallGlow,px*vec2(4.,2.));
  vec3 wash=halo(largeGlow,px*vec2(-5.,12.));
  c+=.076*glow+.079*wash;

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
    float strength=1.-smoothstep(0.,.68,angular);
    c+=vec3(1.,.59,.26)*(rays/12.)*attenuation*strength*strength*(.225+2.25*exp(-angular*26.));
  }
  vec3 direction=mat3(eyeToWorld)*normalize(p);
  float forward=pow(max(0.,dot(direction,sunlight)),5.);
  c=sunlightInAir(c,p,forward);
  float y=luma(c);
  c*=mix(vec3(.86,.98,1.104),vec3(1.024,1.003,.972),smoothstep(.025,.42,y));
  c*=1.066-.81*dot(v-.5,v-.5);
  c*=mix(1.02,.955,smoothstep(.02,.53,y));
  c*=1.+(ev-1.)*smoothstep(.004,.05,y)*(1.-smoothstep(.42,1.15,y));
  // La única conversión ACES se hace sobre el HDR compuesto, antes de sRGB.
  gl_FragColor=vec4(max(c,0.)+vec3(.003,.004,.006),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
}
`

export function optics(engine,cam,profile,shadow,world){
  const hdr=engine.extensions.has('EXT_color_buffer_float')
  const pass=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const solar=new T.Vector3()
  const geometry=new T.PlaneGeometry(2,2)
  const glow=bloom(engine,vertexShader,geometry)
  const u={ev:{value:1},lightUV:{value:new T.Vector2()},speed:{value:0},beauty:{value:null},depth:{value:null},px:{value:new T.Vector2()},frustum:{value:new T.Vector2()},
    firstRay:{value:new T.Matrix4()},lastRay:{value:new T.Matrix4()},shutter:{value:new T.Vector3()},sensor:{value:new T.Vector2()},
    grit:{value:grit},eyeToWorld:{value:cam.matrixWorld},sunlight:{value:sunDirection.clone().normalize()},
    smallGlow:glow.small,largeGlow:glow.large,
    nearClip:{value:cam.near},farClip:{value:cam.far}}
  const haze=atmosphere(engine,geometry,vertexShader,cameraGLSL,u,shadow)
  u.air=haze.air
  const m=new T.ShaderMaterial({vertexShader,fragmentShader:'#include <common>\n#include <dithering_pars_fragment>\n'+fragmentShader,
    uniforms:u,depthWrite:false,depthTest:false,dithering:true})
  const quad=new T.Mesh(geometry,m)
  quad.frustumCulled=false;pass.add(quad)
  // Resolver reflejos y oclusión antes del obturador. Así los adoquines y
  // su reflejo recorren la misma distancia en pantalla durante la exposición.
  const raw={value:null}
  const rays=makeRayTracer(engine,geometry,vertexShader,geometryGLSL,u,raw,shadow,world)
  const street=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader:streetShader,
    uniforms:{...u,beauty:raw,rayMap:rays.rayMap,traceEnabled:world.trace},depthWrite:false,depthTest:false}))
  street.frustumCulled=false
  const lit=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  let target
  return {
    open:u.firstRay.value,close:u.lastRay.value,
    hdr,
    resize(w,h,low,trace){
      rays.resize(w,h,!!trace&&hdr&&!low)
      engine.toneMapping=low||!hdr?T.NoToneMapping:T.ACESFilmicToneMapping
      engine.toneMappingExposure=.94
      if(low||!hdr){
        target?.dispose();target=null;glow.release()
        lit.dispose();haze.release()
        raw.value=u.beauty.value=u.depth.value=null
        return
      }
      if(!target)target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4,
        depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
      target.setSize(w,h)
      lit.setSize(w,h)
      glow.resize(w,h)
      haze.resize(w,h)
      u.px.value.set(1/w,1/h)
      raw.value=target.texture;u.beauty.value=lit.texture;u.depth.value=target.depthTexture
    },
    render(scene,speed,s=0){
      if(!target){engine.render(scene,cam);return}
      const f=Math.tan(cam.fov*Math.PI/360)
      u.frustum.value.set(f*cam.aspect,f)
      solar.copy(sunDirection).add(cam.position).project(cam)
      if(solar.z>1.)solar.set(8,8,0)
      u.lightUV.value.set(.5+.5*solar.x,.5+.5*solar.y)
      u.speed.value=profile.ms>0&&speed>.05?Math.min(1,speed/20):0
      u.shutter.value.set(profile.limit,profile.mix,profile.edge)
      u.sensor.value.set(profile.sharp,profile.aa)
      u.ev.value=exposure(s)
      engine.setRenderTarget(target)
      engine.render(scene,cam)
      rays.render(lens)
      haze.render(lens)
      engine.setRenderTarget(lit)
      engine.render(street,lens)
      glow.render(lit,lens)
      engine.setRenderTarget(null)
      engine.render(pass,lens)
    }
  }
}
