import * as T from 'three'
import {reflectedRay} from './ray-grid.js'
import fields from './irradiance.json'

// Dos volúmenes apilados. El primero guarda el rebote y la apertura de la
// sonda. El segundo contiene la contribución directa de los tubos y rótulos.
// Interpolar en espacio raíz conserva precisión en penumbra con RGBA8.
const lighting=`
uniform highp sampler3D vzField;
uniform vec2 vzPower;
uniform vec2 vzTrace;
${reflectedRay}
vec3 vzSpecular(vec3 eye,vec3 normalV,float rough){
 if(vzTrace.x<.5||rough>.67)return vec3(0.);
 vec3 toEye=eye*mat3(viewMatrix);
 vec3 hit=vzReflect(cameraPosition-toEye,normalV*mat3(viewMatrix),toEye,rough);
 return hit*vzPower.y*(1.-smoothstep(.42,.67,rough));
}
uniform vec3 vzReturnPoint,vzReturnColor;
uniform vec4 vzBursts[2];
// Fogonazo cálido de máquina o frío del equipo. Decae en el espacio
// de la boca del arma antes de alcanzar el otro lado del pasillo.
vec3 vzSpill(vec3 p,vec3 n,vec3 v){
 vec3 sum=vec3(0.);
 for(int i=0;i<2;i++){
   vec4 f=vzBursts[i];
   if(abs(f.w)<.001)continue;
   vec3 ray=f.xyz-p;
   float rr=dot(ray,ray);
   if(rr>4.84)continue;
   vec3 l=ray*inversesqrt(rr+.0001);
   float halfTerm=max(0.,dot(n,l+v))*inversesqrt(.002+dot(l+v,l+v));
   float front=max(0.,dot(n,l));
   float peak=pow(halfTerm,16.)*.65;
   vec3 flux=f.w>0.?vec3(1.,.32,.072):vec3(.15,.62,1.);
   float fall=1.-smoothstep(.21,4.84,rr);
   sum+=flux*abs(f.w)*(.08+front*(.69+peak))*fall/(rr+.27);
 }
 return sum;
}
vec3 vzRadiance(vec3 eyeToCamera,vec3 viewNormal,out float ao){
 vec3 p=cameraPosition-eyeToCamera*mat3(viewMatrix);
 vec3 n=viewNormal*mat3(viewMatrix);
 vec3 q=p+vec3(5.9,-.1,25.9)+.38*n;
 vec3 uv=(clamp(q,vec3(0.),vec3(12.,7.,29.))+.5)/vec3(13.,8.,60.);
 vec4 sky=texture(vzField,uv);
 vec4 lamp=texture(vzField,uv+vec3(0.,0.,.5));
 float room=1.-smoothstep(.35,3.8,length(q-clamp(q,vec3(0.),vec3(12.,7.,29.))));
 ao=mix(1.,.32+.68*sky.a,room);
 vec3 reflected=sky.rgb*sky.rgb*(.65*1.57);
 vec3 overhead=lamp.rgb*lamp.rgb*6.;
 vec3 beam=overhead/(1.+.27*overhead)*(.11+.167*max(n.y,0.));
 // Disco difuso en la cara iluminada del suelo. Sólo en la calle jugable,
 // sin sumar dos veces el flash directo ni encender las caras de arriba.
 vec3 d=vzReturnPoint-p;
 float r2=dot(d,d)+.18;
 float facing=max(dot(n,d)*inversesqrt(r2),0.);
 float cutoff=1.-smoothstep(1.1,6.25,r2);
 vec3 live=vzReturnColor*max(0.,p.y)*facing*cutoff/(r2+.32);
 vec3 flash=vzSpill(p,n,normalize(eyeToCamera*mat3(viewMatrix)));
 return room*ao*(vzPower.y*beam+vzPower.x*(reflected*vzPower.y+live+flash));
}
`
const standard=`
#include <lights_fragment_end>
float vzOpen;
vec3 vzBounce=vzRadiance(vViewPosition,normal,vzOpen);
if(metalnessFactor>.34&&roughnessFactor<.67){
 vec3 spec=vzSpecular(vViewPosition,normal,roughnessFactor);
 float rimRT=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
 reflectedLight.indirectSpecular+=spec*(.26+.38*rimRT)*metalnessFactor*vzOpen;
}
reflectedLight.indirectDiffuse*=vzOpen;
reflectedLight.indirectDiffuse+=diffuseColor.rgb*vzBounce*(1.-.81*metalnessFactor);
`

// Un material que viaja entre sectores mantiene los mismos uniforms.
// Actualizar sus valores evita compilar otra vez y soltar texturas en uso.
const links=new WeakMap()
export function irradiance(m,s,roof,grid){
 const data=Uint8Array.from(atob(fields[roof?30+s:m*3+s]),c=>c.charCodeAt(0))
 const field=new T.Data3DTexture(data,13,8,60)
 field.magFilter=field.minFilter=T.LinearFilter
 field.needsUpdate=true
 const power=new T.Vector2(1,1),point=new T.Vector3(),tint=new T.Color(0)
 const bursts=[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]
 const trace=new T.Vector2()
 const uniforms={vzTrace:{value:trace},vzGrid:{value:grid?.texture||field},vzBursts:{value:bursts},vzField:{value:field},vzPower:{value:power},vzReturnPoint:{value:point},vzReturnColor:{value:tint}}
 const patched=new WeakSet()
 function apply(mat){
  if(!mat||patched.has(mat))return
  const existing=links.get(mat)
  if(existing){
    for(const key in uniforms)existing[key].value=uniforms[key].value
    patched.add(mat);return
  }
  if(!mat.isMeshStandardMaterial&&!(mat.isShaderMaterial&&mat.userData.vzSurface))return
  const bound={}
  for(const key in uniforms)bound[key]={value:uniforms[key].value}
  links.set(mat,bound)
  if(mat.isMeshStandardMaterial){
   const previous=mat.onBeforeCompile,program=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>program+'|vz-diffuse'
   mat.onBeforeCompile=function(shader,r){
    previous.call(this,shader,r)
    Object.assign(shader.uniforms,bound)
    shader.fragmentShader=lighting+shader.fragmentShader.replace('#include <lights_fragment_end>',standard)
   }
  }else{
   Object.assign(mat.uniforms,bound)
   mat.fragmentShader=lighting+mat.fragmentShader.replace('// VZ_SURFACE',mat.userData.vzSurface)
  }
  patched.add(mat)
 }
 return {
  bind(root){root.traverse(o=>{if(o.isMesh)apply(o.material)})},
  trace(value){trace.x=value?1:0},
  setBounce(value){power.x=value?1:0},
  spill(p,type,weight){
   if(type==='player'||!Number.isFinite(p.z))return
   const ally=type==='ally'
   const spot=bursts[ally?1:0],intensity=weight*(ally?-.39:.49)
   if(Math.abs(spot.w)<=Math.abs(intensity))spot.set(p.x,p.y,p.z+.056,intensity)
  },
  fade(dt,silent){
   const decay=silent?0:Math.exp(-dt*34)
   for(const spot of bursts)spot.w*=decay
  },
  dim(value){power.y=value},
  flash(lamp,boxes){
   const {x,y,z}=lamp.position
   tint.setRGB(0,0,0)
   if(lamp.intensity<.02||Math.abs(x)>3.87||z>2||z< -17||y<.02||y>3.75)return
   if(boxes.some(b=>b.hp>0&&Math.abs(x-b.x)<b.width*.5+.1&&Math.abs(z-b.z)<.37))return
   point.set(x,.01,z)
   tint.copy(lamp.color).multiplyScalar(.128*lamp.intensity/(1+y*y))
   tint.r*=.7;tint.g*=.85
  },
  dispose(){field.dispose()}
 }
}
