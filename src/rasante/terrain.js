import * as T from 'three'
import {promontory} from './ledge.js'
import {noise as field} from './range.js'
import {horizon} from './horizon.js'
import {stone,mirrorFinish} from './mineral.js'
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
function canyon(scene,maps,flow,anchors){
 const [ice,cliff]=maps,rock=stone(cliff,false,flow),glacier=stone(ice,true,flow),bed=stone(cliff,false,flow,true)
 const random=rng()
 const pieces=[]
 const add=(start,end,geo,mat)=>{
  const m=place(scene,geo,mat);pieces.push({start,end,m});m.receiveShadow=true
  m.castShadow=true
  return m
 }
 const levels=[-355,-238,-180,-130,-94,-65,-44,-32,-23,-16,-12,-9,-6,-4,-2,0,2,4,6,9,12,16,21,27,35,46,58,76,110,161,233]
 const detailed=[-355,-250,-210,...Array.from({length:30},(_,i)=>-193+i*6),...levels.slice(9,20),...Array.from({length:56},(_,i)=>15+i*4)]
 for(let s0=-100;s0<4200;s0+=50){
  const s1=s0+50
  for(let j=0;j<2;j++){
   const blue=s0>=900&&s0<(j?1550:2050)||s0>=1750&&s0<2050
   const rows=s0<300?detailed:levels
   const geo=surface(52,rows.length-1,(u,v,k,i)=>{
    const s=s0+50*u,b=valley(s),h=s0===250&&k===52?levels.reduce((a,b)=>abs(a-rows[i])<abs(b-rows[i])?a:b):rows[i],d=j?1:-1
    const q=wave(s,j),iceTop=blue?1:0
    let top=24+q*23+32*sin(.013*s+j)+12*cos(.055*s)
    top+=70*(1-blend(s,630,780))
    top=lerp(top,25+q*21+18*sin(.023*s+j),blend(s,2050,2190))
    const cut=blend(s,1500,1610)*(1-blend(s,1730,1800))
    top=lerp(top,(j?44:34)+q*5,cut)
    top=lerp(top,-6+q*7,blend(s,1840,2090)*(1-blend(s,2370,2600)))
    if(!j)top=lerp(top,69,blend(s,2100,2152)*(1-blend(s,2200,2275)))
    top=lerp(top,-16+q*10,blend(s,3400,3680))
    const noise=(sin(s*9.32+h*1.5)+sin(s*1.18+h*4.5))*.25+.5
    const rough=clamp((abs(h)-6)/33)*(1.6+noise*4.8)
    const profile=Math.max(0,h-4)
    const crest=blend(h,7,233)
    const y=(h<=4?h:4+profile/(1+profile/Math.max(1,top-4))+rough*(noise-.5)+Math.min(0,top-4)*crest)-blend(s,3620,3910)*197
    // Above the exit the walls break into stepped granite buttresses.
    // Sample in metres so the upper faces never stretch the valley UVs.
    const exit=1-blend(s,138,296)
    let g
    if(exit>0){
     const a=s*1.01+43*j,bend=a+h*.147+3.3*sin(.11*h+.06*s)
     const crag=field(bend/21,h/47)-.5,grit=field(bend/4.6,h/9)-.5
     const face=blend(Math.abs(h),5,39)
     const ledge=blend(h,3,32),rim=blend(h,52,217)
     const peak=field(s/50,j*6+1),saddle=blend(s,-22,91)
     const height=h<4?h:4+profile/(1+profile/10)+ledge*(crag*41+grit*9-22+34*peak*saddle)+
       rim*(34*field(a*.02,h*.012)+10)-blend(h,10,86)*(j?19:29)
     const cutback=blend(h,2,21)*(16+25*field(.031*s,8*j))+.51*profile
     const erosion=face*(10+15*crag+4.6*grit+5*sin(.066*bend))+blend(-h,6,81)*(12+13*crag+7*grit)
     const niche=(1-blend(s,7,73))*(2+3.4*field(s*.083,h*.088))*blend(h,-26,3)
     const granite=wall(s,j,Math.min(4,h),b)+d*(cutback+erosion+niche)
     const base=path(Math.max(0,s))+Math.max(0,-s)*.14-29*(1-saddle)*blend(h,2,30)
     const r=clamp(.61+crag*.76+.48*grit+.003*height,.24,1.11)
     g=[granite,base+height+face*(crag*6+grit*3),-s,s*.04+.012*granite,(height+base)*.043+.029*granite,r,1.08*r,1.21*r]
     if(s>=0&&s<78&&h>=9&&h<=43&&abs(granite)>12)anchors.push(g.slice(0,3))
     if(exit===1)return g
    }
    const x=wall(s,j,y,b)+d*(rough+crest*117+Math.max(h-4,0)*.085)
    const ridge=blend(h,5,22)*(1-crest)*(.35+.65*blend(s,2100,2280))*(2.8*q+noise*6-2)
    const shadow=clamp(.53+y*.018+.18*sin(s*.064+j*7)+.19*cos(s*.09+y*.22)+.095+.068*sin(s*.61+y*.42)+.026*cos(s*1.19+y*.97),.27,1.24)
    const warp=.11*sin(.14*s+.13*h)+.053*cos(.34*s-.18*h)
    const t=blue?s*.031+sin(h*.064)*.24+warp*.53:s*.044+y*.009+warp
    const snow=iceTop*blend(y,11,25)
    const coords=[x,path(s)+y+ridge,-s,t,(path(s)+y+ridge+crest*90)*.04+.084*sin(s*.2+y*.08),shadow+snow,shadow*1.08+snow,shadow*1.18+snow]
    return g?coords.map((c,i)=>lerp(c,g[i],exit)):coords
   })
   add(s0,s1,geo,blue?glacier:rock)
  }
  const geo=surface(20,32,(u,v)=>{
   const s=s0+50*v,b=valley(s),edge=23+37*(1-blend(s,160,320)),x=lerp(b[0]-edge,b[1]+edge,u)
   const l=.19+random()*.25
   return [x,floor(Math.max(s,0),x,b)-(s>1850&&s<2050?.07:0),-s,x*.045+.15*sin(s*.073)+.04*sin(x*.44),s*.04+.076*sin(x*.47),l*.87,l*1.2,l*1.55]
  })
  add(s0,s1,geo,s0>=850&&s0<2050?glacier:bed)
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
  const l=.62+.32*random()
  return [...o.toArray(),u*1.5,t*.255,l,l*1.25,l*1.32]
 })
 const crystal=stone(ice,true,flow);crystal.flatShading=true
 const gate=add(1640,1710,geo,crystal);gate.castShadow=true
 return (f,reverse)=>{
  for(const {start,end,m} of pieces)m.visible=start<f.s+470&&end>f.s-(reverse?285:64)
 }
}
function water(scene,ice){
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.83,side:T.DoubleSide})
 const ribbon=surface(12,320,(u,v)=>{
  const s=2310+v*1210,b=valley(s),w=lerp(4.8,1.8,blend(s,2900,3460))
  const x=sin(s*.018)*b[1]*.2+sin(s*.058)*1.6+(u-.5)*w*(1+.28*sin(s*.14)+.09*cos(s*.61))
  const rapids=.64+.26*sin(s*.64+u*5)+.16*cos(s*1.62-u*8)
  const foam=blend(abs(u-.5),.21,.51)*rapids
  return [x,path(s)-b[2]+2.4,-s,u,v,.035+.52*foam,.41+.22*rapids+.32*foam,.5+.19*rapids+.28*foam]
 })
 const lake=place(scene,ribbon,mat)
 const refl=new Reflector(new T.PlaneGeometry(71,207),{textureWidth:848,textureHeight:480,color:0x83b8cd,clipBias:.001})
 refl.position.set(0,path(1944)-1.58,-1944)
 refl.rotation.x=-PI/2+Math.atan(grade(1944))
 scene.add(refl)
 mirrorFinish(refl,ice)
 return f=>{
  lake.visible=f.s>2420&&f.s<3340
  mat.opacity=.78*blend(f.s,2420,2620)*(1-blend(f.s,3150,3340))
  refl.visible=f.s>1710&&f.s<2055
 }
}
function forestLayer(scene,map){
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.5,transparent:true,forceSinglePass:true})
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   if(-mvPosition.z>247.)gl_Position=vec4(2.,2.,2.,1.);
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
   #include <fog_fragment>
   gl_FragColor.a*=1.-smoothstep(108.,220.,vFogDepth);
  `)
 }
 const rand=rng(775)
 const trees=forest.map(([s,x,l,y])=>[s,x,l,y])
 for(let i=0;i<4800;i++){
  const s=2610+rand()*1040,b=valley(s),j=i%2,d=j*2-1
  let x=b[j]+d*rand()*75,h=floor(s,x,b)
  if(i%4===0){x=(i%8===4?1:-1)*(14+rand()*12);h=Math.min(floor(s,x,b),path(s)-14.5)}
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
 obj.renderOrder=1;scene.add(obj);return f=>obj.visible=f.s>2360&&f.s<3800
}
export function terrain(scene,maps){
 const distant=horizon(scene,maps),anchors=[]
 const flow={value:V()}
 const fx=atmosphere(scene,maps[0]),draw=canyon(scene,maps,flow,anchors),river=water(scene,maps[0]),trees=forestLayer(scene,maps[3])
 const ledge=promontory(scene,maps[1],anchors)
 return (f,cam,motion)=>{
  const v=motion?f.speed/78:0
  flow.value.set(v*Math.tan(f.yaw),v*Math.tan(f.pitch),-v)
  ledge(f);distant(f,cam);fx(f,flow.value);draw(f,cam.matrixWorld.elements[10]<.7);river(f);trees(f)
 }
}
