import * as T from 'three'

// Preserve the real cliff silhouette and bump detail. The blue light travelling
// through a fractured face is strongest in pale seams seen at grazing angles.
export function stone(map,ice,flow,bed=false){
 const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:ice?.26:.65,
  roughness:ice?.37:.57,color:ice?0x84eae1:0xbac1ce,side:T.DoubleSide,vertexColors:true,
  transparent:true,forceSinglePass:true,flatShading:false})
 mat.defines=ice?{GLACIER:1}:bed?{RIVERBED:1}:{}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.airflow=flow
  shader.vertexShader='varying vec3 mineralPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n mineralPoint=position;')
  shader.fragmentShader='uniform vec3 airflow; varying vec3 mineralPoint;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 coord=vMapUv;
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
    diffuseColor.rgb*=base*(.4+grit*.92+.21*strata)*vec3(.83,1.14,.73);
   #else
    vec3 relief=texture2D(map,mat2(.83,.56,-.56,.83)*coord*1.83+grit.xy*.041).rgb;
    diffuseColor.rgb*=mix(base,relief,.19)*(.6+grit*1.08+.97*strata);
    float quartz=smoothstep(.42,.77,strata.g+.18*grit.g);
    diffuseColor.rgb+=vec3(.087,.079,.071)*quartz;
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
    vec3 deep=vec3(.005,.055,.074);
    vec3 skyTint=mix(vec3(.018,.084,.16),vec3(.58,.84,.99),backLight);
    outgoingLight+=deep*(.35+base.b)+vec3(.035,.47,.54)*fissure*(.2+.68*edge);
    outgoingLight=mix(outgoingLight,skyTint,edge*(.24+.3*grit.g));
    outgoingLight+=vec3(.55,.68,.83)*ridge*sunlit*(.075+.4*fissure);
    outgoingLight+=amber*(glint*1.32+.09*ridge)*(.16+grit.g)*sunlit;
    outgoingLight*=mix(vec3(.23,.38,.46),vec3(1.),sunlit);
   #else
    // World-scale grain survives the steep folds and the top of the lip.
    float nearTop=(1.-smoothstep(170.,380.,-mineralPoint.z))*smoothstep(.13,.74,abs(nWorld.y));
    vec3 crag=texture2D(map,mineralPoint.xz*.052+strata.gb*.06).rgb;
    vec3 flakes=texture2D(map,mineralPoint.xz*.317+crag.bg*.012).rgb;
    outgoingLight=mix(outgoingLight,outgoingLight*(.33+crag*2.41+flakes*.77),nearTop);
    float wet=smoothstep(.06,.6,base.r+grit.r*.63);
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
    float bank=smoothstep(width*.77,width+.8,river);
    vec3 current=mix(vec3(.087,.49,.55),vec3(.48,.83,.82),smoothstep(.08,.33,grit.g));
    vec3 ravine=mix(vec3(.106,.161,.198),vec3(.38,.398,.41),base.r*1.8);
    float braid=1.-smoothstep(1.,3.6,abs(river-width*1.45-6.*sin(.11*station)));
    vec3 ground=mix(current,ravine*(.63+.97*grit.r),bank*(1.-.8*braid));
    ground=mix(ground,vec3(.49,.64,.75),(.69-.42*detailWindow)*smoothstep(18.,364.,vFogDepth));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,ground,gorge);
   #endif
   gl_FragColor.a=mix(reach,1.-smoothstep(212.,413.,vFogDepth),max(gorge,.61*detailWindow));
  `)
 }
 return mat
}

// Distort only the reflected light, keeping the flying suit and the horizon sharp.
// The irregular lines and the sun flecks stay anchored to the 207 m sheet.
export function mirrorFinish(refl,ice){
 const m=refl.material
 m.uniforms.ice={value:ice}
 m.vertexShader='varying vec2 sheet;\n'+m.vertexShader.replace('vUv = textureMatrix','sheet=position.xy; vUv = textureMatrix')
 m.fragmentShader='varying vec2 sheet; uniform sampler2D ice;\n'+m.fragmentShader
 m.fragmentShader=m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
  vec2 uv=sheet*vec2(.055,.096);
  vec3 veins=texture2D(ice,uv).rgb;
  vec3 chips=texture2D(ice,sheet*vec2(.21,.83)).rgb;
  float rough=veins.g+.31*chips.b;
  vec2 drift=(chips.gb-.24)*vec2(.003,.007);
  vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+drift);
 `).replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
  float fleck=smoothstep(.28,.69,rough);
  float shaft=exp(-.17*abs(sheet.x+6.4+1.6*veins.b));
  vec3 glass=base.rgb*vec3(.75,.84,.94)+vec3(.004,.018,.032);
  glass+=vec3(.08,.19,.28)*fleck*(.2+chips.g);
  glass+=vec3(1.,.52,.22)*shaft*(.04+.82*fleck+.17*chips.b);
  gl_FragColor=vec4(glass,1.);
 `)
}
