import * as T from 'three'

// Una única dirección para la sombra del valle, los destellos y la bruma.
export const sunDirection=new T.Vector3(29,17,-36)

// El eje Z de la carrera está en metros. Ordenar una vez los faroles de
// cada franja evita agregar luces a cada material por cada nueva calle.
export function streetLights(){
  const width=1536,origin=64,rows=4
  const data=new Float32Array(width*rows*4)
  const lamps=new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType)
  const list=[]
  return {
    lamps,
    add(x,y,z,h){
      // Los indicadores del pórtico no arrojan luz sobre la calle.
      if(h>.29)list.push({x,y,z,power:Math.min(1.35,h*2.1)})
    },
    bake(){
      for(let i=0;i<width;i++){
        const distance=l=>Math.abs(i+.5-origin+l.z)
        const near=list.filter(l=>distance(l)<6.6).sort((a,b)=>distance(a)-distance(b))
        for(let j=0;j<Math.min(near.length,rows);j++){
          const {x,y,z,power}=near[j]
          data.set([x,y,z,power],4*(width*j+i))
        }
      }
      lamps.needsUpdate=true
    }
  }
}

export const bouncedLight=`
  uniform highp sampler2D lamps;
  vec3 lampLight(vec3 p,vec3 normalWS,vec3 albedo,float rough){
    vec3 view=normalize(cameraPosition-p);
    int strip=clamp(int(64.-p.z),0,textureSize(lamps,0).x-1);
    vec3 flux=vec3(0.);
    for(int i=0;i<4;i++){
      vec4 lamp=texelFetch(lamps,ivec2(strip,i),0);
      if(lamp.a==0.)break;
      vec3 delta=lamp.xyz-p;
      float d2=dot(delta,delta);
      if(d2>36.)continue;
      vec3 L=delta*inversesqrt(max(d2,.001));
      float facing=max(dot(normalWS,L),0.);
      float falloff=lamp.a*(1.-smoothstep(7.,36.,d2))/(.34+d2);
      float spec=pow(max(dot(reflect(-L,normalWS),view),0.),mix(107.,6.,rough));
      flux+=falloff*(albedo*(.46+2.35*facing)+(.08+1.45*(1.-rough))*spec*facing);
    }
    return flux*vec3(1.,.45,.137);
  }
`

export function amberGlass(){
  const material=new T.MeshBasicMaterial({vertexColors:true})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 glassUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nglassUV=uv;')
    s.fragmentShader='varying vec2 glassUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 q=abs(glassUV*2.-1.);
      float frame=smoothstep(.83,1.,max(q.x,q.y));
      float core=exp2(-3.3*dot(q,q));
      outgoingLight=outgoingLight*(1.42+3.8*core)*(1.-.79*frame)+vec3(3.,2.51,1.65)*core*core;
      #include <opaque_fragment>
    `)
  }
  return material
}
