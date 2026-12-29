import * as THREE from 'three'

// Reconstruir la trayectoria del píxel en el espacio del mundo (Z arriba).
// RGBA16F a 1/3 de lado. En alfa queda la distancia, para no mezclar el
// haz del fondo con una mano o la pelota al ampliar.
const profundidad=/*glsl*/`
uniform sampler2D tZ;
uniform vec2 planos;
float metros(vec2 coord){
  float z=texture2D(tZ,coord).r;
  return planos.x*planos.y/max(.00001,planos.y-z*(planos.y-planos.x));
}
`
const volumen=/*glsl*/`
#include <packing>
uniform sampler2D tSombra, tRuido;
uniform mat4 sombra;
uniform vec3 ojo;
uniform float estadio, tiempo;
varying vec3 rayo;
`+profundidad+/*glsl*/`
float rayos(vec3 p){
  vec3 q=(sombra*vec4(p,1.)).xyz;
  if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 0.;
  return step(q.z,unpackRGBAToDepth(textureLod(tSombra,q.xy,0.)));
}
float haz(vec3 p){
  // Proyectores inclinados a lo largo de las dos parrillas.
  float h=11.03-p.z;
  float y=clamp(floor(p.y/max(.74,1.-.02*h)/3.+.5),-4.,4.)*3.;
  vec2 centro=vec2(6.5-h*(.18+.12*sin(y)),y*(1.-.02*h));
  vec2 d=(vec2(abs(p.x),p.y)-centro)/max(.1,.19+.13*h);
  float eje=max(0.,1.-dot(d,d));
  return eje*eje*smoothstep(.0,.32,h)*smoothstep(0.,5.,p.z)/(1.+.075*h*h);
}
void main(){
  float z=metros(gl_FragCoord.xy/vec2(textureSize(tZ,0)/3));
  float tramo=min(z*length(rayo),estadio>.5?34.:25.);
  vec3 dir=normalize(rayo);
  float paso=tramo/24.;
  float j=fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 dp=dir*paso;
  vec3 p=ojo+j*dp;
  float suma=0.;
  for(int i=0;i<24;i++,p+=dp){
    float intensidad=estadio>.5?haz(p):rayos(p)*(1.-.55*smoothstep(-3.,4.,p.x));
    float bruma=textureLod(tRuido,p.xy*.067+p.z*vec2(.035,.048)+tiempo*vec2(.004,-.001),1.).r;
    suma+=intensidad*(.45+bruma);
  }
  float fase=pow(max(0.,dot(dir,vec3(-.872,.185,.454))),5.);
  vec3 tinte=estadio>.5?vec3(.12,.16,.25):vec3(.013,.008,.004)*(.74+4.4*fase);
  gl_FragColor=vec4(tinte*paso*suma,min(z,60.));
}`

export function prepararAire(img){
  img.A.depthTexture=new THREE.DepthTexture(img.A.width,img.A.height)
  img.aire=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,depthBuffer:false})
  const f=img.fin.uniforms
  Object.assign(f,{
    tZ:{value:img.A.depthTexture},planos:{value:new THREE.Vector2()},
    tAire:{value:img.aire.texture},uHaces:{value:0},uFocoPlano:{value:0},
    uNiebla:{value:new THREE.Vector4()},uGrado:{value:new THREE.Vector3()}
  })
  img.integrar=new THREE.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{tZ:f.tZ,planos:f.planos,tSombra:{value:null},sombra:{value:null},
      tRuido:{value:null},tiempo:{value:0},estadio:{value:0},ojo:{value:null},
      mundo:{value:new THREE.Matrix4()}},
    vertexShader:`uniform mat4 mundo; varying vec3 rayo;
      void main(){
        rayo=(mundo*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,0.,1.);
      }`,fragmentShader:volumen
  })
}

const ambiente={
  galpon: [[.115,.165,.205,.0037],[.054,.016,-.021]],
  estadio:[[.072,.105,.175,.006],[-.006,.014,.047]],
  terraza:[[.055,.069,.156,.0045],[.035,.002,-.033]],
  playa:  [[.47,.36,.31,.003],[.053,.017,-.021]]
}
export function enfocar(img,cam,J,sol,ruido,efectos){
  const f=img.fin.uniforms, [niebla,grado]=ambiente[J.sede]
  f.planos.value.set(cam.near,cam.far)
  f.uNiebla.value.set(...niebla)
  f.uGrado.value.set(...grado)
  const alta=img.q.ref&&efectos
  const cerca=J.rep||J.foto||J.menuCam
  const distancia=cam.position.distanceTo(img.blanco.fromArray(J.P.B.p))
  // Preservar todo el plano de acción. En foto y repetición acercar el foco.
  f.uFocoPlano.value=alta?Math.max(cerca?1.6:9,distancia+1.25):0
  f.uHaces.value=alta&&(J.sede==='galpon'||J.sede==='estadio')?1:0
  const a=img.integrar.uniforms
  a.estadio.value=Number(J.sede==='estadio')
  a.tRuido.value=ruido
  a.tiempo.value=J.rep?.t??J.P.t
  img.sol=sol
}

export function aire(img,cam){
  const f=img.fin.uniforms,a=img.integrar.uniforms
  if(!f.uHaces.value||!img.sol.shadow.map){f.uHaces.value=0;return}
  a.ojo.value=cam.position
  a.tSombra.value=img.sol.shadow.map.texture
  a.sombra.value=img.sol.shadow.matrix
  a.mundo.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse)
  img.aire.setSize(Math.max(1,Math.floor(img.A.width/3)),Math.max(1,Math.floor(img.A.height/3)))
  img.pase(img.integrar,img.aire)
}

export const optica=profundidad+/*glsl*/`
uniform sampler2D tAire;
uniform float uHaces,uFocoPlano;
uniform vec4 uNiebla;
uniform vec3 uGrado;
vec3 revelar(vec3 c,vec2 uv){
  float z=min(metros(uv),60.);
  if(uFocoPlano>0.&&z>uFocoPlano){
    vec2 px=1./vec2(textureSize(t,0));
    float radio=1.55*(1.-uFocoPlano/z)*clamp(.0015/px.y,.7,1.6);
    vec3 sum=c;float pesos=1.;
    vec2 d=vec2(radio,0.);
    for(int i=0;i<8;i++){
      vec2 st=uv+px*d;
      float w=smoothstep(uFocoPlano,uFocoPlano+.55,metros(st));
      sum+=texture2D(t,st).rgb*w;
      pesos+=w;
      d=mat2(.7071,.7071,-.7071,.7071)*d;
    }
    c=sum/pesos;
  }
  c=mix(c,uNiebla.rgb,1.-exp(-uNiebla.a*max(0.,min(z,32.)-3.)));
  if(uHaces>.5){
    vec2 px=1./vec2(textureSize(tAire,0));
    float total=.014;
    vec3 luz=vec3(0.);
    for(int i=0;i<4;i++){
      vec2 delta=vec2(float(i&1),float(i>>1))-.5;
      vec4 q=textureLod(tAire,uv+delta*px,0.);
      float w=1./(1.+4.*abs(q.w-z));
      luz+=w*q.rgb;total+=w;
    }
    c+=luz/total*smoothstep(.5,4.,z);
  }
  return c;
}
`
