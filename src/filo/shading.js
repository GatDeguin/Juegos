import {valley} from './valley.js'
import * as T from 'three'
export function surfaces(scene,tex){
 const atlas=tex.material
 atlas.colorSpace=T.NoColorSpace;atlas.anisotropy=4
 const data={glacierSpan:{value:new T.Vector2()},atlas:{value:atlas},dawn:{value:tex.alba},stars:{value:tex.noche},climate:{value:new T.Vector4()},focus:{value:new T.Vector4()},clock:{value:0}}
 const sky=valley(scene,data)
 const snow=new T.MeshLambertMaterial({side:T.DoubleSide})
 snow.onBeforeCompile=p=>{
  Object.assign(p.uniforms,data)
  p.vertexShader='varying vec3 wPos; varying vec2 slope;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wPos=position;slope=uv;')
  p.fragmentShader=`uniform sampler2D atlas;
  uniform vec4 climate,focus;
  uniform vec2 glacierSpan;
  uniform float clock;
  varying vec3 wPos;
  varying vec2 slope;
  float h(vec2 p){vec3 k=fract(vec3(p.xyx)*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
  vec2 m(vec2 p){return .005+.49*abs(fract(p*.5)*2.-1.);}
  `+p.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 s=wPos.xz;
    vec2 warp=vec2(sin(s.y*.63+s.x*.41),cos(s.x*.67-s.y*.38));
    vec2 q=mat2(.93,.37,-.37,.93)*s*vec2(.172,.223)+warp*.13;
    vec3 frost=texture2D(atlas,vec2(0.,.5)+m(q)).rgb;
    float large=texture2D(atlas,vec2(0.,.5)+m(s*.056+warp*.052)).r;
    vec3 detail=texture2D(atlas,vec2(0.,.5)+m(mat2(.64,.77,-.77,.64)*s*.458+warp*.06)).rgb;
    frost=mix(frost,detail,.42);
    float fleck=h(floor(s*145.));
    float near=1.-smoothstep(1.,20.,length(vViewPosition));
    float along=-wPos.z-focus.y;
    float lateral=wPos.x-focus.x;
    float sun=smoothstep(.19,.65,reflectedLight.directDiffuse.r);
    float block=clamp(abs(slope.x)*.028+(.5-frost.g)*.45,0.,.62);
    float tree=climate.w;
    float band=smoothstep(-.12,.72,sin(s.x*.63+s.y*.84+large*.8)+cos(s.y*1.53+s.x*.6)*.52+sin(s.x*.39+s.y*2.65)*.21);
    sun*=1.-tree*band*.77;
    float groom=focus.z;
    vec3 cold=vec3(.061,.123,.246),hot=vec3(1.01,.715,.493);
    vec3 dxSnow=dFdx(wPos),dySnow=dFdy(wPos);
    vec3 faceSnow=normalize(cross(dxSnow,dySnow));
    vec3 sunRay=normalize(vec3(.81,.44,-.55));
    float facet=dot(faceSnow,sunRay);
    float exposure=smoothstep(.05,.78,facet+.28*(large-.52)+.41*(frost.g-.58));
    float lee=texture2D(atlas,vec2(0.,.5)+m(s*vec2(.033,.074)+.14*large)).r;
    float bank=smoothstep(.46,.89,lee+large*.41-.19);
    vec3 col=mix(cold,hot,sun*(.24+.55*exposure+.21*bank));
    col=mix(col,vec3(.144,.226,.348),.17*(1.-exposure)+.21*tree);
    col+=vec3(.028,.041,.074)*large;
    // Pasadas viejas de máquina y huellas que se pierden con la nieve nueva.
    // La coordenada del terreno mantiene los cortes quietos al girar la vista.
    float dist=slope.y;
    float bankCut=sin(dist*.086)+.44*sin(dist*.213+2.1);
    float line=slope.x-.46-3.76*bankCut;
    float footprint=clamp(fwidth(line),.002,.57);
    float nick=abs(abs(line)-.142);
    float groove=(1.-smoothstep(.029,.063+footprint,nick))*(1.-smoothstep(.07,.25,footprint));
    float drift=smoothstep(.36,.81,.57*lee+.43*detail.g);
    float traffic=mix(.33,.96,groom)*(1.-climate.z)*(1.-climate.y);
    float tamped=smoothstep(.06,.45,sin(slope.x*1.247+sin(dist*.03)*.35)+.82*drift);
    float table=clamp(groom+.36*tamped*traffic,0.,1.);
    float groomPhase=slope.x*138.+sin(s.y*.2)*.5+.26*frost.g;
    float lines=1.-smoothstep(.9,4.7,fwidth(groomPhase));
    float ripples=(sin(groomPhase)-.23*cos(groomPhase*2.))*.184*mix(.32,1.,drift)*table*near*lines;
    ripples+=traffic*near*((.082-.198*groove)*drift-.052*tamped);
    ripples-=.096*groove*drift*near*traffic;
    float chalk=texture2D(atlas,vec2(0.,.5)+m(s*vec2(2.7,1.33)+.132*warp)).r;
    ripples+=near*(chalk-.52)*(.11+.125*drift)*(.37+.63*(1.-groom));
    float wind=sin(23.*s.x+5.*s.y+large*6.+.94*warp.x);
    float crust=smoothstep(.3,.76,.63*lee+.25*large+.12*detail.r);
    float windFilter=1.-smoothstep(.8,3.1,fwidth(23.*s.x+5.*s.y));
    ripples+=.027*wind*near*(1.-groom)*(1.-crust)*windFilter;
    float grains=1.-smoothstep(.65,2.5,length(fwidth(s))*145.);
    fleck=mix(.5,fleck,grains);
    col*=vec3(.118,.135,.184)+.84*frost.rgb+.24*large+near*(fleck-.5)*.15+ripples;
    // Costra partida por el paso de tablas. Un borde toma luz y el otro
    // deja expuesta la nieve azul compactada en el fondo de la marca.
    float split=chalk+.41*large-.33*detail.r-.53;
    float splitPx=fwidth(split);
    float vault=near*(1.-smoothstep(.08,.32,splitPx))*(.25+.75*crust);
    float fissure=(1.-smoothstep(.006,.025+splitPx,abs(split)))*vault;
    float brightLip=(1.-smoothstep(.007,.023+splitPx,abs(split-.056)))*vault;
    col*=1.-vec3(.28,.21,.14)*fissure+.17*brightLip*sun;
    col*=1.-block*.68;
    // Millimetres of compacted corduroy, wind scour and displaced crystals.
    // Derive the gradient in metres, from unfiltered height samples. Doing
    // this on the antialiased lines would differentiate fwidth a second time.
    float packed=clamp(groom*.7+crust*.72+tamped*traffic*.21,0.,1.);
    float baseHeight=.017*frost.g+.031*large+.021*lee;
    float fineHeight=.0018*chalk+.0012*sin(groomPhase)*table
                    +.0039*wind*(1.-groom)*(1.-crust)-.009*max(0.,1.-nick*16.)*traffic;
    vec3 rxSnow=cross(dySnow,faceSnow),rySnow=cross(faceSnow,dxSnow);
    float areaSnow=max(1.e-8,dot(dxSnow,rxSnow));
    float micro=near*(1.-smoothstep(.008,.031,max(length(dxSnow),length(dySnow))));
    vec2 grade=vec2(dFdx(baseHeight),dFdy(baseHeight))+micro*vec2(dFdx(fineHeight),dFdy(fineHeight));
    vec3 grad=(rxSnow*grade.x+rySnow*grade.y)/areaSnow;
    grad*=inversesqrt(1.+6.5*dot(grad,grad));
    vec3 relief=normalize(faceSnow-grad*mix(.52,1.,near));
    vec3 skyRay=normalize(cameraPosition-wPos);
    float ndl=dot(relief,sunRay);
    float rough=mix(.78,.32,packed)*(.94+.12*frost.g);
    float spec=pow(max(0.,dot(skyRay,reflect(-sunRay,relief))),2./(rough*rough));
    float glancing=pow(1.-clamp(dot(skyRay,relief),0.,1.),3.);
    float scatter=(1.-packed)*max(0.,facet-ndl)*sun;
    col*=1.+(.36+.88*sun)*(ndl-facet);
    col+=vec3(.16,.31,.46)*scatter;
    col+=vec3(1.,.81,.65)*spec*sun*(.058+.24*packed)*(.73+.68*glancing);
    col+=vec3(.044,.069,.102)*glancing*packed*(.28+.72*near);
    col=mix(col,vec3(.43,.49,.6)*(.62+.48*frost.r),climate.y*.89);
    float vein=texture2D(atlas,m(s*.076+warp*.038)+.5).g;
    float glow=texture2D(atlas,m(s*.191+clock*.002)+.5).g;
    float fresnel=glancing;
    vec3 blue=vec3(.021,.104,.211)*(.38+.82*frost.r)+vec3(.027,.355,.59)*pow(glow,3.)+vec3(.11,.69,.75)*pow(vein,5.);
    blue+=vec3(.14,.39,.52)*fresnel*(.43+glow)+vec3(1.,.8,.57)*spec*.17;
    // Grietas con perspectiva: una segunda lectura queda bajo la superficie.
    vec2 refrOffset=.041*skyRay.xz/max(.42,abs(skyRay.y));
    float trapped=texture2D(atlas,m((s+refrOffset)*.076+warp*.038)+.5).g;
    blue+=vec3(.085,.37,.52)*smoothstep(.58,.88,trapped)*(1.-fresnel);
    blue*=.78+.32*trapped;
    float broken=abs(vein+.17*large-.62);
    float widthIce=fwidth(broken);
    blue+=vec3(.13,.31,.34)*(1.-smoothstep(.004,.019+widthIce,broken))
      *(1.-smoothstep(.04,.23,widthIce))*(.3+.7*glow);
    // Las ondulaciones reciben luz lateral y quedan más azules en sombra.
    vec2 dune=vec2(s.x+.26*s.y,s.y-.19*s.x);
    float ridge=sin(dune.x*41.+warp.x*3.4+sin(dune.y*4.1)+.22*large);
    float definition=near*(1.-smoothstep(.02,.12,length(fwidth(dune))));
    col*=1.+.068*ridge*definition*(1.-groom)*(1.-crust);
    col+=vec3(.04,.074,.111)*definition*pow(1.-abs(skyRay.y),2.)*(.54+.5*frost.b);
    // La nieve pasa a hielo donde pisa la tabla, también a distancia.
    // El suelo del tramo anterior no cambia al cruzar el umbral.
    float metres=-s.y-glacierSpan.x;
    float lane=mod(metres,152.);
    float under=min(min(lane-19.,133.-lane),glacierSpan.y+s.y-10.);
    float inside=step(0.,metres)*smoothstep(-2.,6.,under+1.8*(frost.b-.5));
    float shelter=step(0.,metres)*smoothstep(-1.,3.,under);
    col=mix(col,blue,inside)*mix(vec3(1.),vec3(.54,.67,.78),shelter);
    float light=exp(-.095*lateral*lateral-.018*(along-5.)*(along-5.))+.11*exp(-.032*lateral*lateral-.006*(along-13.)*(along-13.));
    float lamp=exp(-.26*pow(abs(abs(slope.x)-7.25),2.)-.21*pow(abs(mod(-s.y+8.,16.)-8.),2.));
    col=mix(col,(vec3(.012,.023,.054)+light*vec3(.4,.53,.76)+vec3(1.,.49,.165)*lamp)*(.17+frost.rgb*.97),climate.x);
    float glint=pow(max(0.,sin(dot(normalize(wPos-cameraPosition),vec3(19.,31.,26.))+fleck*57.)),6.);
    col+=smoothstep(.979,.998,fleck)*glint*grains*near*frost.r*vec3(1.46,1.18,.89)*(.075+.78*sun)*(.52+.62*crust);
    col*=1.-.24*tree*band;
    float shade=exp(-7.*lateral*lateral-2.4*along*along)*focus.w;
    outgoingLight=col*(1.-shade*.76);
    #include <opaque_fragment>`)
 }
 function mapped(ix,iy,ice=false){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:ice?.18:.92,metalness:ice?.09:0})
  mat.customProgramCacheKey=()=>''+ix+iy
  mat.onBeforeCompile=p=>{
   Object.assign(p.uniforms,data)
   p.vertexShader='varying vec3 vFacet; varying vec2 vAt;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=uv;vFacet=normal;\n#ifdef USE_INSTANCING\n mat3 basis=mat3(instanceMatrix);vFacet=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));\n#endif\n')
   p.fragmentShader='uniform sampler2D atlas; varying vec3 vFacet; varying vec2 vAt; uniform float clock;\n'+p.fragmentShader.replace('#include <color_fragment>',`
    vec2 at=vec2(${ix},${iy})+.007+.486*abs(fract(vAt*.5)*2.-1.);
    vec3 surf=texture2D(atlas,at).rgb;
    ${ice?`vec2 seam=.507+.486*abs(fract(vAt*vec2(1.32,1.79)+.045*surf.rg)*2.-1.);
    vec3 cracks=texture2D(atlas,seam).rgb;
    bool portal=vAt.y<0.;
    if(portal){
      float t=-vAt.y;
      vec2 strata=.507+.486*abs(fract(vAt*vec2(.75,.48)+.09*surf.gb)*2.-1.);
      vec3 frost=texture2D(atlas,strata).rgb;
      float lip=smoothstep(.013,.36,t+.17*(cracks.g-.5));
      float facing=abs(normalize(vFacet).y);
      float cover=smoothstep(.49,.95,.46*facing+.55*t+.35*frost.r);
      surf=mix(vec3(.09,.25,.34),vec3(.26,.62,.76),lip)*(.65+.57*frost.g+.31*cracks.r);
      surf=mix(surf,vec3(.79,.86,.91)*(.74+.37*frost.g),cover);
      totalEmissiveRadiance+=surf*(.16+.32*lip);
    }
    surf=mix(surf,surf*cracks*1.9,.37);
    float skylight=pow(max(0.,sin(vAt.y*1.593+.65*sin(vAt.x*5.))),22.)*smoothstep(.18,.83,-normalize(vFacet).y);
    if(!portal)totalEmissiveRadiance+=vec3(.62,.83,1.)*skylight*pow(cracks.g,1.9);`:''}

    diffuseColor.rgb*=surf*surf;
    ${ix==='0.'?`
      vec3 nF=normalize(vFacet);
      vec3 rockP=(vec4(-vViewPosition,1.)*viewMatrix).xyz+cameraPosition;
      vec2 bed=vec2(rockP.x+.69*rockP.z,rockP.y-.28*rockP.z+.13*rockP.x);
      vec3 veins=texture2D(atlas,.008+.484*abs(fract(bed*vec2(.126,.217)+surf.rg*.081)*2.-1.)).rgb;
      // Break up stretched polar UVs. Vertical strata on the outcrop,
      // wind-blown snow on shallow ledges, and a dark seam under the lip.
      vec2 seam=vec2(rockP.z-.57*rockP.x,rockP.y+.12*rockP.z+.24*rockP.x);
      vec3 flake=texture2D(atlas,.008+.484*abs(fract(seam*vec2(.257,.46)+.067*veins.gb)*2.-1.)).rgb;
      vec3 cap=texture2D(atlas,vec2(.008,.508)+.484*abs(fract(rockP.xz*.123)-.5)*2.).rgb;
      float ledge=nF.y+.54*(surf.g-.54)+.48*(veins.g-.51)+.43*(flake.g-.46);
      float cover=smoothstep(.49,.73,ledge);
      float joint=1.-smoothstep(.016,.11,abs(ledge-.46));
      vec3 shale=mix(diffuseColor.rgb,veins*veins,.38)*(.39+.73*veins+.67*flake);
      shale*=vec3(.84,.91,.99)*(1.-.39*joint);
      diffuseColor.rgb=mix(shale,vec3(.48,.55,.68)*(.52+cap.r*.71+.16*flake.r),cover);
    `:''}
    ${ice?'float facet=pow(1.-abs(dot(normalize(vViewPosition),normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))))),3.);if(!portal){float mouth=1.-smoothstep(.0,.94,abs(mod(vAt.y*12.-19.,152.))*.094);totalEmissiveRadiance+=surf*surf*(.17+.045*sin(vAt.x*6.+vAt.y*8.+clock))+.14*facet*surf;diffuseColor.rgb*=.53-.32*mouth;}':''}`)
   if(ix==='0.')p.fragmentShader=p.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(clamp(.56+.36*flake.r+.21*joint,.38,.96),.89,cover);
   `)
  }
  return mat
 }
 return {data,sky,snow,ice:mapped('.5','.5',true),rock:mapped('0.','0.'),bark:mapped('.5','0.')}
}
