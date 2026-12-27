import * as T from 'three'

// A repeatable volume in rest space keeps the small details attached through
// skinning, blinking and breathing, including across the UV cuts of the atlas.
// Independent channels for colour, follicle depth, oil and bead nucleation.
let volume
function grain(){
  if(volume)return volume
  const size=32,bytes=new Uint8Array(size**3*4)
  let seed=0xc8c7fae3
  for(let i=0;i<bytes.length;i++){
    seed=Math.imul(1664525,seed)+1013904223>>>0
    bytes[i]=seed>>>24
  }
  volume=new T.Data3DTexture(bytes,size,size,size)
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
  volume.magFilter=T.LinearFilter
  volume.minFilter=T.LinearMipmapLinearFilter
  volume.generateMipmaps=true
  volume.needsUpdate=true
  return volume
}

const common=`
uniform highp sampler3D dermis;
uniform vec4 exertion;
float falloff(vec2 d,vec2 radii){
  vec2 u=d/radii;
  return exp(-dot(u,u));
}
float band(float d,float width){
  float u=d/width;
  return exp(-u*u);
}
// Convert the height in metres to a surface gradient in view space.
// Limit the slope on grazing triangles and the eyelids.
vec3 skinRelief(vec3 n,vec3 pos,float height){
  vec3 a=dFdx(pos),b=dFdy(pos);
  vec3 r1=cross(b,n),r2=cross(n,a);
  float det=dot(a,r1);
  vec3 gradient=(dFdx(height)*r1+dFdy(height)*r2)*sign(det)/max(abs(det),1.e-8);
  return normalize(n-gradient*inversesqrt(1.+8.*dot(gradient,gradient)));
}
`

// In bind space the pad and the folds stay anchored as the skin stretches.
// Close the crease beside the nose and gather the cheek below the lid.
const regions=`
  vec3 h=vBody/.159;
  float x=abs(h.x),y=h.y;
  vec2 side=vec2(x,y);
  float front=smoothstep(.24,.87,h.z);
  float face=front*smoothstep(6.85,7.4,y);
  float cheek=face*falloff(side-vec2(.39,7.94),vec2(.28,.20));
  float brow=face*falloff(side-vec2(.245,8.60),vec2(.492,.31));
  float orbit=face*falloff(side-vec2(.31,8.19),vec2(.25,.12));
  float nose=face*falloff(side-vec2(0.,7.935),vec2(.127,.25));
  float lip=face*falloff(side-vec2(0.,7.42),vec2(.232,.074));
  float beard=front*smoothstep(6.85,7.13,y)*(1.-smoothstep(7.29,7.53,y-.74*x))*(1.-lip);
  float shoulder=falloff(side-vec2(2.,5.74),vec2(.60,.55));
  float elbow=falloff(side-vec2(3.53,3.85),vec2(.36,.44));
  float pec=front*falloff(side-vec2(.75,5.17),vec2(1.02,.76));
  float rib=front*falloff(side-vec2(.99,3.55),vec2(.51,.73));
  float chest=front*band(y-4.96,1.23)*(1.-smoothstep(1.43,1.96,x));
  float sternum=chest*band(h.x+.014*sin(5.2*y),.083+.044*band(y-5.37,.27))*band(y-5.12,.52);
  float fold=front*band(y-4.4-.092*x*x,.092)*band(x-.75,.63);
  float collar=front*band(y-5.64-.166*x+.08*sin(4.1*x),.071)*band(x-.78,.59);
  float medial=front*band(x,.046)*band(y-3.47,.71);
  float oblique=rib*band(x-1.19+.39*(3.58-y),.105);
  float fascia=front*band(x-.344,.241)*(band(y-3.91+.17*x+.092*h.x,.101)+
    .72*band(y-3.36-.084*x+.048*h.x,.093)+.44*band(y-2.88+.16*x,.088));
  float temple=face*falloff(side-vec2(.562,8.31),vec2(.10,.25));
  float furrow=face*band(x-.093,.024)*band(y-8.363,.11);
  float wrinkle=face*band(y-8.623+.11*x*x+.012*sin(12.*h.x),.018)*band(x,.38);
  float lid=face*band(y-8.067+.075*band(x-.29,.233),.023)*band(x-.32,.17);
  float upper=falloff(side-vec2(2.83,4.66),vec2(.61,.65))*smoothstep(-.43,.32,h.z);
  float groove=upper*band(y-7.01+.89*x+.11*sin(4.*h.z),.092);
  float hollow=front*band(x-.52+.072*(y-3.47),.094)*band(y-3.62,.80);
  float arm=smoothstep(2.05,2.64,x);
  float ridge=arm*band(y-7.33+.99*x+.061*sin(6.*h.x)+.025*sin(14.*h.z),.048)*band(x-3.24,1.04);
  float oily=clamp(.12+.53*brow+.42*cheek+.45*nose+.25*chest+.48*shoulder+.14*arm+.51*lip-.15*beard,0.,1.);
  float vascular=.64*cheek+.36*nose+.62*lip+.23*elbow+.16*pec+.13*shoulder;
  float detail=1.-.51*lip-.40*orbit;
  float occlusion=1.-.25*sternum-.19*fold-.12*medial-.121*hollow-.075*orbit-.10*collar
    -.14*oblique-.111*fascia-.162*groove-.153*temple-.092*lid-.117*furrow-.075*wrinkle;
  float relief=.00140*ridge-.0028*sternum-.0024*fold-.0018*hollow-.00084*medial+.0018*collar
    -.0018*oblique-.00162*fascia-.0023*groove-.00039*lid-.00037*wrinkle-.00063*furrow;
  // Escápula, infraespinoso y eje dorsal en el lado posterior de la piel.
  // El espacio de reposo acompaña la torsión del esqueleto en guardia.
  float back=1.-smoothstep(-.58,-.03,h.z);
  float spine=back*band(h.x-.024*sin(2.4*y),.136)*band(y-4.53,1.58);
  float scapula=back*band(x-.63-.18*(y-4.6),.125)*band(y-5.06,.71);
  float crest=back*band(y-5.01-.37*x,.086)*band(x-1.04,.58);
  float lat=back*band(y-3.59-.67*x,.16)*band(x-.96,.56);
  float neck=back*band(x-.24-.39*(6.45-y),.08)*band(y-6.04,.47);
  occlusion*=1.-.24*spine-.16*scapula-.14*crest-.116*lat-.103*neck;
  relief+=-.0052*spine-.0022*scapula+.0032*crest-.0028*lat-.0021*neck;
  vascular+=.19*back*shoulder+.13*scapula;
  float pigment=.234*beard+.068*arm+.045*chest;
  float film=clamp(.266+.35*brow+.22*cheek+.24*shoulder+.235*pec+.31*back*band(y-5.2,1.16)-.18*beard,0.,1.);
  if(shear.w>0. && face>0.){
    vec2 gap=vec2(vBody.x,vBody.y-8.03*.159)-pressure.xy;
    float contact=exp(-dot(gap,gap)*230.)*pressure.z*face;
    float nearSide=clamp(.5+pressure.x*h.x*13.,0.,1.);
    float bunch=nearSide*face*(pressure.z+.72*pressure.w);
    float slope=.49+.12*shear.y;
    float crease=x-.17-slope*(7.73-y)-.024*pressure.z+.035*shear.x*h.x*pressure.w;
    float pleat=band(crease,.034)*band(y-7.64,.187);
    float roll=band(crease-.078,.068)*band(y-7.68,.18);
    float underEye=y-8.017-.46*(x-.34)*(x-.34);
    float bag=band(x-.393,.216)*(band(underEye,.024)+.53*band(underEye+.070,.02));
    float pinch=band(y-7.504+.15*x,.026)*band(x-.189,.096);
    float furrows=pleat+.69*bag+.51*pinch;
    float crest=band(length(gap)-.034*shear.z,.019)*shear.w*cheek;
    relief+=bunch*(.00176*roll-.00161*furrows)+.00098*crest;
    occlusion*=1.-min(.47,bunch*(.19*pleat+.14*bag+.22*pinch));
    oily+=.19*crest+.085*bunch*roll;
    // Short pressure blanching, followed by warmth as the pad releases.
    diffuseColor.rgb*=vec3(1.)+contact*vec3(.045,.112,.12)
       -cheek*pressure.w*nearSide*vec3(.014,.087,.060);
  }
  vec3 point=vBody;
`

const legsRegion=`
  // Cylindrical rest coordinates. Use a full turn to meet at the calf seam.
  float phi=vMapUv.x*6.2831853;
  vec3 point=vec3(.099*cos(phi),.85*vMapUv.y,.099*sin(phi));
  float knee=band(vMapUv.y-.5,.095);
  float oily=.18+.21*knee,vascular=.18*knee,detail=1.;
  float occlusion=1.,relief=0.,pigment=.09,film=.29;
  float beard=0.,ridge=0.,face=0.;
`

// Move to finer bands with cyclic coordinate permutations so the octaves
// do not reinforce the lattice. Mipmaps integrate pores into the wider lobe
// in a long shot. All scales are in the fighter's undeformed space.
const surface=`
  vec3 p=point+exertion.yzw;
  vec4 tissue=texture(dermis,p*.91)-.5;
  vec4 tint=texture(dermis,p.yzx*3.76+tissue.rgb*.023)-.5;
  vec4 grain=texture(dermis,p.zxy*11.1+tint.gba*.036)-.5;
  vec4 micro=texture(dermis,p*24.4+grain.rgb*.021)-.5;

  float heat=exertion.x;
  float wet=clamp(oily+.14*heat+.33*tissue.b+.49*tint.r+.23*grain.b,.04,1.);
  float pores=smoothstep(.079,.286,grain.g+.67*micro.b)*detail;
  float spots=smoothstep(.21,.375,tint.g+.44*grain.g);
  float follicle=smoothstep(.094,.29,micro.r+.69*grain.r);
  float bead=smoothstep(.285-.127*heat,.418-.096*heat,grain.a+.31*tint.a+.22*micro.b)*film;
  // Narrow rivulets form unevenly on warm areas. Anchor them to the
  // surface and fade them with distance instead of pulsing with the camera.
  vec4 run=texture(dermis,p*vec3(10.4,1.83,8.2)+tint.rgb*.031);
  float trail=smoothstep(.738,.894,run.a+.13*grain.b)*film*smoothstep(.09,.76,heat);
  float damp=clamp(wet+.43*bead+.53*trail,0.,1.);
  float roughnessFactor=clamp(.585-.198*damp-.079*heat+.092*grain.g+.103*micro.a+.050*pores-.147*bead-.109*trail,.262,.74);
  float height=relief+detail*(.00051*tint.b+.000304*grain.r+.000206*micro.g-.000076*pores)+.00052*bead+.00055*trail;

  // Preserve the opponent's individual complexion while removing the
  // second coat of orange from multiplying two tinted base colours.
  float dark=1.-smoothstep(.10,.78,diffuse.r);
  diffuseColor.rgb*=mix(vec3(.655,.703,.736),vec3(1.081,1.685,1.531),dark);
  float melanin=.14*tissue.g+.114*tint.r+.106*grain.b+.089*micro.r-.046*pores;
  float flush=.136*vascular+.083*tissue.r+.075*tint.g+.08*heat*(vascular+.35);
  diffuseColor.rgb*=vec3(1.+.32*melanin,1.+.82*melanin-.75*flush,1.+melanin-.58*flush);
  diffuseColor.rgb*=1.-spots*vec3(.076,.122,.134)-ridge*vec3(.12,.054,.038);
  diffuseColor.rgb*=occlusion*(1.-.087*wet-pigment*follicle);
  diffuseColor.rgb*=1.-beard*vec3(.157,.087,.077);
`

const finish=`
  // Broad forward scatter on the dry tissue and a much tighter reflection
  // on the raised drops. These terms follow the actual ring lights.
  vec3 toEye=normalize(vViewPosition);
  float edge=pow(1.-clamp(dot(toEye,nonPerturbedNormal),0.,1.),3.);
  vec3 glow=vec3(.0);
  #if NUM_DIR_LIGHTS > 0
    for(int k=0;k<NUM_DIR_LIGHTS;k++){
      vec3 L=directionalLights[k].direction;
      vec3 H=normalize(L+toEye);
      float nl=dot(nonPerturbedNormal,L);
      float wrap=max(0.,(nl+.3)/1.30)-max(nl,0.);
      float scatter=wrap+.17*edge*max(0.,-nl);
      float gloss=max(0.,dot(normal,H));
      float shine=pow(gloss,90.);
      float spread=pow(gloss,18.)*(.011+.022*wet);
      glow+=directionalLights[k].color*(
        diffuseColor.rgb*vec3(.194,.071,.041)*scatter+
        max(nl,0.)*(spread+shine*(.018*damp+.22*bead+.15*trail)));
    }
  #endif
  float fill=dark*(.33+.82*face);
  outgoingLight+=glow*skinAccess;
  outgoingLight+=vec3(.071,.066,.062)*sqrt(max(vec3(0.),diffuseColor.rgb))*fill*(.46+.54*skinAccess);
  outgoingLight+=diffuseColor.rgb*vec3(.12,.091,.075)*edge*skinAccess;
  vec3 peaks=max(outgoingLight-.50,vec3(0.));
  outgoingLight+=peaks/(1.+peaks*2.05)-peaks;
`

export function rivalSkin(body,legs,impact){
  const state=new T.Vector4()
  const volumeMap=grain()
  for(const mat of [body,legs]){
    const torso=mat===body
    mat.name=torso?'Piel del rival':'Piel del rival · piernas'
    mat.roughnessMap=mat.bumpMap=null
    mat.customProgramCacheKey=()=>torso?'pulso-rival-body':'pulso-rival-legs'
    const compile=mat.onBeforeCompile
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.dermis={value:volumeMap}
      shader.uniforms.exertion={value:state}
      if(torso){
        shader.uniforms.pressure={value:impact.pressure}
        shader.uniforms.shear={value:impact.shear}
        shader.fragmentShader='uniform vec4 pressure,shear;\n'+shader.fragmentShader
      }
      shader.fragmentShader=common+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',(torso?regions:legsRegion)+surface)
        .replace('#include <normal_fragment_maps>','normal=skinRelief(normal,-vViewPosition,height);')
        .replace('#include <opaque_fragment>',(torso?'float skinAccess=lightAccess;':'float skinAccess=1.;')+finish+'\n#include <opaque_fragment>')
    }
  }
  return (id,fatigue,damage,frame)=>{
    const heat=T.MathUtils.clamp(.39*fatigue+.28*damage+.47*(1.-Math.exp(-frame/3120)),0,1)
    state.set(heat,id*.2341,id*.564,1.-id*.756)
  }
}
