import * as T from 'three'

// Jardineras detrás de la línea peatonal de la plaza. Se comparte una mata
// recortada por instancia. Sin sprites orientados a cámara ni orden de alfa.
export function boulevard({k,root,quality,sector,mission},clock,bake){
 const geo=new T.PlaneGeometry(1,1,1,5).translate(0,.5,0)
 const n=[34,67,104][quality],o=new T.Object3D()
 let seed=2681+sector
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const grass=new T.InstancedMesh(geo,new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{clock},
   vertexShader:`varying vec2 v;varying vec3 tint;uniform float clock;
     void main(){
       vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
       float f=sin(p.z*3.62+clock*2.41)+.45*sin(9.72*p.z+clock*4.57);
       p.x+=uv.y*uv.y*(f*.046-.104);
       v=uv;tint=instanceColor*(.18+uv.y*.98);
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`varying vec2 v;varying vec3 tint;
     void main(){
       float id=floor(v.x*5.);
       float y=v.y*(1.+.39*fract(.376*id));
       float blade=abs(fract(v.x*5.)-.5);
       float width=.43*(1.-y*y);
       if(blade>width)discard;
       vec3 light=tint*(1.+.21*smoothstep(.22,.03+.25,width-blade));
       gl_FragColor=vec4(light*(gl_FrontFacing?1.:1.25),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }),4*n)
 for(let j=0;j<4;j++){
    // El acceso lateral de Coordinación reemplaza la tercera jardinera.
    const z=mission===5&&j===2?.12:-3.08-3.32*j
    k.box(5.38,.348,z,.765,.46,2.312,0x665955)
    k.box(5.38,.58,z,.821,.073,2.344,0xadb6a5)
    k.box(5.38,.623,z,.681,.032,2.189,0x2a2421)
    k.lamp(4.982,.497,z,.024,.027,1.71,0xffab58,2.36)
    if(bake)continue
    for(let i=0;i<n;i++){
      o.position.set(5.147+rnd()*.473,.631,z+(rnd()-.5)*2.11)
      o.rotation.set((rnd()-.5)*.72,6.28*rnd(),(rnd()-.5)*.92)
      o.scale.set(.118+.216*rnd(),.263+.471*rnd(),1);o.updateMatrix()
      grass.setMatrixAt(j*n+i,o.matrix)
      grass.setColorAt(j*n+i,new T.Color().setHSL(.189+.12*rnd(),.282+rnd()*.311,.083+.215*rnd()))
    }
 }
 if(!bake)root.add(grass)
}
