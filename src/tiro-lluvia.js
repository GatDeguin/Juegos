import * as T from 'three'

// Las gotas pertenecen al campo. La misma semilla, hora y ráfaga dan la misma
// trayectoria desde cualquier cámara, también al retroceder en la repetición.
export function stadiumRain(surface){
 const count=104000,field=new T.InstancedBufferGeometry()
 const seed=new Float32Array(4*count)
 let n=492751
 for(let i=0;i<seed.length;i++)seed[i]=(n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296
 field.setAttribute('seed',new T.InstancedBufferAttribute(seed,4))
 field.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
 field.setIndex([0,1,2,2,1,3])
 const uniforms={tick:{value:0},air:{value:new T.Vector2()},light:{value:new T.Color()},shutter:{value:1/150},
  rain:surface.rain,sunShare:surface.sun,west:surface.ad,east:surface.adRight}
 const mat=new T.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,uniforms,
  vertexShader:`
   uniform float tick,rain,shutter,sunShare;
   uniform vec2 air;
   uniform vec3 light,west,east;
   attribute vec4 seed;
   varying vec2 shape;
   varying vec4 ink;
   void main(){
    // La anchura física se conserva cerca. Los hilos subpíxel pierden
    // opacidad en proporción al ensanchamiento de reconstrucción.
    float size=.16+.84*seed.w*seed.w;
    float speed=4.1+4.6*size;
    float travel=18.8/speed,period=travel+.118;
    float lap=(tick+seed.z*period)/period;
    float t=fract(lap)*period;
    vec2 loc=fract(seed.xy+floor(lap)*vec2(.618034,.3867))*vec2(68.,56.)-vec2(34.,3.);
    vec2 drift=air*(.54+.25*seed.w)+.14*vec2(cos(8.*loc.y),sin(13.*loc.x));
    vec3 vel=vec3(drift.x,-speed,drift.y);
    float age=t-travel;
    vec3 anchor=vec3(loc.x,.012,loc.y);
    float width=.00068+.00146*size;
    float exposure=min(shutter,mix(.0028,.007,smoothstep(.46,2.4,distance(cameraPosition,anchor))));
    // Intersección de la línea de caída con el alero de la cubierta.
    vec2 atRoof=loc-drift*(19.15/speed);
    float openSky=smoothstep(-1.81,-1.47,atRoof.y)*(1.-smoothstep(34.47,34.82,abs(atRoof.x)));
    float wet=1.;
    if(age>=0.){
     // Después de tocar el pasto queda un destello balístico, en el
     // punto exacto del impacto. Los más chicos quedan entre las hojas.
     vel=vec3(drift.x*.23+.62*sin(seed.z*98.),.51+.54*size,drift.y*.22+.39*cos(seed.x*65.));
     anchor.y-=4.905*age*age;
     wet=(.37+.63*size)*(1.-smoothstep(.046,.118,age));
     width*=1.58;
     exposure*=.66;
    }
    vec3 pos=anchor+vel*age;
    float breeze=sin(.19*loc.y+.092*loc.x-2.57*tick);
    pos.xz+=drift*min(1.,abs(age))*.061*breeze;
    if(age>=0.)vel.y-=9.81*age;
    vec4 view=viewMatrix*vec4(pos,1.);
    vec3 dv=mat3(viewMatrix)*vel;
    vec2 lateral=vec2(-dv.y,dv.x);
    lateral*=inversesqrt(max(.0001,dot(lateral,lateral)));
    float dist=length(view.xyz);
    // El obturador integra una traza y no un punto, también en los
    // rebotes. Reducir su energía al abrir el trazo en primer plano.
    float nearBlur=(1.-smoothstep(.48,2.1,dist))*.0021;
    float w=max(width+nearBlur,.00132*dist/projectionMatrix[1][1]);
    view.xy+=lateral*position.x*w;
    view.xyz+=dv*((position.y-.5)*exposure);
    gl_Position=projectionMatrix*view;
    shape=vec2(position.x,position.y*2.-1.);
    float fade=smoothstep(.36,1.15,dist)*(1.-smoothstep(21.,48.,dist));
    float alpha=openSky*wet*fade*min(1.,width/w)*(.36+.64*size);
    alpha*=1.+.42*(1.-smoothstep(.0007,.004,shutter));
    // El destello depende de la alineación con el alero y se desplaza
    // en el mundo al cambiar de cámara. Distribución irregular por ráfaga.
    vec3 beam=normalize(vec3(pos.x>0.?12.4:-12.4,18.56,-1.56)-pos);
    float back=pow(max(0.,dot(beam,normalize(pos-cameraPosition))),4.);
    float glint=.76+.55*pow(abs(dot(normalize(dv),normalize(view.xyz))),2.);
    glint+=back*(1.-sunShare)*1.76;
    alpha*=.94+.28*breeze+.28*seed.z;
    vec3 led=mix(west,east,smoothstep(-4.,4.,pos.x))*exp(-.3*max(0.,pos.z+4.));
    ink=vec4(glint*light+led*(1.-sunShare),min(.86,alpha*(.53+.43*rain)));
   }`,
  fragmentShader:`
   varying vec2 shape;
   varying vec4 ink;
   void main(){
    float opacity=(1.-smoothstep(.05,1.,abs(shape.x)))*(1.-smoothstep(.43,1.,abs(shape.y)));
    gl_FragColor=vec4(ink.rgb,opacity*ink.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 mat.forceSinglePass=true
 const mesh=new T.Mesh(field,mat)
 // El shader posiciona las gotas en espacio de mundo. Si se sustituye el
 // material para un pase de profundidad, el cuadrilátero base no debe tapar el arco.
 mesh.userData.noAO=true
 mesh.scale.setScalar(.000001)
 mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=6
 return {mesh,shutter:uniforms.shutter,update(time,wind,quality,flash){
  const strength=surface.rain.value
  mesh.visible=strength>0
  if(!mesh.visible)return
  field.instanceCount=Math.round(count*strength*(quality==='alta'?1:quality==='media'?.65:.33))
  uniforms.tick.value=time
  uniforms.air.value.set(wind.x,wind.z)
  const sun=surface.sun.value
  uniforms.light.value.setRGB(1.09+.49*sun,1.29+.36*sun,1.55+.08*sun).multiplyScalar(1+.42*flash)
 }}
}
