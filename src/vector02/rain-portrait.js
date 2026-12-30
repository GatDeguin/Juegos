import * as T from 'three'
import {fabricMotion} from './vector-suit.js'

// Una pasada para gotas fuera de foco y rebotes. Los nacimientos siguen la
// frente y la hombrera al respirar. Sólo se dibuja en sectores con lluvia.
export function storm(camera,head,body,clock){
 const count=637
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
 geo.setIndex([0,1,2,2,1,3])
 const anchors=[],seeds=[]
 const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const bind=[head,body].map(obj=>new T.Matrix4().multiplyMatrices(vp,obj.matrixWorld).invert())
 let state=8417
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 for(let i=0;i<count;i++){
   const kind=i<470?0:i<557?1:2,u=random()
   if(!kind)anchors.push(0,0,0,0)
   else{
     const x=kind===1?960+182*u:920+171*u
     const y=kind===1?198-143*u-21*Math.sin(Math.PI*u):721-115*u-24*Math.sin(Math.PI*u)
     const v=new T.Vector3(x/800-1,1-y/450,kind===1?-.214:-.35).applyMatrix4(bind[kind-1])
     anchors.push(v.x,v.y,v.z,kind)
   }
   seeds.push(random(),random(),random(),random())
 }
 geo.instanceCount=count
 geo.setAttribute('birth',new T.InstancedBufferAttribute(new Float32Array(anchors),4))
 geo.setAttribute('rand',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
 const material=new T.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,
   uniforms:{clock,head:{value:head.matrixWorld},body:{value:body.matrixWorld}},
   vertexShader:`
     uniform float clock;uniform mat4 head,body;
     attribute vec4 birth,rand;
     varying vec2 coord;varying float gain;
     void main(){
       vec2 res=vec2(1600.,900.);
       vec2 p,trail;
       float w;
       coord=position.xy;
       if(birth.w<.5){
         float travel=fract(rand.x+clock*(.65+.68*rand.y));
         float slide=180.+rand.z*27.+sin(clock*1.57)*14.;
         p=vec2(rand.w*1240.+567.-travel*slide,990.-travel*1100.);
         trail=vec2(slide/1100.,1.)*(25.+rand.y*rand.y*74.);
         gain=.091+.41*pow(rand.x,1.8);
         w=.81+.95*pow(rand.y,5.);
       }else{
         vec4 clip=projectionMatrix*viewMatrix*(birth.w<1.5?head:body)*vec4(birth.xyz,1.);
         p=(clip.xy/clip.w+.998)*res*.5;
         float f=fract(rand.z+clock*(.74+rand.w*.86))*4.;
         float t=min(f,1.);
         vec2 v=vec2(43.*rand.x-27.,15.+rand.y*48.);
         p+=t*(v-vec2(0.,64.*t));
         trail=(v-vec2(0.,128.*t))*.042;
         gain=(1.-smoothstep(.09,.77,f))*.81;
         w=.65+.57*rand.x;
       }
       // Con la estela vertical el primer triángulo debe seguir siendo antihorario.
       vec2 side=normalize(vec2(trail.y,-trail.x)+vec2(.00001,0.));
       p+=trail*coord.y+side*coord.x*w;
       gl_Position=vec4(p/res*2.-1.,0.,1.);
     }`,
   fragmentShader:`varying vec2 coord;varying float gain;
     void main(){
       float a=gain*(1.-smoothstep(0.,1.,abs(coord.x)))*(1.-coord.y)*smoothstep(0.,.08,coord.y);
       gl_FragColor=vec4(.55,.81,1.,a);
       #include <colorspace_fragment>
     }`
 })
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=false;mesh.renderOrder=10
 return mesh
}

// Casquetes de agua con espesor y reflejo propio sobre la armadura.
// Las superficies se muestrean en la pose de taller. La matriz local
// acompaña el pivote mecánico, sin recalcular intersecciones en cada cuadro.
export function waterOn(mesh,camera,seed){
 const geo=new T.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI*.59)
 const mat=new T.MeshPhysicalMaterial({color:0x5e849c,roughness:.074,
   metalness:.12,transparent:true,opacity:.37,depthWrite:false,
   clearcoat:1,clearcoatRoughness:.026,specularIntensity:1,ior:1.333})
 const drops=new T.InstancedMesh(geo,mat,42)
 const probe=new T.Raycaster(),point=new T.Vector2(),node=new T.Object3D(),up=new T.Vector3(0,1,0)
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const helmet=mesh.name==='Vector/vhelm'
 let n=0
 for(let j=0;j<96&&n<42;j++){
   const x=helmet?993+463*random():925+554*random()
   const y=helmet?26+243*random():588+299*random()
   probe.setFromCamera(point.set(x/800-1,1-y/450),camera)
   const hit=probe.intersectObject(mesh,false)[0]
   if(!hit||hit.normal.y<.09)continue
   const r=.00033+.00091*random()**2
   node.position.copy(mesh.worldToLocal(hit.point)).addScaledVector(hit.normal,r*.03)
   node.quaternion.setFromUnitVectors(up,hit.normal)
   node.scale.set(r,r*.64,r*(1.04+random()*.46))
   node.updateMatrix()
   drops.setMatrixAt(n++,node.matrix)
 }
 drops.count=n
 drops.name=mesh.name+'/agua'
 mesh.add(drops)
 return drops
}

// Puntos de goteo sobre el borde inferior de la malla. Seguir el mismo
// desplazamiento que la tela hasta que cede la tensión superficial.
export function hemWater(scarf,camera,clock){
 const a=scarf.geometry.attributes.position
 const pt=new T.Vector3(),source=[]
 const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(scarf.matrixWorld)
 for(const x of [1248,1326,1419,1466,1501,1559,1571,1618]){
   let max=-Infinity,index=-1
   for(let j=0;j<a.count;j++){
     pt.fromBufferAttribute(a,j).applyMatrix4(view)
     const d=Math.abs(800*(1+pt.x)-x)
     if(d>27)continue
     const weight=450*(1-pt.y)-.81*d-38*pt.z
     if(weight>max){index=j;max=weight}
   }
   if(index<0)continue
   pt.fromBufferAttribute(a,index)
   if(source.some(p=>p.distanceToSquared(pt)<.000045))continue
   source.push(pt.clone())
 }
 const geometry=new T.InstancedBufferGeometry().copy(new T.SphereGeometry(1,10,12))
 geometry.instanceCount=source.length
 geometry.setAttribute('clothPoint',new T.InstancedBufferAttribute(new Float32Array(source.flatMap(v=>v.toArray())),3))
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,toneMapped:false,uniforms:{windClock:clock,flight:{value:scarf.material.userData.nodes}},
   defines:scarf.material.defines.VZ_COVER?{VZ_COVER:1}:{},
   vertexShader:`
     uniform float windClock;uniform vec3 flight[13];
     attribute vec3 clothPoint;
     varying vec3 v;varying float gain;
     void main(){
       vec3 transformed=clothPoint;
       ${fabricMotion}
       float id=float(gl_InstanceID);
       float f=fract(.64+id*.618+windClock*(.31+fract(id*.754)*.34));
       float h=position.y*.5+.5;
       float swell=.00141*smoothstep(.0,.4,f);
       float tip=1.-.78*smoothstep(.0,.67,h);
       float pull=smoothstep(.21,.84,f);
       float release=smoothstep(.84,1.,f);
       float lengthY=.0026+.011*pull*(.57+.43*fract(id*.614));
       vec3 offset=position;
       offset.xz*=swell*mix(tip,1.,release);
       offset.y=(h-1.)*mix(lengthY,.004,release)+.0007-.067*release*release;
       v=normalMatrix*position;
       gain=smoothstep(.01,.26,f)*(1.-release);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed+offset,1.);
     }`,
   fragmentShader:`
     varying vec3 v;varying float gain;
     void main(){
       vec3 n=normalize(v);
       float shine=pow(max(0.,dot(n,vec3(-.48,-.69,.54))),13.);
       float rim=pow(1.-abs(n.z),2.);
       gl_FragColor=vec4(vec3(.29,.047,.045)+vec3(.62,.88,1.)*(shine+rim),gain*(.44+shine+rim));
       #include <colorspace_fragment>
     }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Vector/agua del dobladillo';mesh.frustumCulled=false;scarf.add(mesh)
 return mesh
}
