import * as T from 'three'
import {atmosphere} from './air.js'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {path,grade,wall,floor,valley,arch,archZ,eye,needles,widthAt,rng,forest,blend,clamp,lerp} from './flight.mjs'
import {V} from './pilot.js'
import iceImg from './blueice.webp'
import cliffImg from './cliff.webp'
import skyImg from './summit.webp'
import treeImg from './leaf.webp'
const {PI,sin,cos,abs}=Math
export async function textures(){
 const loader=new T.TextureLoader()
 return Promise.all([iceImg,cliffImg,skyImg,treeImg].map(async src=>{
  const map=await loader.loadAsync(src)
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
 }))
}
function surface(nx,ny,vertex){
 const p=[],uv=[],rgb=[],ix=[]
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  const [a,b,c,u,v,r=1,g=1,h=1]=vertex(x/nx,y/ny,x,y)
  p.push(a,b,c);uv.push(u,v);rgb.push(r,g,h)
  const k=y*(nx+1)+x
  if(x*y)ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)
 }
 const geo=new T.BufferGeometry()
 for(const [k,arr,n] of [['position',p,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(ix);geo.computeVertexNormals();return geo
}
function place(scene,geometry,material,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);scene.add(mesh);return mesh
}
function skyDome(scene,sky){
 const d=place(scene,new T.SphereGeometry(1300,56,32),new T.ShaderMaterial({
  uniforms:{sky:{value:sky},lake:{value:0}},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 viewDir;void main(){viewDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 viewDir;uniform sampler2D sky;uniform float lake;
  void main(){
   vec3 d=normalize(viewDir);
   float yaw=atan(d.x,-d.z); float u=mix(yaw*.48+.565, .5+.5*sin(yaw), smoothstep(.85,2.8,abs(yaw)));
   u-=lake*.16;float v=asin(d.y)*.89+.714-.102*lake;
   vec3 s=texture2D(sky,vec2(u,clamp(v,.003,.992))).rgb;
   s=mix(s,vec3(.06,.21,.34),1.-smoothstep(-.12,.12,v));
   s=mix(s,vec3(.05,.21,.52),smoothstep(.91,1.,v));
   gl_FragColor=vec4(s,1.);
   #include <colorspace_fragment>
  }`
 }))
 d.renderOrder=-100;return d
}
function rockMaterial(tex,ice=false){
 const mat=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:ice?.39:.83,roughness:ice?.54:.68,
  color:ice?0x8cefea:0xc9c6c2,side:T.DoubleSide,vertexColors:true,flatShading:true,
  emissiveMap:ice?tex:null,emissive:ice?0x1ca3b1:0,emissiveIntensity:.46})
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 base=texture2D(map,vMapUv).rgb;
   vec3 grit=texture2D(map,vMapUv*4.723).rgb;
   diffuseColor.rgb*=base*(.66+grit*1.1);
   `).replace('#include <fog_fragment>',`
   #include <fog_fragment>
   float haze=smoothstep(75.,245.,vFogDepth);
   gl_FragColor.a=1.-haze;
   `)
 }
 mat.transparent=true;mat.forceSinglePass=true
 return mat
}
function canyon(scene,maps){
 const [ice,cliff]=maps,rock=rockMaterial(cliff),glacier=rockMaterial(ice,true)
 const random=rng()
 const pieces=[]
 const add=(start,end,geo,mat)=>{
  const m=place(scene,geo,mat);pieces.push({start,end,m});m.receiveShadow=true
  return m
 }
 const levels=[-355,-238,-180,-130,-94,-65,-44,-32,-23,-16,-12,-9,-6,-4,-2,0,2,4,6,9,12,16,21,27,35,46,58,76,110,161,233]
 for(let s0=-100;s0<4200;s0+=50){
  const s1=s0+50
  for(let j=0;j<2;j++){
   const blue=s0>=900&&s0<(j?1550:2050)||s0>=1750&&s0<2050
   const geo=surface(36,levels.length-1,(u,v,k,i)=>{
    const s=s0+50*u,b=valley(s),h=levels[i],d=j?1:-1
    const q=wave(s,j),iceTop=blue?1:0
    let top=24+q*23+32*sin(.013*s+j)+12*cos(.055*s)
    top+=70*(1-blend(s,630,780))
    top=lerp(top,25+q*21+18*sin(.023*s+j),blend(s,2050,2190))
    const cut=blend(s,1500,1610)*(1-blend(s,1730,1800))
    top=lerp(top,j?44:34,cut)
    top=lerp(top,-6+q*7,blend(s,1840,2090)*(1-blend(s,2370,2600)))
    if(!j)top=lerp(top,69,blend(s,2100,2152)*(1-blend(s,2200,2275)))
    top=lerp(top,-16+q*10,blend(s,3400,3680))
    const noise=(sin(s*9.32+h*1.5)+sin(s*1.18+h*4.5))*.25+.5
    const rough=clamp((abs(h)-8)/40)*(1.4+noise*3.5)
    const profile=Math.max(0,h-4)
    const crest=blend(h,7,233)
    const y=(h<=4?h:4+profile/(1+profile/Math.max(1,top-4))+rough*(noise-.5)+Math.min(0,top-4)*crest)-blend(s,3620,3910)*197
    const x=wall(s,j,y,b)+d*(rough+crest*117+Math.max(h-4,0)*.085)
    const shadow=clamp(.53+y*.018+.18*sin(s*.064+j*7)+.21*cos(s*.09+y*.22)+random()*.19,.27,1.24)
    const t=blue?(s*.031+sin(h*.064)*.24):s*.042
    const snow=iceTop*blend(y,11,25)
    return [x,path(s)+y,-s,t,(path(s)+y+crest*90)*.04,shadow+snow,shadow*1.08+snow,shadow*1.18+snow]
   })
   add(s0,s1,geo,blue?glacier:rock)
  }
  const geo=surface(20,32,(u,v)=>{
   const s=s0+50*v,b=valley(s),x=lerp(b[0]-23,b[1]+23,u)
   const l=.19+random()*.25
   return [x,floor(s,x,b)-(s>1850&&s<2050?.07:0),-s,x*.045,s*.04,l*.87,l*1.2,l*1.55]
  })
  add(s0,s1,geo,s0>=850&&s0<2050?glacier:rock)
 }
 function wave(s,j){return sin(s*.11+4*j)*.54+.21*cos(s*.7)+sin(s*.038+j)*.73}
 for(const [s,x,r,H] of needles){
  const g=surface(30,30,(u,v,i,k)=>{
   const a=2*PI*u,h=lerp(-65,H,v),w=widthAt(r,H,h)*(1-.082*random()+.025*cos(a*9))
   return [x+w*sin(a),path(s)+h,-s+w*cos(a),u*2,v*4,.48+v*.68,.55+v*.61,.66+v*.5]
  })
  const m=add(s-10,s+10,g,s>=900&&s<1500?glacier:rock);m.castShadow=true
 }
 // Shape a continuous fluted arch around the same swept centreline used for collision.
 const n=arch.length-1
 const sample=t=>{
  const i=Math.min(n-1,Math.floor(clamp(t,0,n))),f=clamp(t-i)
  const [x,h,r]=arch[i].map((p,j)=>lerp(p,arch[i+1][j],f))
  return [V(x,path(eye)+h,-archZ(x,h)),r]
 }
 const geo=surface(54,n*9,(u,v,i,k)=>{
  const t=v*n,[o,r]=sample(t)
  const tangent=sample(t+.44)[0].sub(sample(t-.44)[0]).normalize()
  const side=tangent.clone().cross(V(0,0,1)).normalize(),cross=tangent.clone().cross(side)
  const a=2*PI*u,rad=r*(.975+.026*sin(a*10+t)+.042*random()+.032*cos(t*6+a*4))
  o.addScaledVector(side,cos(a)*rad).addScaledVector(cross,sin(a)*rad)
  const l=.55+.6*random()
  return [...o.toArray(),u*1.5,t*.255,l,l*1.25,l*1.32]
 })
 const gate=add(1640,1710,geo,glacier);gate.castShadow=true
 return f=>{
  for(const {start,end,m} of pieces)m.visible=start<f.s+470&&end>f.s-64
 }
}
function water(scene,ice){
 const mat=new T.MeshBasicMaterial({color:0x27889b,transparent:true,opacity:.83,side:T.DoubleSide})
 const ribbon=surface(12,320,(u,v)=>{
  const s=2310+v*1210,b=valley(s),w=lerp(4.8,1.8,blend(s,2900,3460))
  const x=sin(s*.018)*b[1]*.2+(u-.5)*w
  return [x,path(s)-b[2]+2.4,-s,u,v]
 })
 const lake=place(scene,ribbon,mat)
 const refl=new Reflector(new T.PlaneGeometry(71,207),{textureWidth:848,textureHeight:480,color:0x83b8cd,clipBias:.001})
 refl.position.set(0,path(1944)-1.58,-1944)
 refl.rotation.x=-PI/2+Math.atan(grade(1944))
 scene.add(refl)
 const frost=place(scene,new T.PlaneGeometry(71,207),new T.MeshBasicMaterial({map:ice,opacity:.135,transparent:true}))
 frost.rotation.copy(refl.rotation);frost.position.copy(refl.position);frost.position.y+=.008;frost.renderOrder=4
 return f=>{
  lake.visible=f.s>2420&&f.s<3340
  mat.opacity=.78*blend(f.s,2420,2620)*(1-blend(f.s,3150,3340))
  refl.visible=f.s>1710&&f.s<2055
  frost.visible=refl.visible
 }
}
function forestLayer(scene,map){
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.54})
 const rand=rng(775)
 const trees=forest.map(([s,x,l,y])=>[s,x,l,y])
 for(let i=0;i<4800;i++){
  const s=2610+rand()*1040,b=valley(s),j=i%2,d=j*2-1
  let x=b[j]+d*rand()*75,h=floor(s,x,b)
  if(i%4===0)x=d*(7+rand()*13)
  else h+=Math.abs(x-b[j])*(.18+rand()*.15)
  trees.push([s,x,4+rand()*8,h])
 }
 const obj=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,trees.length*2)
 const p=new T.Object3D()
 trees.forEach(([s,x,l,y],i)=>{
  p.position.set(x,y+l*.5,-s)
  const tint=new T.Color().setHSL(.058+rand()*.05,.71,.52+rand()*.33)
  p.scale.set(l*.96,l,1)
  for(let k=0;k<2;k++){
   p.rotation.y=rand()*.53+k*1.57
   p.updateMatrix();obj.setMatrixAt(i*2+k,p.matrix);obj.setColorAt(i*2+k,tint)
  }
 })
 scene.add(obj);return f=>obj.visible=f.s>2150&&f.s<3800
}
export function terrain(scene,maps){
 const dome=skyDome(scene,maps[2])
 const fx=atmosphere(scene,maps[0]),draw=canyon(scene,maps),river=water(scene,maps[0]),trees=forestLayer(scene,maps[3])
 return (f,cam)=>{
  dome.material.uniforms.lake.value=blend(f.s,3000,3930);dome.position.copy(cam.position);fx(f);draw(f);river(f);trees(f)
 }
}
