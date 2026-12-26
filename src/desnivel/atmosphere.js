import * as T from 'three'

// Visibilidad entre el objetivo de la cámara y la primera superficie.
// Se usa la misma proyección ortogonal y el mapa PCF ya resuelto en la ciudad.
const march=`
uniform sampler2D sunDepth;
uniform sampler2D grit;
uniform mat4 eyeToSun;
void main(){
  vec3 p=eye(v);
  float path=min(32.,length(p));
  vec3 start=eyeToSun[3].xyz;
  vec3 span=mat3(eyeToSun)*normalize(p)*path;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float light=0.;
  vec3 worldRay=mat3(eyeToWorld)*normalize(p);
  vec3 origin=eyeToWorld[3].xyz;
  vec2 airUV=origin.xz*.014;
  for(int i=0;i<28;i++){
    float f=(float(i)+jitter)/28.;
    vec3 point=start+span*f;
    vec2 edge=min(point.xy,1.-point.xy);
    float cover=smoothstep(.0,.077,min(edge.x,edge.y));
    float hit=unpackRGBAToDepth(texture2D(sunDepth,point.xy));
    float density=.79+.42*textureLod(grit,airUV+worldRay.xz*(path*.014*f),0.).r;
    light+=mix(.48,step(point.z,hit),cover)*density;
  }
  gl_FragColor=vec4(light/28.,path,0.,1.);
}
`

// La segunda componente evita arrastrar bruma del fondo por el casco y los guantes.
export const aerialPerspective=`
uniform sampler2D air;
vec3 sunlightInAir(vec3 c,vec3 p,float forward){
  float path=min(32.,length(p));
  if(path<1.)return c;
  vec2 accum=vec2(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 sampleAir=texture2D(air,v+1.78*px*vec2(float(i),float(j))).rg;
    float w=1./(1.+abs(path-sampleAir.y)*2.5);
    accum+=vec2(sampleAir.x,1.)*w;
  }
  float sun=accum.x/accum.y;
  float amount=(1.-exp2(-.0108*(path-1.)))*(1.-smoothstep(85.,410.,-p.z)*.76);
  vec3 dust=vec3(1.,.57,.253)*sun*(.33+1.02*forward);
  vec3 lit=mix(c,vec3(.056,.105,.18)+dust,amount*.68);
  // Integral de densidad exponencial desde el ojo hasta la superficie.
  // En el Moldava el estrato más húmedo tiene unos doce metros de altura.
  vec3 ray=mat3(eyeToWorld)*p;
  float h=eyeToWorld[3].y+1.9;
  float dy=max(ray.y,-h)/12.;
  float column=abs(dy)<.001?1.:(1.-exp(-dy))/dy;
  float water=exp(-max(h,0.)/12.)*column;
  float depth=max(0.,min(length(ray),145.)-2.5);
  float fog=(1.-exp(-depth*(.00033+.0015*water)))*(1.-smoothstep(225.,430.,-p.z));
  return mix(lit,vec3(.36,.47,.58)+vec3(.24,.114,.043)*forward,fog);
}
`

export function atmosphere(engine,geometry,vertexShader,cameraGLSL,u,shadow){
  const map=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false})
  const eyeToSun={value:new T.Matrix4()},sunDepth={value:null}
  const shader=new T.ShaderMaterial({vertexShader,fragmentShader:'#include <packing>\n'+cameraGLSL+march,
    uniforms:{...u,eyeToSun,sunDepth},depthWrite:false,depthTest:false})
  const quad=new T.Mesh(geometry,shader)
  quad.frustumCulled=false
  return {
    air:{value:map.texture},
    resize(w,h){map.setSize(Math.ceil(w/2),Math.ceil(h/2))},
    render(lens){
      // Al restaurar un contexto puede faltar el atlas durante un cuadro.
      sunDepth.value=shadow.map?.texture??null
      eyeToSun.value.multiplyMatrices(shadow.matrix,u.eyeToWorld.value)
      engine.setRenderTarget(map)
      engine.render(quad,lens)
    },
    release(){map.dispose();sunDepth.value=null}
  }
}
