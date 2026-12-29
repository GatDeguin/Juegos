import * as T from 'three'
import {relief} from './relief.js'
import {plankFinish} from './berm.js'
import {bouncedLight} from './lighting.js'
import {ramps,lip} from './race.mjs'

// Ruido periódico con octavas separadas para óxido, suciedad y poros.
// Una sola textura, común a las cuatro superficies. Sin ruido de pantalla.
function weathering(){
  const w=256,data=new Uint8Array(w*w*4)
  let state=451
  const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const seeds=Float32Array.from({length:w*w},random)
  const smooth=t=>t*t*(3-2*t)
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const index=(y*w+x)*4
    for(let j=0;j<4;j++){
      const k=[32,9,3,1][j],n=Math.round(w/k)
      const i=x*n/w,b=y*n/w,p=Math.floor(i),q=Math.floor(b)
      const f=smooth(i-p),s=smooth(b-q)
      const offset=j*977
      const sample=(a,c)=>seeds[(offset+(a%n)+n*(c%n))%seeds.length]
      data[index+j]=255*((1-s)*(sample(p,q)*(1-f)+sample(p+1,q)*f)+
        s*(sample(p,q+1)*(1-f)+sample(p+1,q+1)*f))
    }
  }
  const tex=new T.DataTexture(data,w,w)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

export const grit=weathering()
// Paint in the coordinates of the actual deck. Separate triangles would
// hover above shallow ramps and intersect steeper ones, especially in POV.
const nearestLip=[...ramps,lip].map(d=>'abs(ahead-'+d+'.)').reduce((a,b)=>'min('+a+','+b+')')
// La película de agua es común a la iluminación y al neumático. Se evalúa
// en el mundo para que la estela coincida con los charcos al tomar curvas.
export const puddles=`
  float poolAt(vec4 rain,vec4 n,float detail){
    return smoothstep(.50,.715,.41*rain.r+.22*n.r+.2*rain.g+.17*detail);
  }
`
const variants={
  road:`
    float seam=smoothstep(.025,.192,grey);
    vec4 rain=texture2D(grit,cityPos.xz*vec2(.144,.104));
    float pool=poolAt(rain,n,detail);
    float burnish=smoothstep(.32,.73,n.r*.52+n.g*.29+detail*.19);
    float wet=clamp(.046+.132*burnish+pool*(.935-.29*seam)+.092*(rain.b-.5),.015,1.);
    diffuseColor.rgb*=mix(vec3(.48,.50,.50),vec3(.99,.945,.89),seam)*(.84+.26*n.g);
    diffuseColor.rgb*=mix(1.,.69,wet)*mix(1.,.85,burnish);
    // Depósitos en el borde de la junta y líquenes al abrigo de la piedra.
    float pore=texture2D(grit,cityPos.xz*vec2(2.07,2.82)).g;
    float crevice=(1.-seam)*smoothstep(.46,.81,.48*pore+.34*n.b+.18*rain.g);
    float residue=smoothstep(.13,.22,pool)*(1.-smoothstep(.28,.52,pool));
    float crown=smoothstep(.25,.81,detail)*burnish*seam;
    float closeStone=1.-smoothstep(.032,.12,length(fwidth(cityPos.xz)));
    diffuseColor.rgb*=1.+closeStone*(.14*(pore-.5)+.14*crown+.12*residue);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.069,.027),crevice*.54*closeStone);
    // En los bajos se acumulan sedimento y agua. La huella se calcula
    // sobre la misma textura de adoquines que las normales y el neumático.
    float joint=(1.-seam)*closeStone;
    float silt=joint*smoothstep(.30,.71,.51*rain.r+.27*pore+.22*n.b);
    float mineral=smoothstep(.32,.72,.72*rain.g+.28*n.r);
    diffuseColor.rgb*=mix(vec3(.89,.94,1.01),vec3(1.07,1.01,.94),mineral);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.081,.051),.36*silt);
    wet=clamp(wet+.08*crown-.18*crevice-.13*silt,0.,1.);
    roughnessFactor=clamp(mix(.80-.15*seam,.30,wet)+.14*(n.b-.5)+.085*(pore-.5)
        +closeStone*(.19*crevice-.066*crown)+.12*joint,.225,.96);
    // The receiving deck is paved in lighter limestone.
    diffuseColor.rgb*=1.+.33*smoothstep(758.,773.,-cityPos.z)*(1.-smoothstep(786.,796.,-cityPos.z));
    // Huellas de caliza de medio metro. Atenuar la junta al alejar la cámara.
    float metres=-cityPos.z;
    float footprint=fwidth(metres);
    if((metres>=135.&&metres<222.)||(metres>=415.&&metres<469.)){
      float joint=smoothstep(.39,.5,abs(fract(2.*metres)-.5));
      float slab=.61+.57*n.g+.16*(detail-.5);
      float join=abs(fract(cityPos.x*.78+.32*floor(2.*metres))-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.30,.225)*slab,.42);
      diffuseColor.rgb*=1.-.29*smoothstep(.482,.5,join)*(1.-smoothstep(.02,.125,footprint));
      diffuseColor.rgb*=1.-.40*joint*(1.-smoothstep(.02,.21,footprint));
      wet*=.8-.4*joint;
    }
  `,
  stone:`
    vec2 plane=vec2(cityPos.x+cityPos.z,cityPos.y);
    float stain=texture2D(grit,plane*vec2(.187,.032)).g;
    float moss=smoothstep(.58,.83,stain*.46+n.r*.31+n.b*.23);
    diffuseColor.rgb*=mix(vec3(.39,.44,.50),vec3(1.),smoothstep(.018,.18,grey))*(.65+.42*n.r+.16*n.g);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.43,.27),moss*.88);
    roughnessFactor=.90-.24*n.g-.15*moss;
  `,
  wood:`
    vec2 deck=vMapUv*vec2(4.7,16.);
    vec2 footprint=max(fwidth(deck),vec2(.0001));
    // Mantener las juntas transversales a 20 cm. Los empalmes
    // longitudinales varían según la partida de madera y su hilera.
    float strip=floor(deck.y);
    float span=2.925+.32*sin(floor(strip/11.)*1.87);
    float u=deck.x+.975*mod(strip,3.)+.28*sin(strip*1.19);
    float board=fract(sin(strip*17.27+floor(u/span)*6.649)*313.71);
    float grain=texture2D(grit,cityPos.xz*vec2(.088,1.37)).g;
    float row=abs(fract(deck.y)-.5);
    float end=abs(mod(u+.5*span,span)-.5*span);
    float cut=1.-smoothstep(.0,.014+footprint.x,end);
    float wear=exp2(-1.03*deck.x*deck.x)*(.26+.74*n.r);
    float spike=length(vec2(abs(end-.067),.2*row));
    float resolve=1.-smoothstep(.012,.061,max(footprint.x,.2*footprint.y));
    float iron=1.-smoothstep(.009,.022,spike);
    float woodTone=.49+.36*n.g+.24*grain+.33*board;
    woodTone=mix(woodTone,.99, smoothstep(.36,.82,footprint.y));
    diffuseColor.rgb*=vec3(.89,.84,.77)*woodTone*(1.-.38*wear);
    diffuseColor.rgb*=1.-.64*cut*(1.-smoothstep(.015,.055,footprint.x));
    diffuseColor.rgb*=1.-.45*smoothstep(.40,.5,row)*(1.-smoothstep(.05,.37,footprint.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.028,.021),iron*resolve);
    diffuseColor.rgb+=vec3(.074,.062,.058)*resolve*(1.-smoothstep(.004,.009,spike));
    // La testa bebe humedad y las fibras pulidas conservan reflejos
    // cortos. El agua retenida no forma una banda uniforme en toda la rampa.
    vec2 pores=texture2D(grit,cityPos.xz*vec2(.31,.89)).rg;
    float frayed=resolve*(1.-smoothstep(.0,.105,end))*(.27+.68*pores.y);
    float damp=smoothstep(.34,.71,.32*pores.x+.23*grain+.27*n.r+.18*board);
    float joint=smoothstep(.38,.5,row)*(1.-smoothstep(.18,.66,footprint.y));
    // Rajaduras desde las testas y óxido arrastrado por el agua del clavo.
    float grainLine=abs(fract(deck.y)-.5+.27*(board-.5)+.14*(pores.r-.5)+.044*(grain-.5));
    float split=resolve*(1.-smoothstep(.003,.018+footprint.y,grainLine))
      *(1.-smoothstep(.023,.32*board+.07,end));
    float rust=(1.-smoothstep(.012,.08+.038*pores.y,spike))*resolve*(1.-iron)*damp;
    diffuseColor.rgb*=1.-.63*split-rust*vec3(.22,.51,.69);
    float wet=(.046+.38*damp+.05*wear)*(1.-.81*joint)*(1.-.67*frayed);
    diffuseColor.rgb*=1.-.42*wet-.2*frayed-.11*joint*pores.y;
    roughnessFactor=clamp(.78+.11*n.r-.17*wear-.37*iron*resolve
      -.27*wet-.096*grain+.11*frayed+.075*joint+.23*split+.08*rust,.33,.95);
    float alongDeck=-cityPos.z;
    float acrossDeck=abs(deck.x-(abs(alongDeck-${lip}.)<7.?1.5:0.));
    float ahead=alongDeck+2.84+.635*acrossDeck;
    float chevron=max(abs(${nearestLip}-1.)-.186,acrossDeck-1.23);
    float aaDeck=clamp(fwidth(ahead)*.56,.003,.14);
    float maskDeck=1.-smoothstep(-aaDeck,aaDeck,chevron+.013*(pores.r-.5));
    // The paint stays out of plank gaps and bolt heads. Weathered wood,
    // tire wear and the underlying tangent-space normal still read through.
    float chipped=resolve*smoothstep(.57,.84,.56*pores.g+.44*n.b)*(.39+.59*wear);
    float paintDeck=maskDeck*(1.-.74*joint)*(1.-.72*split)*(1.-iron*resolve)*(1.-chipped);
    vec3 signal=vec3(.864,.728,.079)*(.71+.25*grain+.13*pores.y-.2*wet-.11*wear);
    diffuseColor.rgb=mix(diffuseColor.rgb,signal,.95*paintDeck);
    roughnessFactor=mix(roughnessFactor,.59+.15*pores.x-.26*wet,paintDeck);
    metalnessFactor=.61*iron*resolve;
    diffuseColor.rgb*=1.+.43*(1.-smoothstep(5.,14.,-cityPos.z));
  `,
  berm:plankFinish,
  tiles:`
    float oxide=.56*n.r+.26*n.g+.18*detail;
    float runoff=texture2D(grit,vMapUv*vec2(1.7,.12)).g;
    float patina=smoothstep(.56,.94,oxide*.7+runoff*.3);
    diffuseColor.rgb*=mix(vec3(.84,.79,.76),vec3(1.33,1.17,1.06),oxide);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(grey),.093);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.114,.078,.038),patina*.51);
    diffuseColor.rgb*=.78+.22*smoothstep(.0,.072,vMapUv.y);
    roughnessFactor=.64+.21*n.b+.1*patina;
  `,
  plain:`
    float paintLine=step(.45,diffuseColor.g)*step(.51,diffuseColor.r)*(1.-step(.145,diffuseColor.b));
    float scrape=texture2D(grit,cityPos.xz*vec2(1.74,.29)).b;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.076,.054),paintLine*(.07+.62*smoothstep(.59,.78,n.g*.54+scrape*.46)));
    float metal=1.-smoothstep(.04,.18,grey);
    diffuseColor.rgb*=.70+.37*n.r+.24*n.b;
    diffuseColor.rgb+=metal*vec3(.018,.011,.006)*smoothstep(.68,.94,n.b*.63+n.a*.37);
    metalnessFactor=metal*.42;
    roughnessFactor=mix(.84,.39,metal)+.17*(n.g-.5);
  `,
  wall:`
    vec2 zone=fract(vMapUv*2.);
    float grime=texture2D(grit,vec2(cityPos.x+cityPos.z,cityPos.y*.16)*.41).g;
    float coving=smoothstep(.67,.985,zone.y);
    diffuseColor.rgb*=(.74+.32*n.r+.13*n.g+.10*grime)*(1.-.29*coving*grime);
    float glass=(1.-smoothstep(.057,.177,grey))*smoothstep(-.016,.027,diffuseColor.b-diffuseColor.r);
    vec3 reflected=reflect(normalize(cityPos-cameraPosition),inverseTransformDirection(normal,viewMatrix));
    vec2 pane=floor(zone*vec2(3.,3.));
    float angle=.5+.15*reflected.x+.04*reflected.z;
    vec2 at=vec2(angle+.003*pane.x,.44+.41*reflected.y+.004*pane.y);
    vec3 beyond=texture2D(valley,at).rgb;
    float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    // La profundidad de cada hueco se modela en fachada. El tono
    // interior y la altura de la cortina corresponden a cada planta.
    float lot=dot(cityPos,abs(inverseTransformDirection(normal,viewMatrix)));
    float sheer=.5+.5*sin(77.*pane.x+11.*pane.y+lot*3.27+2.*floor(vMapUv.x*2.));
    float blind=smoothstep(.74,.79,sheer)*smoothstep(.26,.35,fract(zone.y*3.)-.32*sheer);
    vec3 interior=mix(vec3(.009,.011,.018),vec3(.069,.045,.021),pow(sheer,5.));
    interior=mix(interior,vec3(.17,.124,.079),.64*blind);
    diffuseColor.rgb=mix(diffuseColor.rgb,interior+.26*diffuseColor.rgb,glass*.84);
    roughnessFactor=mix(.89,.15+.12*sheer,glass);
    metalnessFactor=glass*.2;
  `
}

// Oclusión de la rueda sobre la geometría que recibe el contacto. Se aplica
// a cada huella real, sin un cuadrilátero que pueda cortar las escaleras.
const shade=`
  uniform vec3 axleA,axleB;
  uniform vec3 pelvis,chest;
  uniform vec3 tram;
  uniform float grounding,slideShade;
  float groundShade(vec3 pos){
    vec3 axis=axleB-axleA;
    vec3 p=pos-axleA;
    float t=dot(axis,p)/max(.001,dot(axis,axis));
    vec3 lane=p-axis*clamp(t,0.,1.);
    float d=dot(lane,lane);
    float patchD=min(dot(p,p),dot(p-axis,p-axis));
    float rubber=exp2(-96.*d-27.*patchD);
    float frame=exp2(-10.*d-2.3*(t-.5)*(t-.5));
    float rider=exp2(-3.95*d-1.82*(t-.5)*(t-.5));
    float light=1.-grounding*(.53*rubber+.26*frame+.21*rider);
    if(abs(pos.y-tram.y)<.3){
      vec2 d=max(abs(pos.xz-tram.xz)-vec2(3.56,.74),vec2(0.));
      light*=1.-.81*exp2(-4.8*dot(d,d));
    }
    if(slideShade>0.){
      vec3 body=chest-pelvis;
      vec3 v=pos-pelvis;
      v-=body*clamp(dot(body,v)/max(.001,dot(body,body)),-.81,1.);
      light*=1.-.68*slideShade*exp2(-14.*dot(v,v));
    }
    return light;
  }
`
export function surfaces(mats,footprint,lamps){
  for(const [key,shader] of Object.entries(variants)){
    const map=key==='berm'?mats.wood.map:mats[key].map
    if(map)map.anisotropy=8
    const m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,
      envMapIntensity:key==='road'?.44:key==='plain'?.48:.21})
    if(['road','wood','stone'].includes(key))relief(m,map,key)
    if(key==='berm'){
      m.normalMap=mats.wood.normalMap
      m.roughnessMap=mats.wood.roughnessMap
      m.normalScale.set(.68,.68)
    }
    m.customProgramCacheKey=()=>'praga-'+key
    m.onBeforeCompile=s=>{
      s.uniforms.grit={value:grit}
      if(key==='wall'){
        s.uniforms.valley={value:mats.sky.map}
        s.uniforms.traceEnabled=footprint.trace
        s.fragmentShader='uniform sampler2D valley;uniform bool traceEnabled;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=beyond*glass*(.22+.43*fresnel)*vec3(.68,.9,1.);
          #include <opaque_fragment>
          if(traceEnabled&&glass>.36)gl_FragColor.a=2.+glass;
        `)
      }
      if(key==='road'||key==='wood'||key==='berm'){
        Object.assign(s.uniforms,{axleA:footprint.back,axleB:footprint.front,tram:footprint.tram,grounding:footprint.strength,
          pelvis:footprint.pelvis,chest:footprint.chest,slideShade:footprint.slide})
        // El alfa del buffer HDR identifica el pavimento y la cantidad de agua.
        // Reservamos 0 para el corredor y 1 para la geometría seca.
        s.fragmentShader=shade+puddles+s.fragmentShader.replace('#include <opaque_fragment>',`
          float underBike=groundShade(cityPos);
          outgoingLight*=underBike;
          #include <opaque_fragment>
          gl_FragColor.a=1.+.54*wet*${key==='road'?'(.68+.32*pool)':'1.'}*underBike;
        `)
      }
      if(['road','stone','wood','berm','wall','plain'].includes(key)){
        s.uniforms.lamps={value:lamps}
        s.fragmentShader=bouncedLight+s.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          totalEmissiveRadiance+=lampLight(cityPos,inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb,roughnessFactor);
        `)
      }
      s.vertexShader='varying vec3 cityPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncityPos=(modelMatrix*vec4(position,1.)).xyz;')
      s.fragmentShader='varying vec3 cityPos;uniform sampler2D grit;\n'+s.fragmentShader.replace(
        '#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 projection=cityPos.xz+cityPos.y*vec2(.72,.49);
        vec4 n=texture2D(grit,projection*.081);
        float detail=texture2D(grit,projection*.245).g;
        float grey=dot(diffuseColor.rgb,vec3(.23,.65,.12));
        ${shader}
        #ifdef USE_ROUGHNESSMAP
          roughnessFactor=clamp(roughnessFactor*(.59+.53*texelRoughness.g),.085,.985);
        #endif
      `)
    }
    mats[key]=m
  }
}
