import {moonlight} from './luna.js'
import * as T from 'three'
import {blend,lerp} from './flight.mjs'
import {lightField} from './sunlight.js'
import settings from './crag.json'
import heights from './face-heights.json'

// Physical scale is deliberately larger than the source outcrop. The
// displacement follows the mountain, independent of the flight camera.
const samples=Uint8Array.from(atob(heights.data),ch=>ch.charCodeAt(0))
function height(x,y,s){
 const u=(y+.24*x-.12*s)/29*128-.5,v=-(.78*s+.57*x+.2*y)/24*128-.5
 const i=Math.floor(u),j=Math.floor(v)
 const at=(a,b)=>samples[(a&127)+128*(b&127)]
 return lerp(lerp(at(i,j),at(i+1,j),u-i),lerp(at(i,j+1),at(i+1,j+1),u-i),v-j)/255
}
export function cutFace(x,y,s,relative,side){
 // Only erode outwards. The contact belt, takeoff and exit stay fixed.
 const amount=blend(Math.abs(relative),3.5,21)*blend(s,8,68)*(1-blend(s,3540,3710))
 if(!amount)return x
 const groove=1-height(x,y,s)
 const cornice=blend(groove,.33,.58)
 return x+side*amount*(4.6*groove+3.8*cornice+1.2*height(x*.63,y*3,s*3))
}
export function massif(stone,facets,sunField){
 const {exposure,slope,joint,grain}=settings
 const params=new T.Vector4(exposure,slope,joint,grain)
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true})
 mat.defines={GRANITE:1}
 if(location.search.includes('qa=1'))mat.userData.crag=params
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{moonlight,sunField,cliffStone:{value:stone},cliffSlopes:{value:facets},cragStyle:{value:params}})
  shader.vertexShader='varying vec3 atRock;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n atRock=position;')
  shader.fragmentShader=lightField+'uniform bool moonlight;varying vec3 atRock;uniform sampler2D cliffStone,cliffSlopes;uniform vec4 cragStyle;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   // Three metric projections. No plane carries the high-frequency
   // texture on a face viewed along that plane's own tangent.
   vec3 g=normalize(cross(dFdx(atRock),dFdy(atRock)));
   vec3 averaged=inverseTransformDirection(normalize(vNormal),viewMatrix);
   vec3 weights=abs(g)*.53+abs(averaged)*.47;
   weights=weights*weights;
   weights=weights*weights;
   weights/=dot(weights,vec3(1.));
   vec3 local=vec3(atRock.x+.12*atRock.y,atRock.y-.09*atRock.x+.11*atRock.z,atRock.z-.14*atRock.y);
   vec2 A=local.yz*vec2(.033,.049);
   vec2 B=local.zx*vec2(.053,.047)+vec2(.42,.29);
   vec2 C=local.yx*vec2(.036,.042)+vec2(.12,.73);
   vec3 cliff=weights.x*texture2D(cliffStone,A).rgb+
    weights.y*texture2D(cliffStone,B).rgb+weights.z*texture2D(cliffStone,C).rgb;
   vec3 slopeA=texture2D(cliffSlopes,A).rgb;
   vec3 slopeB=texture2D(cliffSlopes,B).rgb;
   vec3 slopeC=texture2D(cliffSlopes,C).rgb;
   vec3 fine=weights.x*texture2D(cliffStone,A.yx*4.79).rgb+
    weights.y*texture2D(cliffStone,B.yx*6.37).rgb+weights.z*texture2D(cliffStone,C.yx*5.62).rgb;
   float cavity=clamp(.10+.86*cliff.g-.63*(1.-cliff.b)*(1.-cliff.b),.08,1.);
   float sheltered=mix(1.,cavity,cragStyle.z);
   float fineGain=max(.18,1.+cragStyle.w*(fine.r-.43)*1.94);
   float albedo=pow(max(.045,cliff.r),1.84)*fineGain;
   float mineral=smoothstep(.36,.77,cliff.r+.31*fine.b);
   vec3 stoneColor=mix(vec3(.44,.53,.68),vec3(.68,.64,.59),mineral);
   diffuseColor.rgb=stoneColor*(.01+.83*albedo)*cragStyle.x*sheltered;
  `).replace('#include <roughnessmap_fragment>',`
   float roughnessFactor=clamp(.16+.68*dot(weights,vec3(slopeA.b,slopeB.b,slopeC.b))+.15*(fine.g-.7),.26,.91);
  `).replace('#include <normal_fragment_maps>',`
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   vec3 perturb=weights.x*vec3(0.,slopeA.rg-.5)+weights.y*vec3(slopeB.g-.5,0.,slopeB.r-.5)
    +weights.z*vec3(slopeC.gr-.5,0.);
   perturb*=2.26;
   vec3 grad=perturb-dot(perturb,wn)*wn;
   vec3 worn=normalize(wn+cragStyle.y*grad);
   normal=normalize(mat3(viewMatrix)*worn);
  `).replace('#include <opaque_fragment>',`
   vec3 sunlight=normalize(vec3(-66.,65.,-36.));
   float key=max(0.,dot(sunlight,worn));
   float ledgeSun=smoothstep(.54,1.13,vColor.r+.19*(cliff.b-.5));
   float alpine=1.-smoothstep(640.,931.,-atRock.z);
   float snow=alpine*smoothstep(.49,.92,wn.y+.42*(cliff.g-.63)+.31*(fine.r-.42)+.31*(worn.y-wn.y)+.19*(fine.b-.5));
   vec3 rockColor=outgoingLight*(.45+.57*sheltered)*(.76+.28*ledgeSun);
   vec3 skyBounce=vec3(.036,.054,.081)*(.66+.53*worn.y)*sheltered*cragStyle.x;
   rockColor+=skyBounce*(.41+albedo*3.2);
   rockColor+=vec3(.89,.48,.24)*key*ledgeSun*albedo*sheltered*.48;
   // Fine, steep runnels following a second, independent projection.
   vec3 flakes=weights.x*texture2D(cliffStone,A*vec2(2.36,9.21)+.07*cliff.bg).rgb+
    weights.y*texture2D(cliffStone,B*vec2(6.97,4.85)+.07*cliff.bg).rgb+
    weights.z*texture2D(cliffStone,C*vec2(2.13,8.74)+.07*cliff.bg).rgb;
   float vein=clamp(2.2*(flakes.r-.42)+.92*(flakes.g-.83),-.82,.96);
   float micro=clamp(1.7*(fine.r-.42)+.77*(fine.g-.84),-.64,.84);
   float grainFade=1.-smoothstep(47.,160.,vFogDepth);
   float amplitude=1.18*vein+1.11*micro+.74*(fine.b-.49);
   float fracture=smoothstep(.24,.91,cliff.g+.29*(cliff.b-.6)+.43*(fine.g-.75));
   float shade=mix(1.,.22+.87*fracture,cragStyle.z);
   rockColor*=shade*exp2(grainFade*cragStyle.w*amplitude);
   // Light catches shallow planes which face up into the sky, while the
   // undersides of projecting blocks are screened from the hemisphere.
   vec3 e=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
   float upReflection=smoothstep(-.25,.69,reflect(-e,worn).y);
   float wet=1.-smoothstep(.42,.90,roughnessFactor);
   float edge=pow(1.-clamp(dot(e,worn),.0,1.),3.);
   float mica=(.12+wet)*(.27+edge)*upReflection*fracture;
   rockColor*=mix(.51,1.59,smoothstep(.28,.64,cliff.b));
   rockColor+=vec3(.092,.142,.21)*mica;
   // Moisture stays in vertical runnels. Give deep joints a darker
   // albedo at the scale of a whole outcrop, below the grain frequency.
   vec2 runUV=vec2(.067*atRock.z-.036*atRock.x+.009*atRock.y,.018*atRock.y);
   vec3 stains=texture2D(cliffStone,runUV+.044*cliff.bg).rgb;
   float drainage=smoothstep(.28,.68,.53*stains.b+.71*stains.r+.19*(cliff.g-.83));
   rockColor*=mix(vec3(.38,.43,.5),vec3(1.44,1.43,1.36),drainage);
   vec3 powder=mix(vec3(.16,.25,.39),vec3(.98,.76,.58),key*ledgeSun)*(.68+.64*fine.r);
   // Resolve broad rock faces under the same sun that lights the mist.
   // Preserve individual quartz edges within the shadowed granite.
   float visibility=insolation(atRock);
   float facing=max(0.,dot(sunlight,wn));
   float direct=visibility*(.69*facing+.31*key);
   vec2 faultUV=vec2(.013*atRock.z+.006*atRock.x+.0017*atRock.y,.009*atRock.y-.002*atRock.z);
   vec3 block=texture2D(cliffStone,faultUV+.014*cliff.bg).rgb;
   float strata=smoothstep(.29,.74,block.b+.16*(block.r-.44));
   // Vetas de cuarzo quebradas. Cada hendidura tiene un labio que
   // recibe luz rasante y un fondo ocluido, anclados al macizo.
   float seam=cliff.b+.47*(block.b-.49)+.19*(fine.r-.49)-.43;
   float width=max(.005,fwidth(seam));
   float readable=grainFade*(1.-smoothstep(.055,.25,width));
   float cleft=(1.-smoothstep(.005,.023+width,abs(seam)))*readable;
   float lip=(1.-smoothstep(.008,.029+width,abs(seam-.047)))*readable;
   float deposit=smoothstep(.52,.86,stains.g+.23*(block.g-.5));
   rockColor*=1.-.57*cleft-.21*deposit*(1.-fracture);
   rockColor+=vec3(.063,.074,.091)*lip*(.29+.71*key)*sheltered;
   vec3 diffuse=rockColor*mix(vec3(.52,.62,.73),vec3(.84,.89,.94),strata);
   float sky=smoothstep(-.55,.76,wn.y+.3*(block.r-.42));
   diffuse*=.41+.36*sky+.18*visibility;
   diffuse+=vec3(.012,.024,.046)*(.38+sky)*sheltered;
   vec3 sunColor=vec3(1.,.565,.254)*direct;
   float mineralBody=mix(.55,1.47,strata)*(.15+.93*albedo)*sheltered;
   vec3 golden=1.83*sunColor*mineralBody*(1.-.66*cleft+.48*lip);
   float mirror=max(0.,dot(reflect(-e,worn),sunlight));
   golden+=vec3(1.,.76,.49)*visibility*wet*pow(mirror,29.)*(.41+1.32*edge);
   vec3 topSnow=powder*mix(vec3(.38,.57,.85),vec3(1.4,1.08,.89),direct);
   outgoingLight=mix(diffuse+golden,topSnow,snow);
   if(moonlight){
     vec3 moon=vec3(.48,.68,1.);
     vec3 rimLit=moon*direct*(.19+.53*mineralBody);
     vec3 nightRock=diffuse*vec3(.32,.44,.69)+rimLit*(1.-.53*cleft+.39*lip);
     outgoingLight=mix(nightRock,moon*(.092+.43*direct)*(.66+.49*fine.r),snow);
   }
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',`
   vec3 closeColor=gl_FragColor.rgb;
   #include <fog_fragment>
   float below=smoothstep(6.,88.,cameraPosition.y-atRock.y);
   float detail=below*(1.-smoothstep(310.,515.,vFogDepth));
   float backlit=max(0.,dot(-e,sunlight));
   vec3 air=mix(vec3(.125,.21,.335),vec3(.91,.56,.33),pow(backlit,3.));
   float veil=smoothstep(6.,224.,vFogDepth)*(.85-.48*detail);
   if(moonlight)air=vec3(.013,.03,.067);
   gl_FragColor.rgb=mix(closeColor,air,veil);
   gl_FragColor.a=mix(1.-smoothstep(105.,350.,vFogDepth),1.-smoothstep(282.,563.,vFogDepth),.61*detail);
  `)
 }
 return mat
}
