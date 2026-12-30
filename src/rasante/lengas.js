import * as T from 'three'
import {path,floor,rng} from './flight.mjs'
import {moonlight} from './luna.js'
import {limbs} from './variants.mjs'
import {lightField} from './sunlight.js'

const {sin,cos,PI}=Math
const v=(...p)=>new T.Vector3(...p)
const up=v(0,1,0)
// Small clumps use the leafy upper half of the existing photographic atlas.
// The trunk, forks and secondary branches are solid, independent geometry.
export function wood(scene,atlas,flow,trees,solid=false){
 const clock=flow.clock,wind={value:0}
 function animated(material,leaf){
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{moonlight,sunField:flow.sun,treeTime:clock,treeWind:wind})
   shader.vertexShader=lightField+`
    attribute vec3 tree;
    uniform float treeTime,treeWind;
    varying vec3 lightAtTip;
    varying vec2 crownUv;
   `+shader.vertexShader.replace('#include <project_vertex>',`
    vec3 root=instanceMatrix[3].xyz;
    if(abs(root.z-cameraPosition.z)>235.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec4 tip=instanceMatrix*vec4(transformed,1.);
    float weight=smoothstep(0.,1.,(tip.y-tree.x)/tree.y);
    float gust=sin(1.68*treeTime+tree.z+.09*tip.z)+.4*sin(.79*treeTime+.4*tree.z);
    tip.x+=weight*weight*((.038+.009*abs(treeWind))*gust+.024*treeWind);
    tip.z+=.021*weight*sin(treeTime+tree.z);
    ${leaf?'tip.y+=.027*uv.y*weight*sin(4.72*treeTime+.93*tip.x+.68*tip.z);':''}
    crownUv=uv;
    lightAtTip=vec3(insolation(tip.xyz),weight,tree.z);
    vec4 mvPosition=modelViewMatrix*tip;
    gl_Position=projectionMatrix*mvPosition;
   `)
   shader.fragmentShader='uniform bool moonlight;varying vec3 lightAtTip;varying vec2 crownUv;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',leaf?`
     vec2 tile=crownUv;
     tile.x=mix(tile.x,1.-tile.x,step(.5,fract(lightAtTip.z*3.)));
     vec2 st=vec2(.013+.97*tile.x,.438+.557*tile.y);
     vec4 leaves=texture2D(map,st);
     vec2 q=tile-.5;
     float taper=1.-smoothstep(.153,.29,dot(q,q));
     float veins=dot(leaves.rgb,vec3(.63,.32,.05));
     float mask=taper*leaves.a*smoothstep(-.04,.32,tile.y+.33*veins);
     diffuseColor.a*=mask;
     diffuseColor.rgb*=vec3(.011+veins*1.62)+vec3(.21,.068,.023)*leaves.g;
    `:'#include <map_fragment>')
    .replace('#include <opaque_fragment>',`
     float key=lightAtTip.x,top=lightAtTip.y;
     vec3 indirect=vec3(.235,.325,.455)*(.39+.71*top);
     vec3 direct=vec3(1.61,1.16,.88)*(.17+.83*key)*(.16+.84*top);
     outgoingLight*=(indirect+direct)*(.53+.37*top);
     if(moonlight)outgoingLight*=vec3(.23,.46,.85);
     #include <opaque_fragment>
    `)
  }
  material.customProgramCacheKey=()=>leaf?'lenga-crown-2':'lenga-wood-2'
  return material
 }
 const bark=animated(new T.MeshBasicMaterial({map:atlas[1],fog:true}),false)
 const leaf=animated(new T.MeshBasicMaterial({map:atlas[3],alphaTest:.37,side:T.DoubleSide,fog:true}),true)
 const tint=new T.Color(),brush=new T.Object3D()
 const trunk=new T.CylinderGeometry(.63,1,1,solid?11:6,1,false)
 const twig=new T.PlaneGeometry(1,1,3,2)
 const verts=twig.attributes.position
 for(let i=0;i<verts.count;i++){
  const x=verts.getX(i),y=verts.getY(i)
  verts.setZ(i,.145-.61*x*x-.2*y*y+.041*sin(23*x+7*y))
 }
 const seed=rng(solid?8714:3458),root=new T.Group()
 const poles=[],groups=[]
 const addPole=(a,b,r,tree,col)=>{
  const axis=b.clone().sub(a)
  brush.position.lerpVectors(a,b,.5)
  brush.scale.set(r,axis.length()*1.028,r)
  brush.quaternion.setFromUnitVectors(up,axis.normalize());brush.updateMatrix()
  poles.push([brush.matrix.clone(),col,tree])
 }
 function leaves(at,span,yaw,tree,col,n=2){
  for(let k=0;k<n;k++){
   brush.position.copy(at)
   brush.rotation.set(k===n-1?-1.12:seed()*.74-.33,yaw+k*1.75,.49*(seed()-.5),'YXZ')
   brush.scale.set(span*(1.16+.26*seed()),span*(.86+.3*seed()),span)
   brush.updateMatrix()
   groups.push([brush.matrix.clone(),col.clone().multiplyScalar(.7+.62*seed()),tree])
  }
 }
 trees.forEach((a,i)=>{
  const [s,x]=a,z=-s,y=solid?floor(s,x):a[3]
  const H=solid?path(s)+a[3]-y:a[2]*.7,R=solid?a[4]:a[2]*.35
  const base=solid?a[2]:H*(.035+.022*seed()),spin=seed()*PI*2
  const tree=[y,H+R,spin]
  const tone=.5+.5*sin(s*.052+x*.26+seed()*2.1)
  const green=solid?i===1||i===6||i===9:tone<.18||seed()<.12
  const hue=green?.21+.077*seed():.006+.076*tone
  tint.setHSL(hue,green?.53:.88+.09*seed(),.107+.148*seed())
  const trunkColor=new T.Color(0xb38566).multiplyScalar(.64+.56*seed())
  const tip=v(x,y+H,z),crook=solid?.03:.16
  const limb=h=>v(x+crook*sin(h*6.28)*cos(spin),y+h*H,z+crook*sin(h*6.28)*sin(spin))
  addPole(limb(-.1),limb(.36),base*1.31,tree,trunkColor)
  addPole(limb(.36),limb(.77),base*.88,tree,trunkColor)
  addPole(limb(.77),tip,base*.58,tree,trunkColor)
  const count=solid?11:5+Math.round(seed()*2)
  for(let k=0;k<count;k++){
   const angle=spin+2.4*k+.24*seed(),u=k/count
   const start=limb((solid?.31:.38)+u*.55)
   const reach=R*(.57+.24*seed())*(1-.21*u)
   const height=H+(u-.65)*R*1.42
   const end=v(x+reach*cos(angle),y+height,z+reach*sin(angle))
   const mid=start.clone().lerp(end,.59)
   mid.x-=.14*R*sin(angle);mid.z+=.14*R*cos(angle)
   addPole(start,mid,base*(.44-.16*u),tree,trunkColor)
   addPole(mid,end,base*(.27-.095*u),tree,trunkColor)
   const color=tint.clone().offsetHSL(.024*(seed()-.5),-.046*seed(),.035*u)
   leaves(end,R*(.73+.31*seed()),angle,tree,color,solid?3:2)
   if(solid){
    const fork=mid.clone().add(v(.46*R*cos(angle+.62),R*.29,.46*R*sin(angle+.62)))
    addPole(mid,fork,base*.19,tree,trunkColor)
    leaves(fork,.84*R,angle,tree,color,3)
   }
  }
  // Lower crowns on the tall trees are included in woodGap as well.
  if(solid)for(const [a,b,d,h,r] of limbs[i]){
   const p=v(a,path(s)+b,-d),start=limb((p.y-y)/H-.19)
   addPole(start,p,base*.43,tree,trunkColor)
   for(let k=0;k<4;k++){
    const dir=spin+k*2.4
    const q=p.clone().add(v(.57*r*cos(dir),(.52*seed()-.05)*h,.57*r*sin(dir)))
    addPole(p,q,base*.18,tree,trunkColor)
    leaves(q,1.13*r,dir,tree,tint,3)
   }
   leaves(p,1.52*r,spin,tree,tint,3)
  }
  leaves(tip.clone().add(v(0,.29*R,0)),R*1.42,spin,tree,tint,4)
 })
 for(const [geometry,material,list] of [[trunk,bark,poles],[twig,leaf,groups]]){
  const mesh=new T.InstancedMesh(geometry,material,list.length)
  const growth=new T.InstancedBufferAttribute(new Float32Array(list.length*3),3)
  list.forEach(([matrix,col,tree],i)=>{
   mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col)
   growth.setXYZ(i,...tree)
  })
  geometry.setAttribute('tree',growth)
  mesh.castShadow=solid;mesh.receiveShadow=solid
  root.add(mesh)
 }
 scene.add(root)
 return f=>{
  root.visible=solid?f.id==='trees'&&f.s>2820&&f.s<3500:f.id!=='pass'&&f.s>2390&&f.s<3890
  wind.value=f.air?.wind||0
 }
}
