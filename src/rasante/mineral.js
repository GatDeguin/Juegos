import * as T from 'three'

// Preserve the real cliff silhouette and bump detail. The blue light travelling
// through a fractured face is strongest in pale seams seen at grazing angles.
export function stone(map,ice,flow,bed=false,cracks=null){
 const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:ice?.17:.72,
  roughness:ice?.22:.46,color:ice?0x84eae1:0xbac1ce,side:T.DoubleSide,vertexColors:true,
  transparent:true,forceSinglePass:true,flatShading:false})
 mat.defines=ice?{GLACIER:1}:bed?{RIVERBED:1}:{}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.airflow=flow
  shader.uniforms.schist=flow.stone
  if(bed)shader.uniforms.streamTime=flow.clock
  if(ice)shader.uniforms.faults={value:cracks}
  shader.vertexShader='varying vec3 mineralPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n mineralPoint=position;')
  shader.fragmentShader='uniform vec3 airflow; uniform float streamTime; uniform sampler2D faults,schist; varying vec3 mineralPoint;\n'+shader.fragmentShader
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
    // Project into two oblique cross sections of the same glacier, in metres.
    vec2 section=mat2(.84,.54,-.54,.84)*(mineralPoint.xy+vec2(.64,.19)*mineralPoint.z);
    vec2 facet=section*vec2(.057,.036)+strata.gb*.009;
    vec3 fault=texture2D(faults,facet).rgb;
    vec3 micro=texture2D(faults,(mineralPoint.xz+vec2(-.19,.92)*mineralPoint.y)*.21).rgb;
    float slab=texture2D(map,.49*facet+.014*base.gb).g;
    diffuseColor.rgb*=base*(.21+.84*grit+.14*strata)*vec3(.66,.78,.64);
   #else
    vec3 relief=texture2D(map,mat2(.83,.56,-.56,.83)*coord*1.83+grit.xy*.041).rgb;
    diffuseColor.rgb*=mix(base,relief,.19)*(.6+grit*1.08+.97*strata);
    float quartz=smoothstep(.42,.77,strata.g+.18*grit.g);
    diffuseColor.rgb+=vec3(.087,.079,.071)*quartz;
   #endif
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 tilt=rock.rg-.5+.46*(plates.gr-.5);
   vec3 slopeView=mat3(viewMatrix)*(tilt.x*east+tilt.y*up);
   #ifdef GLACIER
    normal=normalize(normal+.38*(slopeView-normal*dot(slopeView,normal)));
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
    float fissure=smoothstep(.12,.62,base.g+.22*grit.g+.11*strata.g);
    float window=smoothstep(.122,.755,slab+.20*bedding.g+.11*strata.g);
    float milk=smoothstep(.18,.73,base.b+.38*bedding.b+.17*grit.b);
    float transmission=window*window*(.18+.82*fissure)*(.31+.63*sunlit);
    float fresnel=.022+.978*edge;
    vec3 horizon=mix(vec3(.011,.031,.07),vec3(.35,.49,.63),backLight);
    horizon+=vec3(.91,.51,.26)*pow(max(0.,1.-abs(bounce.y+.07)),9.)*(.09+sunlit*.81);
    vec3 interior=vec3(.002,.012,.028)+vec3(.003,.054,.069)*base.b;
    interior+=vec3(.009,.43,.48)*transmission;
    interior+=vec3(.105,.24,.35)*milk*fissure*(.09+sunlit*.36);
    float powder=smoothstep(.49,.89,ridge*.55+milk*.21+slab*.28+strata.r*.32)*sunlit;
    vec3 frosted=mix(vec3(.29,.47,.64),vec3(1.,.87,.74),smoothstep(-.33,.87,-nWorld.x))*(.56+.75*grit.r);
    outgoingLight=mix(outgoingLight*(.41+.76*window)+interior,frosted,powder);
    float rim=pow(max(0.,dot(bounce,normalize(vec3(-.64,.29,-.72)))),82.);
    outgoingLight=mix(outgoingLight,horizon,fresnel*(.58+.32*grit.b));
    outgoingLight+=vec3(.46,.82,.92)*(fault.g*.38+fault.r*.48+micro.r*.22+micro.b*.36)*(.18+.61*milk+.1*window);
    float depth=smoothstep(.13,.71,slab+.14*strata.g);
    outgoingLight*=mix(vec3(.44,.54,.72),vec3(.99,1.,1.),.61*depth+.39*sunlit);
    // Burial, trapped air and warm backscatter along projecting lips.
    float buried=smoothstep(.29,.72,rock.a+.21*plates.a);
    float bevel=smoothstep(.52,.87,rock.b)*smoothstep(.24,.73,plates.b);
    outgoingLight*=mix(vec3(.37,.55,.64),vec3(1.11,1.12,1.04),buried)*(.53+.54*occlusion);
    outgoingLight+=vec3(.29,.51,.59)*bevel*(.16+.77*fissure)*(.14+.86*sunlit);
    float crown=smoothstep(.11,.86,nWorld.y-.38*nWorld.x+.33*(rock.a-.45));
    float crystal=clamp(.24+.74*sunlit+.42*bevel,0.,1.);
    vec3 refracted=mix(vec3(.075,.275,.45),vec3(.94,.62,.31),crown*crown);
    outgoingLight+=refracted*crystal*(.22*edge+.54*crown*crown)*(.26+milk);
    outgoingLight+=amber*(glint*.85+rim*1.71+ridge*.078)*(.14+grit.g+.63*fresnel)*sunlit;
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
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',`
   vec3 beforeMist=gl_FragColor.rgb;
   #include <fog_fragment>
   float below=smoothstep(6.,88.,cameraPosition.y-mineralPoint.y);
   float detailWindow=below*(1.-smoothstep(231.,380.,vFogDepth));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,beforeMist,.62*detailWindow);
   float reach=1.-smoothstep(75.,245.,vFogDepth);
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
    // Place the rapids on the terrain itself so the river cannot hover
    // above rocks or cut across the trees at the height of their crowns.
    float water=smoothstep(2390.,2640.,station)*(1.-smoothstep(3360.,3570.,station));
    if(water>0.){
     float ox=5.1*sin(station*.024)+2.3*sin(station*.066+.6)+1.1*cos(station*.131);
     vec2 uv=vec2((mineralPoint.x-ox)*.17,station*.14);
     vec3 change=texture2D(map,uv*vec2(.34,.21)).rgb;
     float bend=uv.x+.12*sin(uv.y*3.4)+.17*change.g;
     float riverWidth=.43+.19*sin(uv.y*.63)+.26*change.b;
     float shore=abs(bend)/riverWidth;
     vec3 swirl=texture2D(map,uv*vec2(.94,.49)+vec2(.04*change.g,-.2*streamTime)).rgb;
     vec3 splash=texture2D(map,uv*2.77+vec2(.43*swirl.g,-1.6*streamTime)).rgb;
     float surf=smoothstep(.13,.58,swirl.g+.36*splash.r+.15*change.b+.105*shore);
     vec3 pool=mix(vec3(.01,.135,.17),vec3(.077,.43,.48),.34+.4*swirl.b+.1*sin(uv.y));
     vec3 stream=mix(pool,vec3(.73,.87,.85),surf*surf);
     vec3 gravel=mix(vec3(.018,.035,.058),vec3(.44,.295,.168),smoothstep(.095,.42,grit.r+change.g*.2));
     vec3 bankColor=mix(stream,gravel,smoothstep(.54,.86,shore+.19*grit.r));
     float footprint=1.-smoothstep(.93,1.66,shore+strata.r*.22);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,bankColor,footprint*water*(1.-smoothstep(44.,163.,vFogDepth)));
    }
   #endif
   gl_FragColor.a=mix(reach,1.-smoothstep(212.,413.,vFogDepth),max(gorge,.61*detailWindow));
  `)
 }
 return mat
}

// Distort only the reflected light, keeping the flying suit and the horizon sharp.
// The irregular lines and the sun flecks stay anchored to the 207 m sheet.
export function mirrorFinish(refl,ice,cracks){
 const m=refl.material
 m.uniforms.ice={value:ice}
 m.uniforms.faults={value:cracks}
 m.vertexShader='varying vec2 sheet;\n'+m.vertexShader.replace('vUv = textureMatrix','sheet=position.xy; vUv = textureMatrix')
 m.fragmentShader='varying vec2 sheet; uniform sampler2D ice; uniform sampler2D faults;\n'+m.fragmentShader
 m.fragmentShader=m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
  vec2 uv=sheet*vec2(.055,.096);
  vec3 veins=texture2D(ice,uv).rgb;
  vec3 chips=texture2D(ice,sheet*vec2(.21,.83)).rgb;
  float rough=veins.g+.31*chips.b;
  vec2 drift=(chips.gb-.24)*vec2(.002,.003);
  vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+drift);
 `).replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
  float fleck=smoothstep(.28,.69,rough);
  float shaft=exp(-.17*abs(sheet.x+6.4+1.6*veins.b));
  vec3 splinter=texture2D(faults,sheet*.098+veins.bg*.006).rgb;
  vec3 glass=base.rgb*vec3(.76,.85,.92)+vec3(.001,.009,.019);
  glass+=vec3(.38,.78,.92)*(.13*splinter.r+.11*splinter.g+.17*splinter.b);
  glass+=vec3(.08,.19,.28)*fleck*(.2+chips.g);
  glass+=vec3(1.,.52,.22)*shaft*(.04+.82*fleck+.17*chips.b);
  gl_FragColor=vec4(glass,1.);
 `)
}
