import * as T from 'three'
import {bridges,bridgeStart,bridgeHeight} from './quay.js'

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

const variants={
  road:`
    float seam=smoothstep(.025,.192,grey);
    float burnish=smoothstep(.32,.73,n.r*.52+n.g*.29+detail*.19);
    diffuseColor.rgb*=mix(vec3(.48,.50,.50),vec3(.99,.945,.89),seam)*(.84+.26*n.g);
    diffuseColor.rgb*=mix(1.,.76,burnish);
    roughnessFactor=mix(.85,.33,seam*burnish)+.085*(n.b-.5);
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
    }
  `,
  stone:`
    diffuseColor.rgb*=mix(vec3(.48,.49,.48),vec3(1.),smoothstep(.018,.18,grey))*(.71+.39*n.r+.13*n.g);
    roughnessFactor=.89-.19*n.g;
  `,
  wood:`
    float groove=abs(fract(vMapUv.y*16.)-.5);
    float board=fract(sin(floor(cityPos.z*5.)*17.27)*313.71);
    float grain=texture2D(grit,cityPos.xz*vec2(.18,2.71)).b;
    diffuseColor.rgb*=vec3(.83,.78,.73)*(.47+.46*n.g+.24*grain+.27*board)*(1.-.52*smoothstep(.36,.50,groove));
    roughnessFactor=.69+.16*n.r+.12*grain;
    diffuseColor.rgb*=1.+.43*(1.-smoothstep(5.,14.,-cityPos.z));
  `,
  tiles:`
    diffuseColor.rgb*=mix(vec3(.43,.45,.46),vec3(1.15,.95,.89),n.r*.7+n.g*.3);
    roughnessFactor=.62+.25*n.b;
  `,
  plain:`
    float metal=1.-smoothstep(.04,.18,grey);
    diffuseColor.rgb*=.70+.37*n.r+.24*n.b;
    diffuseColor.rgb+=metal*vec3(.018,.011,.006)*smoothstep(.68,.94,n.b*.63+n.a*.37);
    metalnessFactor=metal*.42;
    roughnessFactor=mix(.84,.39,metal)+.17*(n.g-.5);
  `,
  wall:`
    diffuseColor.rgb*=.82+.26*n.r+.09*n.g;
    float glass=(1.-smoothstep(.04,.105,grey))*smoothstep(-.012,.038,diffuseColor.b-diffuseColor.r);
    roughnessFactor=mix(.89,.25,glass);
    metalnessFactor=glass*.43;
  `
}

export function surfaces(mats){
  const dirt=weathering()
  for(const [key,shader] of Object.entries(variants)){
    const old=mats[key],map=old.map
    if(map)map.anisotropy=8
    const m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,
      envMapIntensity:key==='road'?.44:key==='plain'?.48:.21})
    if(key!=='plain'&&key!=='wall'){
      m.bumpMap=map
      m.bumpScale={road:.025,wood:.009,tiles:.026,stone:.032}[key]
    }
    m.customProgramCacheKey=()=>'praga-'+key
    m.onBeforeCompile=s=>{
      s.uniforms.grit={value:dirt}
      s.vertexShader='varying vec3 cityPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncityPos=position;')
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
