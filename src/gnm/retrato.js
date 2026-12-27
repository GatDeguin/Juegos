// Retratos de los deportistas. Malla de Google GNM v4 y materiales locales.
// El iris tiene su propia textura para seguir la acción sin desplazar la piel.
import {gnmHead} from './cabeza.js'
const irisCache=new Map()
function iris(T,tone){
 if(irisCache.has(tone))return irisCache.get(tone)
 const c=document.createElement('canvas');c.width=c.height=256
 const x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128)
 const [center,edge]=[['#af7653','#513225'],['#8b9261','#364730'],['#a17b51','#584337'],['#99aab2','#344758']][tone]
 for(const [v,col] of [[0,'#0b0808'],[.155,'#100d0d'],[.17,center],[.32,edge],[.37,'#18171a'],[.39,'#beb0a9'],[.49,'#f6e7db'],[.76,'#d2c7c2'],[1,'#b7847a']])g.addColorStop(v,col)
 x.fillStyle=g;x.fillRect(0,0,256,256)
 for(let i=0;i<224;i++){
  const a=i*2.399963,r=22+6*Math.sin(5.3*i),l=46-7*Math.sin(2*i)**2
  x.strokeStyle=i%4?'#27181452':'#ffdbac5f'
  x.beginPath();x.moveTo(128+r*Math.cos(a),128+r*Math.sin(a));x.lineTo(128+l*Math.cos(a+.047),128+l*Math.sin(a+.047));x.stroke()
 }
 for(const [u,v,w,h,alpha] of [[113,110,7,5,.9],[148,108,2.5,3,.72],[135,159,4,1,.36]]){
  x.fillStyle='rgba(235,247,255,'+alpha+')';x.beginPath();x.ellipse(u,v,w,h,.31,0,2*Math.PI);x.fill()
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 irisCache.set(tone,texture)
 return texture
}

function complexion(T,mat,hair,soft,id){
 const sweat={value:.22}
 mat.onBeforeCompile=s=>{
  s.uniforms.eyebrowTint={value:hair};s.uniforms.perspiration=sweat
  s.uniforms.identity={value:new T.Vector2(id,soft?1:0)}
  s.vertexShader='attribute vec3 ink;varying vec3 vInk;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvInk=ink;')
  s.fragmentShader=`
  varying vec3 vInk;
  uniform vec3 eyebrowTint;
  uniform float perspiration;
  uniform vec2 identity;
  float gpHash(vec2 p){
   vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
   v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
  }
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 mm=(vInk.xy-vec2(.5,.383))*vec2(195.,-256.);
   float ax=abs(mm.x),slope=clamp((ax-9.)*.023,0.,1.);
   float lit=smoothstep(.12,.9,vInk.z);
   float pixel=max(length(fwidth(mm)),.05);
   float randB=sin(mm.x*3.34+mm.y*1.79+cos(mm.y*.8));
   float contour=12.9+sin(2.76*slope)*(4.1+identity.y*1.8)+sin(identity.x*1.73);
   float width=(5.95-identity.y*1.26)*(1.-slope*.43)+.42*randB;
   float arch=(1.-smoothstep(width*.35,width+min(3.,pixel),abs(mm.y-contour)))*smoothstep(7.,17.,ax)*(1.-smoothstep(43.,55.,ax));
   vec3 brow=mix(vec3(.015,.009,.007),eyebrowTint,.17);
   diffuseColor.rgb=mix(diffuseColor.rgb,brow,lit*arch*(.85+.11*randB));
   vec2 cell=mm*.83+identity.x;
   float seed=gpHash(floor(cell));
   float dotF=1.-smoothstep(.09,.34,length(fract(cell)-.5));
   float cheek=exp(-length((vec2(ax,mm.y)-vec2(34.,-29.))/vec2(26.,16.)));
   float blemish=dotF*step(.9,seed)*cheek*lit*(1.-smoothstep(.3,1.6,pixel));
   float pores=(gpHash(floor(mm*2.7))-.5)*(1.-smoothstep(.14,.7,pixel))*lit;
   diffuseColor.rgb*=1.+.12*pores-.53*blemish;
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.028,.948,.93),cheek*lit);
   float moisture=lit*(.31+.69*exp(-abs(mm.x)*.058))*(.91+.09*pores);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.092*pores-.16*moisture*perspiration,.28,.83);`)
   .replace('#include <opaque_fragment>',`float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.3);
    outgoingLight+=diffuseColor.rgb*vec3(.073,.041,.024)*edge;
    #include <opaque_fragment>`)
 }
 mat.customProgramCacheKey=()=> 'gnm-complexion-1'
 return sweat
}

// Adaptar una cabeza al esqueleto del juego. El punto de referencia es el
// centro entre los ojos en reposo. Las longitudes del cuello usan milímetros.
export function retrato(T,params){
 const {id,soft=false,tint,hairColor,style=1,grain,eyeTone=0}=params
 const geometry=gnmHead(T,{...params,style,facialHair:!soft,hair:true})
 const pelo=new T.Color(hairColor)
 const detail=grain?{normalMap:grain,normalScale:new T.Vector2(.043,.043)}:{}
 const skin=new T.MeshPhysicalMaterial({color:tint,vertexColors:true,side:T.DoubleSide,
  roughness:.525,clearcoat:.045,clearcoatRoughness:.55,sheen:.105,
  sheenColor:new T.Color(0x963f34),sheenRoughness:.64,...detail})
 const wet=complexion(T,skin,pelo,soft,id)
 const hair=new T.MeshPhysicalMaterial({color:pelo,vertexColors:true,side:T.DoubleSide,
  roughness:.57,sheen:.18,sheenRoughness:.57,sheenColor:pelo.clone().lerp(new T.Color(.35,.23,.16),.41)})
 const teeth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.38})
 const eyes=new T.MeshPhysicalMaterial({map:iris(T,eyeTone),roughness:.21,specularIntensity:.62,
  clearcoat:.54,clearcoatRoughness:.18,envMapIntensity:.62})
 const dir={value:new T.Vector2()}
 eyes.onBeforeCompile=s=>{
  s.uniforms.gnmFocus=dir
  s.fragmentShader='uniform vec2 gnmFocus;\n'+s.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor*=texture2D(map,vMapUv-gnmFocus);')
 }
 eyes.customProgramCacheKey=()=> 'gnm-eye-1'
 const materials=[skin,hair,eyes,teeth]
 const mesh=new T.SkinnedMesh(geometry,materials)
 mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='GNM'
 const motion=mesh.morphTargetInfluences
 const sat=x=>Math.min(1,Math.max(0,x||0))
 function update({blink,strain,smile,breath,focus,x,y}){
  const effort=sat(strain),happy=sat(smile)
  motion[0]=sat(blink)
  motion[1]=sat(breath)*(1-.74*effort)
  motion[2]=sat(focus)*(1-.76*happy)*(1-.62*effort)
  motion[3]=happy
  motion[4]=effort*(1-.72*happy)
  wet.value=.36+.57*effort+.32*motion[1]
  dir.value.set(.375*Math.sin(x||0),.375*Math.sin(y||0))
 }
 return {mesh,materials,geometry,update}
}
