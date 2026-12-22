import * as T from 'three'
import {bridges,bridgeStart,bridgeHeight} from './quay.js'
import {bouncedLight} from './lighting.js'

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
// La película de agua es común a la iluminación y al neumático. Se evalúa
// en el mundo para que la estela coincida con los charcos al tomar curvas.
export const puddles=`
  float poolAt(vec4 rain,vec4 n,float detail){
    return smoothstep(.46,.656,.41*rain.r+.22*n.r+.2*rain.g+.17*detail);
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
    roughnessFactor=mix(.79-.15*seam,.19,wet)+.073*(n.b-.5);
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
    float stagger=mod(floor(deck.y+.0001),3.);
    float u=deck.x+.975*stagger;
    float board=fract(sin(floor(deck.y)*17.27+floor(u/2.925)*6.649)*313.71);
    float grain=texture2D(grit,cityPos.xz*vec2(.088,1.37)).g;
    float row=abs(fract(deck.y)-.5);
    float end=abs(mod(u+1.4625,2.925)-1.4625);
    float cut=1.-smoothstep(.0,.014+footprint.x,end);
    float wear=exp2(-1.03*deck.x*deck.x)*(.26+.74*n.r);
    float spike=length(vec2(abs(end-.067),.2*row));
    float resolve=1.-smoothstep(.012,.061,max(footprint.x,.2*footprint.y));
    float iron=1.-smoothstep(.009,.022,spike);
    float woodTone=(.36+.36*n.g+.24*grain+.59*board);
    woodTone=mix(woodTone,.99, smoothstep(.36,.82,footprint.y));
    diffuseColor.rgb*=vec3(.89,.84,.77)*woodTone*(1.-.38*wear);
    diffuseColor.rgb*=1.-.64*cut*(1.-smoothstep(.015,.055,footprint.x));
    diffuseColor.rgb*=1.-.45*smoothstep(.40,.5,row)*(1.-smoothstep(.05,.37,footprint.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.028,.021),iron*resolve);
    diffuseColor.rgb+=vec3(.074,.062,.058)*resolve*(1.-smoothstep(.004,.009,spike));
    roughnessFactor=.78+.13*n.r-.29*wear-.39*iron*resolve;
    float varnish=smoothstep(.22,.78,grain*.14+n.r*.54+n.g*.25+board*.07);
    float wet=(.106+.48*varnish+.072*wear)*(1.-.83*smoothstep(.4,.5,row));
    diffuseColor.rgb*=1.-.48*wet;
    roughnessFactor=clamp(roughnessFactor-.31*wet-.14*grain,.23,.92);
    diffuseColor.rgb*=1.+.43*(1.-smoothstep(5.,14.,-cityPos.z));
  `,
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
    float sheer=.5+.5*sin(77.*pane.x+11.*pane.y+2.*floor(vMapUv.x*2.));
    vec3 interior=mix(vec3(.009,.011,.018),vec3(.069,.045,.021),pow(sheer,5.));
    diffuseColor.rgb=mix(diffuseColor.rgb,interior+.26*diffuseColor.rgb,glass*.84);
    roughnessFactor=mix(.89,.17,glass);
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
    const old=mats[key],map=old.map
    if(map)map.anisotropy=8
    const m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,
      envMapIntensity:key==='road'?.44:key==='plain'?.48:.21})
    if(key!=='plain'&&key!=='wall'&&key!=='tiles'){
      m.bumpMap=map
      m.bumpScale={road:.025,wood:.009,stone:.032}[key]
    }
    m.customProgramCacheKey=()=>'praga-'+key
    m.onBeforeCompile=s=>{
      s.uniforms.grit={value:grit}
      if(key==='wall'){
        s.uniforms.valley={value:mats.sky.map}
        s.fragmentShader='uniform sampler2D valley;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight+=beyond*glass*(.22+.43*fresnel)*vec3(.68,.9,1.);\n#include <opaque_fragment>')
      }
      if(key==='road'||key==='wood'){
        Object.assign(s.uniforms,{axleA:footprint.back,axleB:footprint.front,tram:footprint.tram,grounding:footprint.strength,
          pelvis:footprint.pelvis,chest:footprint.chest,slideShade:footprint.slide})
        // El alfa del buffer HDR identifica el pavimento y la cantidad de agua.
        // Reservamos 0 para el corredor y 1 para la geometría seca.
        s.fragmentShader=shade+puddles+s.fragmentShader.replace('#include <opaque_fragment>',`
          float underBike=groundShade(cityPos);
          outgoingLight*=underBike;
          #include <opaque_fragment>
          gl_FragColor.a=1.+.54*wet*underBike;
        `)
      }
      if(['road','stone','wood','wall','plain'].includes(key)){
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
      `)
    }
    mats[key]=m
  }
  // Reflejos rotos de la orilla en el Moldava. La ondulación se desplaza
  // con el reloj de carrera, igual al reproducir y al pausar.
  const water=mats.water
  mats.water=new T.MeshStandardMaterial({map:water.map,color:0x5c8491,vertexColors:true,
    roughness:.205,metalness:.43,envMapIntensity:.76,bumpMap:water.map,bumpScale:.135,side:T.DoubleSide})
  // Intersect the perturbed reflection ray with each bridge plane. This
  // keeps the arches anchored without a second full city draw on mobile.
  mats.water.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 riverPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriverPos=position;')
    s.fragmentShader='varying vec3 riverPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=reflect(normalize(riverPos-cameraPosition),vec3(0.,1.,0.));
      float ripple=texture2D(map,vMapUv).r-.14;
      reflected.y+=ripple*.17;
      float shine=pow(max(0.,dot(normalize(reflected),normalize(vec3(.79,.24,-1.)))),90.);
      outgoingLight+=vec3(1.,.66,.35)*shine*(.19+2.7*max(0.,ripple));
      for(int i=0;i<3;i++){
        float d=(-vec3(${bridges.map(x=>x.toFixed(1)).join(',')})[i]-riverPos.z)/min(-.001,reflected.z);
        vec3 p=riverPos+reflected*d;
        float span=abs(mod(p.x-vec3(${bridges.map(s=>bridgeStart(s).toFixed(3)).join(',')})[i],13.)-6.5)/5.36;
        float ceiling=vec3(${bridges.map(s=>bridgeHeight(s).toFixed(2)).join(',')})[i];
        float top=1.37+(ceiling-1.37)*sqrt(max(.0,1.-span*span))-.54;
        if(d>0.&&d<94.&&p.y<ceiling+2.3&&(span>1.||p.y>top))outgoingLight*=.52;
      }
      #include <opaque_fragment>
    `)
  }
}
