// uniformes compartidos: perspectiva atmosferica y sombra propia del terreno
import * as T from 'three'
export const U={uVI:{value:new T.Matrix3()},uSol:{value:new T.Vector3(0,1,0)},uLej:{value:new T.Color()},uSolC:{value:new T.Color()},uBeta:{value:.002},uBr:{value:.9},tL:{value:null},uMap:{value:new T.Vector4()},uT:{value:0},uVto:{value:0},tDet:{value:null}}
const CAB=`uniform mat3 uVI;uniform vec3 uSol,uLej,uSolC;uniform float uBeta,uBr,uT;uniform sampler2D tL;uniform vec4 uMap;float gSol=1.,gAo=1.;
vec3 bruma(vec3 c,vec3 v){float d=length(v);vec3 r=uVI*(v/d);float g=pow(max(dot(r,uSol),0.),6.);float f=1.-exp(-d*uBeta*mix(1.,.55,clamp(r.y*3.,0.,1.)));return mix(c,mix(uLej,uSolC,g)*uBr*(1.+g*1.1),f);}
`
const LFB=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=gSol;')
const AOF=`reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=gAo*gAo;`
export function brumar(m,{antes='',vAntes='',previo,clave='o',sinSol=false}={}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,m.userData.u||{})
    s.fragmentShader=CAB+s.fragmentShader.replace('#include <fog_fragment>','gl_FragColor.rgb=bruma(gl_FragColor.rgb,-vViewPosition);').replace('#include <lights_fragment_begin>',LFB).replace('#include <aomap_fragment>',AOF)
    if(!sinSol)s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',`vec3 vWP=cameraPosition+uVI*(-vViewPosition);{vec2 q=(vWP.xz-uMap.xy)*uMap.zw;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){vec2 l=texture2D(tL,q).rg;gSol=l.x;gAo=mix(l.y,1.,.35);}}`)
    if(previo)previo(s)}
  m.customProgramCacheKey=()=>clave;return m}
