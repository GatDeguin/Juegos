import * as T from 'three'

// Transferencia en el aire ANTES de la curva de exposición. A través
// de la profundidad lineal del pase principal, el vapor queda detrás
// del guante y de los cuerpos en vez de dibujarse sobre la interfaz.
export function installAir(lens){
 const pass=lens.scene.children[0].material
 const u=lens.u
 const eye=u.airEye={value:new T.Vector3()}
 const axes=u.airAxes={value:new T.Matrix3()}
 const air=u.airMix={value:new T.Vector4()}
 const light=u.airColor={value:new T.Color()}
 const field=u.condensation={value:null}
 const split='rgb+=bloom*.0083;'
 if(!pass.fragmentShader.includes(split))throw Error('Incompatible la curva de exposición de Línea 07')
 // En el pase HDR, un rótulo blanco no debe replicar los caracteres
 // en cada muestra del halo. Solo las fuentes intensas llegan al máximo.
 const optics=pass.fragmentShader.replace('smoothstep(.28,.82,intensity)','smoothstep(.73,1.27,intensity)')
 pass.fragmentShader=`uniform vec3 airEye,airColor;
 uniform mat3 airAxes;
 uniform vec4 airMix;
 uniform sampler2D condensation;
 `+optics.replace(split,`
    // Integral de una capa exponencial entre el ojo y el punto opaco.
    // El eje óptico está en metros. Acotar el tramo al interior del muelle.
    vec3 ray=airAxes*vec3((uv-.5)*vec2(1.97088,1.10862),-1.);
    float limit=min(z,29.);
    float dy=ray.y*limit;
    float dh=1.19*max(-airEye.y,dy);
    float layer=exp(-1.19*airEye.y)*(abs(dh)<.001?1.:(1.-exp(-dh))/dh);
    float mist=airMix.x*max(0.,limit-2.)*layer;
    vec3 inscatter=airColor*mist;
    // Volumen de condensación iluminado. Proyectar el punto de mínima
    // distancia sobre el tramo visible, con radio y turbulencia en metros.
    if(airMix.y>0.&&z>2.5){
      vec3 axis=vec3(.48,1.38,.245);
      vec3 d=ray*axis,r=(airEye-vec3(airMix.z,.19,airMix.w))*axis;
      float peak=clamp(-dot(r,d)/dot(d,d),0.,limit);
      vec3 section=r+peak*d;
      float density=exp(-1.68*dot(section,section))*smoothstep(0.,3.,limit);
      if(density>.006){
        vec3 world=airEye+peak*ray;
        vec2 flow=vec2(world.x+.39*world.z,world.y);
        float cloud=texture2D(condensation,flow*.168-vec2(.056,.028)*t).a;
        float curls=texture2D(condensation,flow*.49+vec2(.053,-.062)*t+cloud*.211).a;
        float gas=airMix.y*density*smoothstep(.23,.91,.73*cloud+.34*curls);
        mist+=gas;
        inscatter+=gas*vec3(.295,.419,.534);
      }
    }
    rgb=rgb*exp(-mist)+inscatter;
    rgb+=bloom*.0107;`)
 return (world,camera,m,route,q)=>{
   field.value=world.weather
   eye.value.copy(camera.position)
   axes.value.setFromMatrix4(camera.matrixWorld)
   const station=m===0,bay=m===6&&route!==2
   const haze=station?.022:bay?.028:m===4||m===1?.021:.009
   air.value.set(haze,q===2?(station?.425:bay?.39:m===3||m===8?.39:0):0,station?-4.26:bay?5.3:3.84,station?-8.12:bay?-10.91:-11.24)
   light.value.setHex(m===9?0xbc8ddc:m===3?0xe5b081:0x92b5ca)
 }
}
