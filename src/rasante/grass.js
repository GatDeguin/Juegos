import * as T from 'three'
import {valley,rng,blend} from './flight.mjs'
import {noise} from './range.js'
import {lightField} from './sunlight.js'

// Coirón tussocks: scatter directly on the indexed triangles, including their
// lateral drift and the true diagonal rather than sampling the collision bed.
export function grass(scene,pieces,flow){
 const rand=rng(71013),clumps=[]
 const geo=new T.BufferGeometry(),pos=[],idx=[],shade=[]
 for(let i=0;i<12;i++){
  const angle=i*2.4,u=Math.cos(angle),v=Math.sin(angle)
  const h=.36+.61*rand(),r=.52*(1.12-h)+.07
  const k=pos.length/3
  for(const sign of [-1,1])pos.push(.14*u-.054*v*sign,0,.14*v+.054*u*sign)
  for(const sign of [-1,1])pos.push(r*u-.033*v*sign,h*.64,r*v+.033*u*sign)
  pos.push(r*1.83*u,h,r*1.83*v)
  shade.push(.18,.18,.58,.69,1)
  idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('blade',new T.Float32BufferAttribute(shade,1));geo.setIndex(idx)
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{sunField:flow.sun,clock:flow.clock},
  vertexShader:lightField+`
   attribute float blade;
   varying vec3 tint;
   uniform float clock;
   void main(){
    vec3 root=instanceMatrix[3].xyz;
    float d=length(cameraPosition-root);
    vec3 p=position*(1.-smoothstep(46.,95.,d));
    p.x+=p.y*p.y*(.17+.16*sin(2.5*clock+.43*root.x+.76*root.z)+.046*sin(6.*clock+root.z));
    vec3 world=(instanceMatrix*vec4(p,1.)).xyz;
    float key=insolation(root+vec3(0.,.53,0.));
    tint=instanceColor*(vec3(.21,.31,.50)+vec3(1.41,.92,.51)*key)*blade;
    tint+=vec3(.01,.014,.025)+vec3(.19,.13,.04)*key*pow(blade,4.);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   varying vec3 tint;
   void main(){
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
   }`
 })
 const obj=new T.Object3D(),color=new T.Color()
 for(const {start,m} of pieces){
  if(start<2650||start>=3650||!m.material.defines?.RIVERBED)continue
  const {index,attributes:{position:p}}=m.geometry
  const roots=[]
  for(let k=0;k<index.count;k+=3){
   const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2)
   for(let i=0;i<5;i++){
    let u=rand(),v=rand()
    if(u+v>1){u=1-u;v=1-v}
    const sample=axis=>p.array[3*a+axis]*(1-u-v)+p.array[3*b+axis]*u+p.array[3*c+axis]*v
    const x=sample(0),s=-sample(2),[left,right]=valley(s)
    if(x<left+1||x>right-1)continue
    const stream=5.1*Math.sin(s*.024)+2.3*Math.sin(s*.066+.6)+1.1*Math.cos(s*.131)
    if(s<3530&&Math.abs(x-stream)<5.2)continue
    const cover=blend(noise(.117*x,.19*s)+.43*noise(.52*x,.61*s),.5,.98)
    if(rand()<cover)roots.push([x,s,sample(1),cover])
   }
  }
  if(!roots.length)continue
  const tufts=new T.InstancedMesh(geo,material,roots.length)
  tufts.name='RS-Coiron-'+start
  roots.forEach(([x,s,h,density],i)=>{
   obj.position.set(x,h-.064,-s)
   const size=.35+.46*rand()+.24*density
   obj.scale.set(size,size*(.64+.61*rand()),size)
   obj.rotation.y=rand()*6.28;obj.updateMatrix()
   tufts.setMatrixAt(i,obj.matrix)
   tufts.setColorAt(i,color.setRGB(.15+.19*rand(),.092+.081*density,.033+.039*rand()))
  })
  scene.add(tufts);clumps.push({start,tufts})
 }
 return (s,lite)=>{
  for(const {start,tufts} of clumps){
   tufts.visible=s>start-113&&s<start+145
   tufts.count=lite?Math.ceil(tufts.instanceMatrix.count*.32):tufts.instanceMatrix.count
  }
 }
}
