import {moonlight} from './luna.js'
import * as T from 'three'
import {lightField} from './sunlight.js'

// Preserve the real cliff silhouette and bump detail. The blue light travelling
// through a fractured face is strongest in pale seams seen at grazing angles.
export function stone(map,ice,flow,bed=false,cracks=null){
 const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:ice?.17:.72,
  roughness:ice?.22:.46,color:ice?0x84eae1:0xbac1ce,side:T.DoubleSide,vertexColors:true,
  transparent:true,forceSinglePass:true,flatShading:false})
 mat.defines=ice?{GLACIER:1,ICEBED:bed?1:0}:bed?{RIVERBED:1}:{}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.moonlight=moonlight
  shader.uniforms.airflow=flow
  shader.uniforms.schist=flow.stone
  if(bed)shader.uniforms.streamTime=flow.clock
  if(bed)shader.uniforms.sunField=flow.sun
  if(ice)Object.assign(shader.uniforms,flow.ice,{directScreen:flow.directScreen,faults:{value:cracks}})
  shader.vertexShader='varying vec3 mineralPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n mineralPoint=position;')
  shader.fragmentShader=(bed?lightField:'')+'uniform bool moonlight; uniform vec3 airflow; uniform float streamTime; uniform sampler2D faults,schist,laminae,summits,seracMap; uniform vec4 opticalIce,fieldLight; uniform bool directScreen; varying vec3 mineralPoint;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 coord=vMapUv;
   // Oblique planes in world space, independent of the canyon segment UVs.
   vec3 east=vec3(.72,.19,.91),up=vec3(-.17,1.,-.28);
   vec2 plane=vec2(dot(east,mineralPoint),dot(up,mineralPoint));
   vec4 rock=texture2D(schist,plane*vec2(.039,.065));
   vec4 plates=texture2D(schist,plane.yx*vec2(.19,.145)+.061*rock.aa);
   float occlusion=clamp(rock.b*1.23+plates.b*.58,.17,1.21);
   // Project the distance flown during the exposure into the tangent UV field.
   // Use anisotropic sampling instead of an extra full-screen blur pass.
   vec2 ray=-vViewPosition.xy/max(.05,vViewPosition.z);
   vec3 velocity=mat3(viewMatrix)*airflow;
   vec2 motion=(velocity.xy+ray*velocity.z)/max(.3,vViewPosition.z);
   vec2 dx=dFdx(coord),dy=dFdy(coord);
   vec2 px=motion/max(fwidth(ray),vec2(.00001));
   float weight=smoothstep(.28,.95,length(ray))*(1.-smoothstep(12.,44.,vViewPosition.z));
   vec2 shift=(dx*px.x+dy*px.y)*weight*min(.73,23./max(.1,length(px)));
   vec2 axis=abs(px.x)>abs(px.y)?dy:dx;
   vec2 slope=length(shift)>length(dx)+length(dy)?shift:dx;
   vec2 crossSlope=length(shift)>length(dx)+length(dy)?axis:dy;
   vec3 base=textureGrad(map,coord,slope,crossSlope).rgb;
   vec3 grit=textureGrad(map,coord*4.723,slope*4.723,crossSlope*4.723).rgb;
   vec2 joints=mat2(.62,-.81,.81,.62)*(mineralPoint.zy+.55*mineralPoint.xx)*.086;
   vec3 strata=texture2D(map,joints).rgb;
   // Detalle en metros sobre los planos de pared. La mezcla es continua
   // al pasar de un flanco al frente de las agujas, incluso en el hielo.
   vec3 faceAxis=abs(normalize(cross(dFdx(mineralPoint),dFdy(mineralPoint))));
   float steep=1.-smoothstep(.33,.86,faceAxis.y);
   vec2 layer=vec2(.181,.124);
   vec3 veinsX=texture2D(map,mineralPoint.zy*layer+strata.gr*.032).rgb;
   vec3 veinsZ=texture2D(map,mineralPoint.xy*layer+strata.bg*.032).rgb;
   vec3 bedding=mix(veinsZ,veinsX,smoothstep(.28,.82,faceAxis.x));
   base=mix(base,bedding,.32*steep);
   grit=mix(grit,bedding.bgr,.19*steep);
   #ifdef GLACIER
    #if !ICEBED
     // A roof viewed from beneath can run parallel to the wall
     // projection. Sample its horizontal bedding in world metres.
     float roof=smoothstep(.24,.91,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y));
     vec3 roofIce=texture2D(map,mineralPoint.xz*vec2(.118,.134)+rock.rg*.036).rgb;
     base=mix(base,mix(bedding,roofIce,roof),.47);
     grit=mix(grit,mix(bedding.bgr,roofIce,roof),.29);
    #endif
    // Project into two oblique cross sections of the same glacier, in metres.
    vec2 section=mat2(.84,.54,-.54,.84)*(mineralPoint.xy+vec2(.64,.19)*mineralPoint.z);
    vec2 facet=section*vec2(.057,.036)+strata.gb*.009;
    vec2 icePlane=section*vec2(.024,.039)+.006*(rock.rg-.5)+.011*strata.gb;
    vec4 stratum=texture2D(laminae,icePlane);
    vec4 seams=texture2D(laminae,icePlane.yx*2.81+vec2(.23,.37));
    vec3 fault=texture2D(faults,facet).rgb;
    vec3 micro=texture2D(faults,(mineralPoint.xz+vec2(-.19,.92)*mineralPoint.y)*.21).rgb;
    float slab=texture2D(map,.49*facet+.014*base.gb).g;
    // Long pressure fractures continue from one face to the next in
    // world coordinates. Cross the face at a second angle for granular firn.
    vec3 m=mineralPoint;
    vec2 seamUV=vec2(.92*m.x-.68*m.z-.12*m.y,m.y-.11*m.x+.054*m.z)*vec2(.038,.047);
    #if ICEBED
     seamUV=mat2(.93,.37,-.37,.93)*m.xz*vec2(.036,.043)+.055*rock.rg;
    #endif
    vec3 fissure=texture2D(seracMap,seamUV+.008*(rock.gr-.5)+.011*base.bg).rgb;
    vec2 lensUV=vec2(.86*m.z+.62*m.x+.04*m.y,m.y-.26*m.z+.15*m.x);
    #if ICEBED
     lensUV=m.zx+.041*m.xz;
    #endif
    vec3 frostMap=texture2D(seracMap,lensUV*vec2(.17,.123)+strata.gb*.043).rgb;
    #if !ICEBED
     vec3 crown=texture2D(seracMap,m.xz*vec2(.077,.052)+.019*rock.gr).rgb;
     fissure=mix(fissure,crown,roof);
     frostMap=mix(frostMap,crown.gbr,roof*.6);
    #endif
    float incision=smoothstep(.37,.97,fissure.r+.16*frostMap.r);
    float detail=1.65*(frostMap.g-.5)+1.52*(fissure.g-.5);
    diffuseColor.rgb*=base*(.21+.84*grit+.14*strata)*vec3(.66,.78,.64);
   #else
    vec3 relief=texture2D(map,mat2(.83,.56,-.56,.83)*coord*1.83+grit.xy*.041).rgb;
    diffuseColor.rgb*=mix(base,relief,.19)*(.6+grit*1.08+.97*strata);
    float quartz=smoothstep(.42,.77,strata.g+.18*grit.g);
    diffuseColor.rgb+=vec3(.087,.079,.071)*quartz;
   #endif
  `).replace('#include <roughnessmap_fragment>',`
   #ifdef GLACIER
    float roughnessFactor=clamp(.076+.39*frostMap.b+.18*incision-.11*seams.r,.08,.68);
   #else
    float roughnessFactor=clamp(.28+.49*plates.b+.14*grit.g,.28,.87);
   #endif
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 tilt=rock.rg-.5+.46*(plates.gr-.5);
   vec3 slopeView=mat3(viewMatrix)*(tilt.x*east+tilt.y*up);
   #ifdef GLACIER
    vec3 chisel=vec3(stratum.rg-.5,seams.r-.5);
    slopeView=.19*slopeView+mat3(viewMatrix)*(.12*chisel+.1*(seams.grb-.5)+vec3(.35*detail,.09*incision,.12*detail));
    normal=normalize(normal+slopeView-normal*dot(slopeView,normal));
   #else
    normal=normalize(normal+1.06*(slopeView-normal*dot(slopeView,normal)));
   #endif
  `).replace('#include <opaque_fragment>',`
   vec3 eyeDir=normalize(vViewPosition);
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   vec3 viewWorld=inverseTransformDirection(eyeDir,viewMatrix);
   float edge=pow(1.-clamp(dot(normal,eyeDir),.0,1.),3.);
   vec3 bounce=reflect(-viewWorld,nWorld);
   float glint=pow(max(0.,dot(bounce,normalize(vec3(-.79,.27,-.56)))),18.);
   float ridge=smoothstep(.18,.95,nWorld.y);
   float sunlit=smoothstep(.36,.95,vColor.r);
   float backLight=smoothstep(-.53,.86,bounce.y);
   vec3 amber=vec3(1.,.56,.29);
   #ifdef GLACIER
    // Approximate the optical path through a finite plate. Oblique rays
    // intersect a different layer below the air boundary. The Fresnel
    // reflection stays on the surface, independent of the trapped bubbles.
    vec3 rayIn=refract(-viewWorld,nWorld,1./1.31);
    float cosine=clamp(dot(normal,eyeDir),0.,1.);
    float fresnel=.018+.982*pow(1.-cosine,5.);
    float pathLength=(.68+.62*stratum.a+.56*rock.a+1.84*fissure.r)/max(.52,-dot(rayIn,nWorld));
    vec2 offset=(rayIn.xy+vec2(.64,.19)*rayIn.z)*pathLength;
    vec4 buried=texture2D(laminae,icePlane+offset*vec2(.021,.037));
    vec3 interior=texture2D(faults,facet+offset*.039).rgb;
    float cleft=(1.-stratum.b)*(1.-stratum.b);
    float vein=(1.-seams.b)*(1.-seams.b);
    float air=(.23+.77*buried.a)*(.35+.65*occlusion);
    float band=sin(.69*section.y+.13*section.x+1.91*slab+.7*rock.a);
    float milk=smoothstep(.16,.73,.45*base.b+.33*grit.g+.29*strata.g+.29*slab+.11*band);
    float clear=smoothstep(.08,.79,.39*stratum.a+.33*buried.b+.45*slab+.12*band);
    float top=smoothstep(.16,.9,nWorld.y-.35*nWorld.x+.31*(rock.a-.45));
    #if ICEBED
     top*=.36+.46*smoothstep(-1900.,-1750.,mineralPoint.z)*smoothstep(-1550.,-1310.,mineralPoint.z);
    #endif
    float light=smoothstep(.03,.94,.53*sunlit+.33*clear+.25*top+.12*air);
    vec3 transmittance=exp(-vec3(1.86,.46,.36)*pathLength*opticalIce.y);
    vec3 indirect=vec3(.002,.009,.023)+vec3(.004,.043,.057)*milk;
    vec3 day=vec3(.32,.95,1.)*(.09+.88*light)*(.17+air)*(.26+.74*clear);
    indirect+=opticalIce.x*day*transmittance;
    indirect+=vec3(.012,.091,.099)*(.53*interior.r+.5*interior.g+.62*(1.-buried.b));
    vec3 exposed=mix(vec3(.115,.29,.44),vec3(1.,.83,.64),top)*(.29+.87*milk+.44*grit.r);
    float frost=opticalIce.w*(.64*top+.29*milk+.23*slab+.17*seams.a+.14*cleft);
    float powder=smoothstep(.65,1.18,frost)*(.17+.83*light);
    vec3 ice=mix(indirect+.23*outgoingLight,exposed,powder);
    // Open cracks expose unbleached planes. Narrow glints break up the
    // large wetted surfaces without outlining every polygon.
    float crack=.075*cleft+.05*vein+.18*fault.g+.33*fault.r+.13*micro.r+.25*micro.b;
    ice+=vec3(.4,.77,.82)*crack*(.055+.79*milk+.46*clear)*light;
    // Bright compressed snow over deeply shadowed, saturated fissures.
    vec3 firnTint=mix(vec3(.134,.44,.76),vec3(.94,1.,1.11),clamp(.35*top+.74*fissure.b+.19*frostMap.b,0.,1.));
    float scatter=smoothstep(.12,.89,.43*fissure.b+.26*frostMap.b+.13*top+.16*milk+.14*clear);
    vec3 body=vec3(.013,.119,.281)+vec3(.036,.19,.247)*clear;
    vec3 crust=mix(body,firnTint,scatter*opticalIce.w*.88);
    crust*=.23+.48*light+.18*sunlit+.11*top;
    float grains=clamp(1.+.98*detail+.38*(frostMap.b-.5)+.23*(slab-.27),.19,1.81);
    ice=mix(ice*vec3(.53,.95,1.18),crust,.47)*grains;
    float glaze=smoothstep(.21,.83,scatter+.14*sunlit+.13*ridge+.21*detail);
    ice*=mix(vec3(.195,.74,1.34),vec3(.45,.91,1.24),glaze);
    ice*=.66+.37*sunlit+.11*top;
    ice+=vec3(.18,.24,.22)*glaze*glaze*powder;
    ice=mix(ice,vec3(.005,.033,.105)*(.56+.64*light)+.14*ice,.64*incision);
    ice*=mix(vec3(.60,.78,.96),vec3(1.),smoothstep(.12,.76,light+.08*top));
    vec2 skyUv=vec2(.48+.43*atan(bounce.x,-bounce.z),.73+.84*asin(clamp(bounce.y,-1.,1.)));
    // A rough ice reflection has a finite cone even at grazing angles.
    vec3 sky=textureLod(summits,clamp(skyUv,.005,.995),1.54+roughnessFactor*2.7+2.*powder).rgb;
    vec3 reflection=mix(vec3(.025,.079,.13),sky,smoothstep(-.48,.17,bounce.y));
    float rim=pow(max(0.,dot(bounce,normalize(vec3(-.64,.29,-.72)))),67.);
    float reflected=clamp(opticalIce.z*(.029+.067*clear+.64*fresnel)*(.98-.56*powder),.0,.94);
    outgoingLight=mix(ice,reflection,reflected);
    outgoingLight+=opticalIce.z*amber*(glint*.82+rim*1.81+top*top*.073)*(.06+.94*sunlit)*(.22+.81*clear);
    #if !ICEBED
     // Irradiance from the actual canyon, baked at the vertices. Where
     // the ice is exposed, trapped air scatters the sky almost neutrally.
     // Compressed inclusions remain cyan in the shadow of a break.
     float aperture=vColor.g, direct=vColor.b;
     vec3 macroNormal=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
     float faceLight=max(0.,dot(macroNormal,normalize(vec3(-.71,.68,-.38))));
     float cap=smoothstep(-.45,.82,macroNormal.y);
     float skyLight=(.29+.71*aperture)*(.53+.47*cap);
     float directLightIce=direct*(.14+.86*faceLight);
     // Opposing planes keep the pressure texture from stretching into
     // parallel bands where a curved abutment turns tangent to one plane.
     vec2 eastUV=vec2(m.z-.14*m.y+.08*m.x,m.y+.28*m.z);
     vec2 southUV=vec2(m.x+.16*m.y-.06*m.z,m.y-.23*m.x);
     vec2 offsetUV=.009*rock.gr+.004*plates.gr+.003*strata.gb;
     vec3 pressureEast=texture2D(seracMap,eastUV*vec2(.049,.041)+offsetUV).rgb;
     vec3 pressureSouth=texture2D(seracMap,southUV*vec2(.056,.047)+offsetUV).rgb;
     float eastFace=smoothstep(-.54,.54,abs(macroNormal.x)-abs(macroNormal.z));
     vec3 flake=mix(pressureSouth,pressureEast,eastFace);
     // The roof can face down into the arch. Reproject its pressure bands
     // on the horizontal plane so fissures don't follow a stretched seam.
     float capWeight=smoothstep(.38,.86,abs(macroNormal.y));
     vec2 flatUV=mat2(.91,-.41,.41,.91)*m.xz*vec2(.045,.052)+offsetUV;
     vec3 ceiling=texture2D(seracMap,flatUV).rgb;
     flake=mix(flake,ceiling,capWeight);
     float bright=smoothstep(.13,.81,flake.b+.16*detail+.25*fissure.b-.35*incision);
     float bubbles=clamp(.11+.35*bright+.19*scatter+.47*skyLight-.32*incision+.17*(flake.b-.5),0.,1.);
     float structure=.88*(flake.g-.5)+1.07*(frostMap.g-.5)+.26*(flake.b-.5)+.22*(rock.b-.5);
     float recess=smoothstep(.36,.91,flake.r+.39*fissure.r);
     float ambient=.33+.74*skyLight+.16*cap;
     float density=clamp(1.+fieldLight.z*(structure-.27*recess),.11,1.91);
     vec3 substrate=outgoingLight*vec3(.38,1.026,.87);
     float luminance=dot(substrate,vec3(.21,.72,.07));
     vec3 snow=vec3(.79,.93,1.01)*(.102+1.13*luminance+.18*bright);
     vec3 frostLight=mix(substrate,snow,fieldLight.x*bubbles);
     vec3 scatterLight=vec3(.007,.13,.16)*(.26+.74*clear)*(1.1-bubbles)*(.23+.77*skyLight);
     vec3 sunIce=vec3(1.,.73,.48)*directLightIce*(.038+.29*bright+.99*glint);
     outgoingLight=(fieldLight.y*ambient*frostLight+fieldLight.w*sunIce)*density+scatterLight;
     // Vetas a dos profundidades. La segunda se desplaza por refracción
     // durante el vuelo rasante y se extingue al mirar de canto.
     vec3 eyeIce=normalize(cameraPosition-mineralPoint);
     float incidence=abs(dot(eyeIce,macroNormal));
     // Project a *single refracted point* onto both mineral planes. Mixing
     // their world UVs first stretched a metre of ice across hundreds of
     // texture repeats as the normal turned around the arch.
     vec3 crystalRay=refract(-eyeIce,macroNormal,1./1.31);
     vec3 subIce=m+crystalRay*(.32+.58*clear)/max(.48,-dot(macroNormal,crystalRay));
     vec2 deepSouth=vec2(subIce.x+.16*subIce.y-.06*subIce.z,subIce.y-.23*subIce.x);
     vec2 deepEast=vec2(subIce.z-.14*subIce.y+.08*subIce.x,subIce.y+.28*subIce.z);
     vec3 deepS=texture2D(seracMap,deepSouth*vec2(.056,.047)+offsetUV).rgb;
     vec3 deepE=texture2D(seracMap,deepEast*vec2(.049,.041)+offsetUV).rgb;
     vec3 deeper=mix(deepS,deepE,eastFace);
     float fracture=smoothstep(.44,.87,deeper.r+.35*pressureEast.g-.18*flake.b);
     float edgeIce=pow(1.-incidence,3.);
     float layerFade=(1.-smoothstep(28.,97.,length(vViewPosition)))*(1.-capWeight);
     // A narrow air seam whitens at the front edge. The recess behind
     // it absorbs warm light, with the strongest contrast in clear ice.
     float fissureDepth=deeper.r-.61+.16*(frostMap.g-.5);
     float pxIce=clamp(fwidth(fissureDepth),.002,.28);
     float flint=(1.-smoothstep(.004,.026+pxIce,abs(fissureDepth)))*(1.-smoothstep(.039,.17,pxIce));
     float nearIce=layerFade*(.38+.62*clear);
     outgoingLight*=1.-.23*fracture*layerFade;
     outgoingLight*=1.+nearIce*(.64*(deeper.g-.5)-.21*fracture);
     outgoingLight+=vec3(.22,.43,.57)*nearIce*flint*(.24+.76*skyLight);
     outgoingLight+=vec3(.015,.095,.137)*layerFade*(skyLight+.23)*(fracture+.69*edgeIce)*(.41+.59*deeper.g);
     // Blue skylight in the occluded wall. Thin fissures scatter the low
     // warm sun where the source is still visible over the opposite ridge.
     float coolShade=(1.-directLightIce)*(.66+.34*(1.-skyLight));
     outgoingLight*=mix(vec3(1.,.98,.95),vec3(.47,.755,.95),coolShade);
     outgoingLight+=vec3(.17,.061,.013)*directLightIce*bright*(1.-recess);
     // Dense ice below the lip absorbs the red component. Coarse grain
     // scatters the sky and a thinner polished facet transmits amber light.
     float passage=smoothstep(1320.,1575.,-m.z)*(1.-smoothstep(1740.,1830.,-m.z));
     float glassBand=passage*smoothstep(.1,.79,1.-.51*bright+.21*flake.g-.39*aperture);
     float grooves=smoothstep(.15,.74,flake.r+.36*frostMap.r);
     float fresnelGlow=pow(1.-abs(dot(macroNormal,viewWorld)),3.);
     vec3 crystalTone=outgoingLight*vec3(.27,.81,.91);
     crystalTone+=vec3(.002,.127,.136)*(.25+.75*direct)*(.15+.85*flake.b);
     crystalTone*=.71+.45*flake.g-.32*grooves;
     vec3 litEdge=vec3(.39,.83,.89)*(.04+.87*direct)+vec3(1.,.51,.16)*direct*faceLight;
     crystalTone+=litEdge*pow(fresnelGlow,2.)*(.13+.39*flake.g);
     outgoingLight=mix(outgoingLight,crystalTone,.89*glassBand);
     // Diffusion through ridges of translucent ice. Sample neighbouring
     // irradiance at two footprint radii, attenuating red most strongly.
     float opticalDepth=.18+2.75*bright+1.4*grooves;
     vec3 transmission=exp(-opticalDepth*vec3(2.61,.53,.29));
     float diffusion=.48*flake.b+.32*deeper.b+.20*buried.b;
     float backlit=max(0.,dot(-viewWorld,normalize(vec3(-.71,.68,-.38))));
     outgoingLight+=transmission*(.12+.28*backlit)*diffusion*(.16*aperture+.84*direct)*(1.-.68*faceLight);
     outgoingLight+=vec3(.024,.068,.076)*capWeight*passage*(1.-grooves);
     // Unlit inclusions stay blue-green at the base of the glacier.
     float under=1.-smoothstep(.04,.56,aperture+.19*vColor.r+.27*direct+.13*(flake.b-.5));
     outgoingLight*=mix(vec3(1.),vec3(.093,.46,.56),under);
     outgoingLight+=under*vec3(.002,.023,.037)*bright;
     // A second population of air pockets just below the rind, projected
     // through the same sight line as the deep crevasses. The contrast
     // falls off with distance and local thickness.
     vec3 pocketPoint=m+crystalRay*.127;
     vec3 occludedAir=texture2D(faults,(pocketPoint.xy+.18*pocketPoint.z)*.134).rgb;
     vec3 frozenAir=texture2D(faults,(pocketPoint.zy-.21*pocketPoint.x)*.172).rgb;
     vec3 airLayer=mix(occludedAir,frozenAir,eastFace);
     float detailWeight=1.-smoothstep(12.,44.,length(vViewPosition));
     float fadeIce=detailWeight*(1.-capWeight)*(.27+.66*scatter);
     outgoingLight+=vec3(.39,.73,.81)*fadeIce*(.23*airLayer.r+.51*airLayer.b)*(.4+.6*skyLight);
     float chipsIce=smoothstep(.48,.86,incision+.51*recess+.2*airLayer.g);
     outgoingLight*=1.-chipsIce*.088*passage;
     outgoingLight+=passage*vec3(.065,.155,.178)*chipsIce*pow(max(.0,edgeIce),.68)*(.43+.67*step(.35,aperture));
     // Compress specular whites without clipping away warm detail on the rim.
     float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
     // A direct sRGB surface has no HDR resolve to roll off the
     // highlights. Keep its asymptotic peak below the white point.
     float over=max(peak-(directScreen?.54:.75),0.);
     outgoingLight*=1.-over*over/(max(peak,.001)*((directScreen?.39:.61)+over));
    #endif
    #if ICEBED
     // Screen the bed from direct skylight under the shelf. The contour
     // remains visible behind both legs of the arch even in the far fog.
     float shadow=smoothstep(1470.,1640.,-mineralPoint.z)*(1.-smoothstep(1770.,1880.,-mineralPoint.z));
     vec3 snowMix=mix(vec3(.079,.214,.369),vec3(.62,.79,.96),smoothstep(.24,.85,fissure.b+.18*detail+.16*slab));
     float snowDepth=smoothstep(.19,.84,fissure.b+.25*frostMap.g+.19*detail-.2*incision);
     float shade=.08+.59*smoothstep(.04,.36,vColor.r+.04*rock.b+.095*(frostMap.b-.6));
     vec3 neve=snowMix*shade*clamp(.76+detail*.87+.55*(frostMap.b-.5)+.26*base.r,.13,1.31);
     outgoingLight=mix(outgoingLight*shade,neve*vec3(.74,.96,1.15),.34+.42*snowDepth)*mix(vec3(.67,.81,.91),vec3(.135,.283,.375),shadow);
     float sunSpot=insolation(mineralPoint)*(1.-shadow);
     vec2 driftUV=vec2(m.x+.35*m.z,m.z-.18*m.x);
     vec4 sastrugi=texture2D(schist,driftUV*vec2(.061,.013));
     vec4 powderGrain=texture2D(schist,driftUV*vec2(.203,.073)+sastrugi.rg*.018);
     float cover=smoothstep(.24,.78,sastrugi.a+.32*powderGrain.b-.13*incision);
     float accumulation=smoothstep(893.,1010.,-m.z)*(1.-smoothstep(1480.,1590.,-m.z));
     vec3 packed=vec3(.178,.298,.45)*shade*(.44+.63*sastrugi.b+.51*powderGrain.a);
     outgoingLight=mix(outgoingLight,packed,accumulation*(.23+.61*cover));
     vec3 powderSun=vec3(.40,.252,.11)*sunSpot*(.35+.65*snowDepth)*shade;
     outgoingLight=outgoingLight*mix(vec3(.65,.78,.96),vec3(1.08,.98,.87),sunSpot)+powderSun;
    #endif
   #else
    // World-scale grain survives the steep folds and the top of the lip.
    float nearTop=(1.-smoothstep(170.,380.,-mineralPoint.z))*smoothstep(.13,.74,abs(nWorld.y));
    vec3 crag=texture2D(map,mineralPoint.xz*.052+strata.gb*.06).rgb;
    vec3 flakes=texture2D(map,mineralPoint.xz*.317+crag.bg*.012).rgb;
    outgoingLight=mix(outgoingLight,outgoingLight*(.33+crag*2.41+flakes*.77),nearTop);
    float wet=smoothstep(.06,.6,base.r+grit.r*.63);
    float seam=smoothstep(.018,.38,1.42*bedding.r+grit.r*.18);
    float facing=clamp(dot(nWorld,normalize(vec3(-.71,.63,-.32))),0.,1.);
    float canyon=smoothstep(290.,690.,-mineralPoint.z);
    vec3 joint=mix(vec3(.22,.27,.32),vec3(1.32,1.19,1.),seam);
    outgoingLight*=mix(vec3(1.),joint,canyon);
    outgoingLight+=canyon*seam*wet*wet*(vec3(.092,.126,.163)+vec3(.54,.3,.134)*facing);
    outgoingLight+=canyon*(.06+.75*wet)*glint*vec3(.68,.46,.28);
    outgoingLight+=vec3(.006,.011,.025)+vec3(.09,.18,.34)*edge*(.28+wet);
    outgoingLight+=amber*(glint*(.1+wet)*1.55+ridge*wet*.21);
    // Broken snow line at the high pass. Down-facing ledges stay bare.
    float alpine=1.-smoothstep(610.,910.,-mineralPoint.z);
    float cover=alpine*smoothstep(.38,.93,nWorld.y+.32*strata.r+.13*grit.r+nearTop*(crag.r*.56-.14));
    float exposed=smoothstep(.09,.98,dot(nWorld,normalize(vec3(-.76,.62,-.35))));
    vec3 powder=mix(vec3(.18,.285,.43),vec3(.96,.78,.62),exposed)*(.48+.72*grit.r)*mix(1.,.67+crag.b*1.06+flakes.g*.82,nearTop);
    outgoingLight=mix(outgoingLight,powder,cover);
    #ifndef RIVERBED
     float local=1.-smoothstep(137.,296.,-mineralPoint.z);
     vec3 seams=mix(bedding,crag,smoothstep(.39,.9,abs(nWorld.y)));
     float mineralLight=clamp(.27+1.28*strata.r+.9*seams.g+.63*flakes.r,.35,1.51);
     vec3 granite=vec3(.082,.116,.176)*mineralLight*mineralLight;
     granite+=vec3(.47,.244,.113)*mineralLight*exposed*sunlit;
     float frost=smoothstep(.51,.85,nWorld.y+seams.b*.64-.17*strata.g);
     outgoingLight=mix(outgoingLight,mix(granite,powder,frost),.83*local);
    #endif
    outgoingLight+=alpine*amber*.33*exposed*sunlit;
    float highFace=smoothstep(.24,.74,rock.a+.27*plates.a);
    float ledge=smoothstep(.24,.75,rock.b+.28*plates.b);
    float shelter=occlusion*occlusion*(.38+highFace*.88);
    vec3 slate=vec3(.028,.041,.062)+vec3(.113,.125,.137)*bedding.g;
    vec3 strataLight=vec3(1.,.63,.32)*(.11+wet*.3)*facing*sunlit*ledge;
    outgoingLight=mix(outgoingLight,((.31+.12*highFace)*outgoingLight+.77*slate+.74*strataLight)*shelter,.77*steep);
    outgoingLight*=mix(1.,.67+.41*occlusion,cover);
   #endif
   #if (defined(GLACIER) && ICEBED) || defined(RIVERBED)
    // Both materials carry the same broken crust over the glacier lip.
    float lipDistance=abs(-mineralPoint.z-2050.);
    if(lipDistance<24.){
     vec4 drifts=texture2D(schist,mineralPoint.xz*vec2(.044,.065));
     vec4 grains=texture2D(schist,mineralPoint.xz*.31+.09*drifts.rg);
     float frostEdge=1.-smoothstep(1.5,7.+drifts.a*12.+grains.b*5.,lipDistance);
     vec3 rime=mix(vec3(.047,.105,.17),vec3(.55,.71,.82),smoothstep(.12,.94,.68*drifts.a+.45*grains.b));
     outgoingLight=mix(outgoingLight,rime,frostEdge);
    }
   #endif
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',`
   vec3 beforeMist=gl_FragColor.rgb;
   #include <fog_fragment>
   float below=smoothstep(6.,88.,cameraPosition.y-mineralPoint.y);
   float detailWindow=below*(1.-smoothstep(310.,515.,vFogDepth));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,beforeMist,.62*detailWindow);
   float reach=1.-smoothstep(105.,350.,vFogDepth);
   float station=-mineralPoint.z;
   float gorge=max(1.-smoothstep(150.,340.,station),smoothstep(2055.,2120.,station)*(1.-smoothstep(2380.,2660.,station)));
   #ifndef RIVERBED
    // Soften the meeting of the canyon wall and riverbed without fogging
    // the rims into solid white silhouettes against the distant mountain.
    float deepValley=smoothstep(.12,.58,normalize(vViewPosition).y)*gorge;
    gl_FragColor.rgb*=1.-deepValley*vec3(.4,.31,.21);
    gorge=deepValley;
   #else
    gorge*=smoothstep(-2.,24.,station);
    float bend=sin(station*.038)*.56+.35*cos(station*.093)+.1*sin(station*.28);
    float width=10.8+5.8*sin(station*.047)+9.*grit.b;
    float river=abs(mineralPoint.x-12.*bend-3.*base.r);
    float bank;
    // Braided meltwater. Shape the shoreline with fixed moraine detail and
    // advect the foam alone, preventing the banks from sliding downstream.
    vec2 delta=vec2(mineralPoint.x-12.*bend,station);
    vec4 gravelBed=texture2D(schist,delta*vec2(.036,.018));
    float braid=1.-smoothstep(.45,3.1,abs(river-width*1.44-6.*sin(.11*station)+5.*gravelBed.a));
    float shallows=river/max(1.,width)+.91*(gravelBed.a-.45)+.32*(plates.a-.43);
    bank=smoothstep(.80,1.05,shallows)*(1.-.8*braid);
    vec4 spray=texture2D(schist,(delta-vec2(0.,streamTime*6.))*vec2(.15,.047));
    float foam=smoothstep(.57,.91,spray.b+.28*spray.a+.25*shallows-.1);
    float cool=smoothstep(.11,.91,.59*spray.a+.51*gravelBed.a+.31*shallows);
    vec3 current=mix(vec3(.012,.092,.138),vec3(.071,.39,.415),cool);
    current=mix(current,vec3(.57,.72,.78),.68*foam*foam);
    vec3 ravine=mix(vec3(.032,.049,.077),vec3(.395,.363,.315),smoothstep(.22,.8,gravelBed.a+base.r*.66));
    vec3 ground=mix(current,ravine*occlusion,bank);
    ground*=.32+.84*smoothstep(.04,.78,rock.a+.14*gravelBed.b);
    ground*=mix(vec3(.37,.49,.65),vec3(.62,.78,.88),1.-bank)*smoothstep(.009,.37,vColor.g);
    ground+=vec3(.009,.018,.033);
    ground=mix(ground,vec3(.17,.26,.365),(.48-.23*detailWindow)*smoothstep(18.,364.,vFogDepth));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,ground,gorge);
    // Wind-packed snow, streaks of exposed scree and a broken shadow line.
    float upper=1.-smoothstep(785.,850.,station);
    upper*=smoothstep(186.,310.,station);
    if(upper>0.){
     vec2 p=vec2(mineralPoint.x,station);
     vec4 drift=texture2D(schist,p*vec2(.027,.011));
     vec4 dust=texture2D(schist,p*vec2(.11,.051)+.07*drift.rg);
     float shade=smoothstep(.046,.372,vColor.g+.14*(drift.b-.5)+.07*(dust.a-.5));
     float outcrop=smoothstep(.49,.69,.43*drift.a+.24*dust.b+.19*base.b+.23*(1.-shade));
     float sun=smoothstep(-.24,.6,.04*p.x+.59*sin(station*.061+p.x*.063)+.20*sin(station*.17)+.68*drift.a-.51);
     vec3 white=mix(vec3(.18,.28,.433),vec3(.87,.70,.56),sun)*(.85+.27*drift.a+.13*dust.b);
     vec3 moraine=vec3(.054,.066,.079)*(.31+1.34*grit.g+drift.b);
     vec3 snowfield=mix(white,moraine,outcrop)*(.39+.61*shade);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,snowfield,upper*(1.-smoothstep(110.,265.,vFogDepth)));
    }
    // Place the rapids on the terrain itself so the river cannot hover
    // above rocks or cut across the trees at the height of their crowns.
    float water=smoothstep(2390.,2640.,station)*(1.-smoothstep(3360.,3570.,station));
    if(water>0.){
     float ox=5.1*sin(station*.024)+2.3*sin(station*.066+.6)+1.1*cos(station*.131);
     vec2 uv=vec2((mineralPoint.x-ox)*.17,station*.14);
     vec3 change=texture2D(map,uv*vec2(.34,.21)).rgb;
     vec4 bar=texture2D(schist,uv*vec2(.27,.16));
     float bend=uv.x+.12*sin(uv.y*3.4)+.17*change.g+.55*(bar.a-.46);
     float riverWidth=.43+.19*sin(uv.y*.63)+.26*change.b;
     float shore=abs(bend)/riverWidth;
     vec3 swirl=texture2D(map,uv*vec2(.94,.49)+vec2(.04*change.g,-.2*streamTime)).rgb;
     vec3 splash=texture2D(map,uv*2.77+vec2(.43*swirl.g,-1.6*streamTime)).rgb;
     // Eddies in moving channels and foam concentrated on fixed gravel bars.
     vec4 rapid=texture2D(schist,uv*vec2(.81,.32)+vec2(.11*bar.r,-.14*streamTime));
     float churning=.26*shore+.96*rapid.b+.46*rapid.a+.31*swirl.g+.67*splash.r;
     float surf=smoothstep(.99,1.31,churning+.11*sin(uv.y*3.1));
     vec3 pool=mix(vec3(.002,.035,.06),vec3(.094,.42,.48),smoothstep(.22,.94,rapid.a+.26*bar.a+.56*swirl.b));
     float skyRay=smoothstep(.41,.81,rapid.r+.42*splash.g);
     vec3 stream=mix(pool,vec3(.37,.56,.71),.41*skyRay);
     stream=mix(stream,vec3(.85,.94,.93),surf);
     float beam=insolation(mineralPoint);
     stream*=mix(vec3(.41,.56,.71),vec3(1.22,1.08,.93),beam);
     vec3 gravel=mix(vec3(.018,.035,.058),vec3(.44,.295,.168),smoothstep(.095,.42,grit.r+change.g*.2));
     vec3 bankColor=mix(stream,gravel,smoothstep(.54,.86,shore+.19*grit.r));
     float footprint=1.-smoothstep(.93,1.66,shore+strata.r*.22);
     float pebbles=smoothstep(.33,.72,bar.b+.27*grit.r+.46*strata.g);
     vec3 moraine=mix(vec3(.012,.014,.018),vec3(.12,.089,.068),pebbles);
     moraine*=mix(vec3(.39,.52,.72),vec3(1.47,1.17,.85),beam);
     vec3 dry=mix(gl_FragColor.rgb,moraine,.77);
     vec3 riverValley=mix(dry,bankColor,footprint);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,riverValley,water*(1.-smoothstep(44.,163.,vFogDepth)));
    }
   #endif
   #if defined(GLACIER) && !ICEBED
    reach=1.-smoothstep(140.,390.,vFogDepth);
   #endif
   if(moonlight)gl_FragColor.rgb*=vec3(.148,.235,.408);
   gl_FragColor.a=mix(reach,1.-smoothstep(282.,563.,vFogDepth),max(gorge,.61*detailWindow));
  `)
 }
 return mat
}

// Distort only the reflected light, keeping the flying suit and the horizon sharp.
// The irregular lines and the sun flecks stay anchored to the ice sheet.
export function mirrorFinish(refl,ice,cracks){
 const m=refl.material
 m.transparent=true
 m.depthWrite=false
 m.uniforms.halfLength={value:refl.geometry.parameters.height*.5}
 m.uniforms.coldNight=moonlight
 m.uniforms.ice={value:ice}
 m.uniforms.faults={value:cracks}
 m.vertexShader='varying vec2 sheet; varying vec3 toEye;\n'+m.vertexShader.replace('vUv = textureMatrix',`
  sheet=position.xy;
  toEye=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
  vUv = textureMatrix`)
 m.fragmentShader='varying vec2 sheet; varying vec3 toEye; uniform bool coldNight; uniform sampler2D ice; uniform sampler2D faults; uniform float halfLength;\n'+m.fragmentShader
 m.fragmentShader=m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
  vec2 uv=sheet*vec2(.055,.096);
  vec3 veins=texture2D(ice,uv).rgb;
  vec3 chips=texture2D(ice,sheet*vec2(.21,.83)).rgb;
  float rough=veins.g+.18*chips.b;
  vec2 drift=(chips.gb-.24)*vec2(.0011,.0016);
  vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+drift);
 `).replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
  float fleck=smoothstep(.28,.69,rough);
  float shaft=exp(-.17*abs(sheet.x+6.4+1.6*veins.b))*(coldNight?.13:1.);
  vec3 transmitted=refract(-normalize(toEye),vec3(0.,0.,1.),.763);
  vec2 refracted=transmitted.xy/max(.45,-transmitted.z);
  vec2 under=sheet+.142*refracted;
  vec2 under2=sheet+.427*refracted;
  // Material-space parallax on two stationary, buried layers. The
  // surface is not animated. The only motion is the observer's.
  vec3 sliver=texture2D(faults,mat2(.83,-.56,.56,.83)*under2*.073+.014*veins.br).rgb;
  vec3 air=texture2D(faults,under*.111+vec2(.31,.5)).rgb;
  float rim=1.-smoothstep(1.2,9.2,abs(abs(sheet.x)-12.4-3.4*veins.g));
  float frostCluster=smoothstep(.31,.73,.64*veins.b+.42*chips.r+.33*rim);
  float close=1.-smoothstep(6.,23.,length(toEye));
  vec3 splinter=texture2D(faults,sheet*.098+veins.bg*.006).rgb;
  vec3 glass=base.rgb*vec3(.76,.85,.92)+vec3(.001,.009,.019);
  float holes=(.56*air.b+.29*sliver.b+.28*splinter.b)*close;
  float vein=.55*sliver.r+.16*sliver.g+.38*splinter.r+.17*splinter.g;
  vec3 white=coldNight?vec3(.19,.42,.75):vec3(.63,.875,1.06);
  glass*=1.-.31*sliver.g-.18*air.g-.09*close;
  glass+=white*(vein*(.64+.39*close)+.53*holes);
  glass=mix(glass,white*(.4+.4*chips.r+.13*air.b),(.08+.58*rim)*frostCluster);
  glass+=vec3(.002,.026,.039)*close*(.5+frostCluster);
  glass+=vec3(.049,.095,.12)*fleck*(.14+chips.g);
  glass+=vec3(1.,.52,.22)*shaft*(.04+.82*fleck+.17*chips.b);
  float cut=smoothstep(.41,.85,veins.r+.47*chips.g);
  glass+=vec3(1.,.63,.24)*shaft*cut*cut*.88;
  float border=halfLength-abs(sheet.y);
  float frost=smoothstep(.6,12.+9.*veins.g+3.*chips.b,border);
  gl_FragColor=vec4(glass,frost);
 `)
}
