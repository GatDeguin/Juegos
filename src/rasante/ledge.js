import * as T from 'three'
import {blend,rng} from './flight.mjs'
import granite from './granite.json'
import {ledgeY} from './exit.mjs'
const {sin,cos,abs}=Math

// A single continuous promontory. The same edge is visible standing on it,
// looking back in flight and from the free replay camera.
export function promontory(scene,stone,anchors){
 const cliff=new T.Group(),rand=rng(892)
 scene.add(cliff)
 const shade={value:1}
 const material=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.54,roughness:.93,
  vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  s.uniforms.support=shade
  s.vertexShader='varying vec3 Shelf;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n Shelf=position;')
  s.fragmentShader='uniform float support; varying vec3 Shelf;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 mineral=texture2D(map,vMapUv).rgb;
    vec3 grit=texture2D(map,vMapUv*5.3).rgb;
    float ice=smoothstep(.42,.90,diffuseColor.b+grit.g*.8-mineral.r*.36);
    vec3 frost=vec3(.67,.79,.97)*(.75+.31*mineral.g+.8*grit.r);
    vec2 shoe=(Shelf.xz-vec2(.19,1.84))*vec2(7.1,4.1);
    vec2 heel=(Shelf.xz-vec2(-.19,2.13))*vec2(7.1,4.1);
    float occlusion=exp(-min(dot(shoe,shoe),dot(heel,heel)));
    ice*=1.-.62*smoothstep(7.,22.,Shelf.z);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.14+mineral*2.9+grit*.8),frost,ice);
    diffuseColor.rgb*=1.-support*occlusion*.82;
  `)
 }
 const lip=x=>1.553+blend(abs(x),.32,4.5)*(Math.min(.21*x*x,5.7)+.42*sin(3*x)+.2*sin(8*x))+.018*cos(x*22)
 const top=(x,z)=>ledgeY+blend(abs(x)+Math.max(0,z-2.55),.31,1.68)*
  (.116*sin(6*x+2*z)+.04*cos(16*x-4*z)+.018*sin(x*29+z*21)+.107*(z-2))
 const nx=158,ny=122,geo=new T.PlaneGeometry(1,1,nx,ny),p=geo.attributes.position,uv=geo.attributes.uv,tint=[]
 for(let j=0,k=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++){
  const u=i/nx,v=j/ny,d=Math.max(0,1-v*2),drop=d**3*166
  const x=(u-.5)*(13+drop*.14+Math.max(0,v-.69)**3*4100)
  const edge=lip(x)
  const layers=sin(18*x+.55*drop)+.53*sin(33*x+.97*drop)+.31*cos(x*65+1.24*drop)
  const z=edge+Math.max(0,v-.5)*21+Math.max(0,v-.77)**3*3800+drop*.18+
    blend(drop,0,2.4)*(.26*layers+.61*sin(2*x+drop*.39)+.073*sin(10*drop))
  const apron=blend(z,5,21)
  const y=(1-apron)*top(x,Math.max(edge,z))-drop+apron*(1.6*sin(.24*x+z*.17)+.44*sin(.51*x-z*.42)+.17*z)
  const frost=blend(abs(x)+.47*(z-1.5)+.2*layers,.55,2.41)*(1-blend(drop,0,.13))
  const l=.36+.12*rand()+.041*layers+.12*cos(4*x+drop*.71)
  p.setXYZ(k,x,y,z)
  uv.setXY(k,x*.27+.012*layers,(v>.5?z-1.55:.77*(edge-1.55)-drop)*.29+.051*sin(2.4*x))
  tint.push(.79*l+frost,.91*l+frost,l+.94*frost)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 geo.setIndex(Array.from(geo.index.array).reverse());geo.computeVertexNormals()
 const shelf=new T.Mesh(geo,material)
 cliff.add(shelf);shelf.receiveShadow=true;shelf.castShadow=true
 // The four different bevelled blocks share the same material. Use the
 // fracture planes for normals and project the stone in metres on the cliff.
 const strata=new T.MeshStandardMaterial({map:stone,roughness:.89})
 strata.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 fault; varying float scaleRock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    scaleRock=length(instanceMatrix[0].xyz);
    fault=(instanceMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader='varying vec3 fault; varying float scaleRock;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 n=normalize(cross(dFdx(fault),dFdy(fault)));
   float wide=smoothstep(.26,1.2,scaleRock);
   vec2 plane=mix(fault.xy,fault.zy,smoothstep(.37,.68,abs(n.x)));
   plane=mix(plane,fault.xz,smoothstep(.55,.94,abs(n.y)));
   vec2 uvStone=plane*mix(3.2,.091,wide);
   vec3 feldspar=texture2D(map,uvStone).rgb;
   vec3 layers=texture2D(map,uvStone*vec2(4.37,2.58)+feldspar.rg*.18).rgb;
   float shelf=smoothstep(.54,1.04,n.y+.79*feldspar.g-.53*layers.b);
   vec3 rock=(.073+feldspar*1.3)*(.31+layers*1.8);
   diffuseColor.rgb*=mix(rock,vec3(.57,.73,.92)*(.41+layers.r),shelf*wide);
  `)
 }
 const blocks=Object.entries(granite)
 const shapes=blocks.map(([name,[coords,index]])=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords.map(mm=>mm*.001),3))
  g.setIndex(index)
  const cut=g.toNonIndexed()
  cut.computeVertexNormals()
  cut.name=name
  return cut
 })
 const o=new T.Object3D(),color=new T.Color(),veins=rng(321)
 function scatter(n,layout,large=false){
  for(let k=0;k<shapes.length;k++){
   const shape=large?shapes[k].clone():shapes[k]
   if(large){
    // Taper the tops once on the CPU. The shadow pass uses the exact same silhouette.
    const p=shape.attributes.position
    for(let j=0;j<p.count;j++){
     const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
     const h=blend(y,-.46,.96),w=1-h*.32
     p.setXYZ(j,x*w+.22*h,y+h*(x*.18+z*.22),z*w)
    }
    shape.computeVertexNormals()
   }
   const rocks=new T.InstancedMesh(shape,strata,n)
   rocks.castShadow=true;rocks.receiveShadow=true
   cliff.add(rocks)
   for(let i=0;i<n;i++){
    layout(i,k)
    o.updateMatrix()
    rocks.setMatrixAt(i,o.matrix);rocks.setColorAt(i,color)
   }
  }
 }
 scatter(90,(i,k)=>{
  const x=(i%2?1:-1)*(.36+rand()**1.67*4.61),z=lip(x)+.084+rand()**2*3.36
  const r=.018+rand()**3*(.095+.24*blend(abs(x),.6,3.4))
  o.position.set(x,top(x,z)-.028-r*.016,z);o.scale.set(r*1.47,r*(.28+.6*rand()),r)
  o.rotation.set(rand()*.46,rand()*6,.49*rand());color.setRGB(.63,.76,1).multiplyScalar(.58+rand())
 })
 // Pin each outcrop inside the actual surface. Clearance is bounded by
 // the distance to the flight axis. The lee-side rocks use the shelf mesh.
 scatter(135,i=>{
  const back=i>=120
  const [x,y,z]=back?local():anchors[Math.floor(veins()*anchors.length)]
  const r=back?.36+veins()*1.27:Math.min(.17*abs(x),.84+veins()**1.2*5.6)
  o.position.set(x,y-.13*r,z)
  o.rotation.set(veins()*.76-.28,veins()*.51+.17,veins()*.59-.45)
  o.scale.set(r*1.32,r*(.69+.73*veins()),r*.97)
  color.setRGB(.63,.71,.84).multiplyScalar(.72+.75*veins())
 },true)
 function local(){
  const q=(nx+1)*(90+Math.floor(24*veins()))+Math.floor(nx*(.19+.62*veins()))
  return [p.getX(q),p.getY(q),p.getZ(q)]
 }
 // A worn steel anchor with two wind telltales.
 const ax=-1.55,az=lip(ax)+.27,ay=top(ax,az)
 const pin=new T.Mesh(new T.CylinderGeometry(.015,.026,1.06,12),new T.MeshStandardMaterial({color:0x777788,metalness:.6,roughness:.42}))
 pin.position.set(ax,ay+.45,az);pin.castShadow=true;cliff.add(pin)
 const tapes=[]
 for(let j=0;j<2;j++){
  const geometry=new T.PlaneGeometry(1,1,30,1)
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color:j?0xffb015:0xef3f17,side:T.DoubleSide,roughness:.74}))
  m.position.set(ax,ay+.96-.125*j,az);m.frustumCulled=false;m.castShadow=true
  cliff.add(m);tapes.push(geometry)
 }
 const count=116,dust=new T.BufferGeometry(),dots=new T.BufferAttribute(new Float32Array(count*3),3)
 dust.setAttribute('position',dots)
 const snow=new T.Points(dust,new T.PointsMaterial({transparent:true,color:0xffedd7,size:.025,opacity:.76,depthWrite:false}))
 snow.frustumCulled=false;cliff.add(snow)
 const grains=Array.from({length:count},()=>[rand(),rand(),rand()])
 let windPhase=0
 return f=>{
  if(f.t<0)windPhase=f.idle||0
  cliff.visible=f.s<335
  if(!cliff.visible)return
  shade.value=1-blend(f.t,-.65,-.41)
  const time=f.t+windPhase
  for(const [j,g] of tapes.entries()){
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const u=(i%31)/30,phase=14*u-19*time+4*j
    p.setXYZ(i,-u*(.96-.28*j),u*(.08*sin(phase)+.097*sin(7*time-j))+(i<31?.032:-.032),.18*u+.056*u*cos(phase))
   }
   p.needsUpdate=true;g.computeVertexNormals()
  }
  const t=f.t+.55
  snow.visible=t>0&&t<.91
  if(snow.visible)for(const [i,[a,b,c]] of grains.entries()){
   const h=ledgeY+t*(1.21*b+.74)-4.905*t*t
   const z=1.93-(.63+c*1.67)*t
   dots.setXYZ(i,(a-.49)*(.59+1.95*t),z>1.6?Math.max(ledgeY,h):h,z)
  }
  dots.needsUpdate=true
 }
}
