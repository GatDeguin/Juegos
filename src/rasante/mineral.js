import * as T from 'three'

// Preserve the real cliff silhouette and bump detail. The blue light travelling
// through a fractured face is strongest in pale seams seen at grazing angles.
export function stone(map,ice,flow){
 const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:ice?.26:.65,
  roughness:ice?.37:.57,color:ice?0x84eae1:0xbac1ce,side:T.DoubleSide,vertexColors:true,
  transparent:true,forceSinglePass:true,flatShading:false})
 mat.defines=ice?{GLACIER:1}:{}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.airflow=flow
  shader.fragmentShader='uniform vec3 airflow;\n'+shader.fragmentShader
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
   #ifdef GLACIER
    diffuseColor.rgb*=base*(.45+grit*.94)*vec3(.83,1.14,.73);
   #else
    diffuseColor.rgb*=base*(.72+grit*1.24);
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
    float fissure=smoothstep(.094,.55,base.g+.22*grit.g);
    vec3 deep=vec3(.005,.055,.074);
    vec3 skyTint=mix(vec3(.018,.084,.16),vec3(.58,.84,.99),backLight);
    outgoingLight+=deep*(.35+base.b)+vec3(.035,.47,.54)*fissure*(.2+.68*edge);
    outgoingLight=mix(outgoingLight,skyTint,edge*(.24+.3*grit.g));
    outgoingLight+=vec3(.55,.68,.83)*ridge*sunlit*(.075+.4*fissure);
    outgoingLight+=amber*(glint*1.32+.09*ridge)*(.16+grit.g)*sunlit;
    outgoingLight*=mix(vec3(.23,.38,.46),vec3(1.),sunlit);
   #else
    float wet=smoothstep(.06,.6,base.r+grit.r*.63);
    outgoingLight+=vec3(.006,.011,.025)+vec3(.09,.18,.34)*edge*(.28+wet);
    outgoingLight+=amber*(glint*(.1+wet)*1.55+ridge*wet*.21);
   #endif
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',`
   #include <fog_fragment>
   gl_FragColor.a=1.-smoothstep(75.,245.,vFogDepth);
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
