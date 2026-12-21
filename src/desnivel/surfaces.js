import * as T from 'three'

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
  `,
  stone:`
    diffuseColor.rgb*=mix(vec3(.48,.49,.48),vec3(1.),smoothstep(.018,.18,grey))*(.71+.39*n.r+.13*n.g);
    roughnessFactor=.89-.19*n.g;
  `,
  wood:`
    float groove=abs(fract(vMapUv.y*16.)-.5);
    diffuseColor.rgb*=vec3(.93,.88,.81)*(.69+.52*n.g+.17*n.b)*(1.-.31*smoothstep(.38,.5,groove));
    roughnessFactor=.53+.24*n.r+.07*n.a;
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
}
