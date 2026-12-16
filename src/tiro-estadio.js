// Las filas comparten malla. Cada espectador conserva su ropa, postura y demora.
import * as T from 'three'
import data from './tiro-atletas.js'
const decode=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
const V=(...xyz)=>new T.Vector3(...xyz)
function model(index){
 const geo=new T.BufferGeometry()
 if(index<3){
  const p=data.crowd[index]
  geo.setAttribute('position',new T.BufferAttribute(decode(p.pos,Float32Array),3))
  geo.setAttribute('part',new T.Uint8BufferAttribute(decode(p.pid,Uint8Array),1))
  geo.setAttribute('arm',new T.Uint8BufferAttribute(decode(p.arm,Uint8Array),1,true))
  geo.setIndex(new T.BufferAttribute(decode(p.idx,Uint16Array),1))
  geo.translate(0,[-.427,-.359,0][index],0)
 }else{
  const v=[],parts=[],arms=[],ix=[]
  // Perfiles cerrados de muy pocos triángulos para el segundo anillo.
  const profile=(rows,n,arm=0)=>{
   let last
   for(const [x,y,z,w,d,part] of rows){
    const start=v.length/3
    for(let i=0;i<n;i++){
     const t=i*2*Math.PI/n
     v.push(x+Math.cos(t)*w,y,z+Math.sin(t)*d)
     parts.push(part);arms.push(arm)
     if(last!==undefined){
      const a=last+i,b=last+(i+1)%n
      ix.push(a,a+n,b,b,a+n,b+n)
     }
    }
    last=start
   }
  }
  profile([[0,.14,.26,.12,.085,2],[0,.42,.12,.195,.184,2],[0,.49,.036,.163,.12,1],[0,.86,.05,.235,.132,1],[0,.965,.05,.077,.076,1],[0,1,.067,.088,.081,0],[0,1.116,.06,.107,.103,0],[0,1.185,.038,.076,.08,3],[0,1.21,.038,0,0,3]],6)
  for(const x of [-.212,.212])profile([[x*.61,.49,.33,.042,.033,0],[x,.62,.09,.055,.061,0],[x,.862,.04,.055,.067,1]],3,1)
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  geo.setAttribute('arm',new T.Float32BufferAttribute(arms,1))
  geo.setIndex(ix)
 }
 geo.computeVertexNormals()
 return geo
}
// Centros individuales de las caras en popular-tl.png, en píxeles del atlas.
// La silueta la define el perfil de cabeza, cuello, hombros y asiento.
const faces=[[59,25],[109,27],[141,23],[180,22],[224,17],[279,27],[322,19],[377,26],[466,22],[505,28],[595,17],[642,30],[690,32],[753,19],[846,28],[921,30],[960,22],[1109,36],[1173,41],[1275,26],[1331,25],[1382,24],[1429,32],[1470,17],[1513,35],[30,78],[89,88],[133,91],[190,84],[225,79],[258,85],[321,98],[381,83],[418,67],[478,82],[546,102],[601,81],[664,98],[720,82],[761,98],[803,82],[852,101],[902,88],[969,79],[1006,77],[1055,90],[1110,89],[1169,90],[1217,99],[1262,84],[1308,78],[1360,93],[1404,93],[1453,85],[1503,98],[54,157],[115,155],[151,158],[205,148],[254,166],[312,145],[364,164],[397,157],[450,153],[493,144],[582,157],[626,147],[673,139],[722,163],[782,153],[819,157],[860,164],[928,163],[966,145],[1021,153],[1069,163],[1109,163],[1173,146],[1229,162],[1282,151],[1337,161],[1392,152],[1442,145],[1486,164],[72,218],[113,234],[178,216],[215,208],[251,232],[312,219],[374,214],[446,225],[490,221],[558,220],[590,213],[641,214],[706,217],[767,212],[809,213],[851,219],[901,208],[969,219],[1038,219],[1086,236],[1137,227],[1202,221],[1260,222],[1300,218],[1352,221],[1400,219],[1452,226],[1506,226],[60,428],[108,441],[165,444],[224,423],[278,438],[332,443],[383,435],[429,443],[490,430],[542,448],[598,430],[653,439],[695,436],[769,440],[820,438],[867,431],[914,429],[968,437],[1017,422],[1081,434],[1145,426],[1176,429],[1229,430],[1285,434],[1331,429],[1427,441],[1478,436]]
export function fans(scene,material,uniforms,people,seats,atlas){
 let seed=394279
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const shirt=[0x36556b,0x112d4b,0x85c6e7,0xe1ebef,0x245788,0x427dae,0x121519,0x5288b0,0xeef6f7,0xb2986d,0x962c38,0x438881]
 const skin=[0x98644b,0xc58b63,0xd8a079,0x724533,0xc79d82,0x6d4d38,0xdda484]
 material.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader='uniform float uT,uE;attribute float arm,part;attribute vec4 person;attribute vec3 skin;varying vec3 tint;\n'+sh.vertexShader
  .replace('#include <begin_vertex>',`#include <begin_vertex>
   float phase=person.x,amp=person.y,stand=person.w;
   float cheer=smoothstep(phase*.48,phase*.48+.5,uE);
   float beat=sin(uT*(4.+phase*5.)+amp*17.);
   float y=position.y-stand*.51;
   float strength=smoothstep(.24,.8,y);
   float w=clamp(arm,0.,1.);
   float oneSide=step(0.,position.x*(phase-.5));
   float held=step(.51,amp)*mix(.36,2.42,fract(amp*13.41))*mix(step(.85,phase),1.,oneSide);
   float bend=smoothstep(.42,.94,y);
   float yaw=sin(amp*17.3+phase*4.8+uT*.37)*(.14*bend+.42*smoothstep(.92,1.17,y));
   float lift=mix(held+.16*beat,1.7+amp*.74+beat*.22,cheer)*w;
   vec2 delta=transformed.yz-vec2(.94+stand*.51,.03);
   transformed.yz+=mat2(cos(lift)-1.,-sin(lift),sin(lift),cos(lift)-1.)*delta;
   transformed.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*transformed.xz;
   transformed.x+=strength*(.051*sin(uT*(1.+phase)+amp*30.)+person.z*.022+.129*(phase-.5));
   transformed.z+=strength*(.19*amp-.045);
   transformed.y+=strength*(.078*sin(phase*51.)+.05*position.x);
   transformed.y+=strength*cheer*(.058+.09*amp)*(.7+.3*beat);
   vec3 cloth=instanceColor;
   float stripe=step(.5,fract((position.x+position.y*.07)*10.));
   if(phase<.22)cloth=mix(cloth,vec3(.83,.91,.94),stripe*.68);
   if(phase>.61&&amp>.39)cloth*=mix(.26,1.,smoothstep(.035,.071,abs(position.x)));
   if(phase>.93)cloth=mix(cloth,vec3(.092,.27,.46),.77*smoothstep(.84,.91,y));
   tint=(part<.5?skin:part<1.5?cloth:part<2.5?vec3(.026,.041,.066):part<3.5?skin*(.033+.33*amp*amp):vec3(.04));
   tint*=mix(.36,.88,smoothstep(.12,1.45,position.y))*(.74+.26*person.z);
  `)
  .replace('#include <color_vertex>','vColor=vec3(1.);')
  sh.fragmentShader='varying vec3 tint;\n'+sh.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=tint;')
 }
 const bins=new Map(),figures=[0,1,2].map(model),blocks=new Map()
 const prevSeat=new Map()
 for(const o of people){
  const aisle=Math.floor((o.p.x+o.p.z)*.085)
  const energy=.5+.5*sinSector(aisle,o.r)
  if(atlas&&rand()<1-(o.r<5?.31:o.r<12?.125:.046)*(.76+.49*energy)){
   const sector=[o.yaw,Math.floor((o.p.x+o.p.z)/23),o.r<6?0:o.r<16?1:2].join('/')
   const block=blocks.get(sector)||[]
   const near=prevSeat.get(o.yaw)||[]
   let id=0
   for(let t=0;t<9;t++){
    id=Math.floor(rand()*faces.length)
    if(!near.includes(id))break
   }
   near.push(id);if(near.length>82)near.shift();prevSeat.set(o.yaw,near)
   block.push({...o,id});blocks.set(sector,block)
   continue
  }
  const index=rand()<.18+.49*energy?2:rand()<.47?0:1
  const sector=[o.yaw,Math.floor((o.p.x+o.p.z)/29),index].join('-')
  if(!bins.has(sector))bins.set(sector,{index,group:[]})
  bins.get(sector).group.push(o)
 }
 const m=new T.Object3D()
 for(const {index,group} of bins.values()){
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(figures[index].attributes))g.setAttribute(name,attr)
  g.setIndex(figures[index].index)
  const crowd=new T.InstancedMesh(g,material,group.length),ids=[],colors=[]
  group.forEach(({p,yaw,r},i)=>{
   const k=.83+rand()*.206
   m.position.copy(p)
   m.position.addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),index===2?.18:-.069)
   const heading=rand()-.5
   m.rotation.set(.24*heading,yaw+heading*.93,.125*Math.sin(p.x*11.8+p.z*7.37),'YXZ')
   m.scale.set(k*(.851+rand()*.189),k,k*.92);m.updateMatrix()
   crowd.setMatrixAt(i,m.matrix)
   crowd.setColorAt(i,new T.Color(choose(shirt)).multiplyScalar(.7+rand()*.3))
   ids.push(rand(),rand(),1-r/32,index===2?1:0)
   colors.push(...new T.Color(choose(skin)).toArray())
  })
  g.setAttribute('person',new T.InstancedBufferAttribute(new Float32Array(ids),4))
  g.setAttribute('skin',new T.InstancedBufferAttribute(new Float32Array(colors),3))
  crowd.userData.noAO=true;crowd.computeBoundingSphere();crowd.boundingSphere.radius+=1
  scene.add(crowd)
 }
 if(atlas) terrace(scene,blocks,atlas,rand,uniforms)
 const chairs=seats.concat(people.filter(o=>o.r<10))
 const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.64}),chairs.length*3)
 let i=0
 for(const {p,yaw} of chairs){
  const color=new T.Color(choose([0x295985,0x1c3550,0x314f62]))
  m.rotation.y=yaw
  for(const [w,h,d,y,z] of [[.45,.35,.05,.602,-.26],[.446,.048,.363,.407,-.091],[.092,.4,.11,.2,-.12]]){
   m.position.copy(p).add(V(Math.sin(yaw)*z,y,Math.cos(yaw)*z));m.scale.set(w,h,d);m.updateMatrix()
   batch.setMatrixAt(i,m.matrix);batch.setColorAt(i++,color)
  }
 }
 scene.add(batch)
}
// Volumen por asiento. Los perfiles incluyen espalda, pecho, cuello y cara.
// Las UV corresponden a los 24 retratos y las piernas quedan detrás de la fila inferior.
function sinSector(k,r){return Math.sin(k*1.87+Math.floor(r/5)*.92)}
function terrace(scene,blocks,atlas,rand,uniforms){
 const profile=[[-.02,.314,.085],[.135,.28,.105],[.315,.201,.108],[.467,.19,.104],[.551,.149,.064],[.594,.177,.071],[.641,.213,.091],[.704,.17,.074],[.789,.102,.07],[.841,.044,.02]]
 const points=[],uv=[],indices=[],count=8,widths=[.405,.435,.462,.496,.505,.451,.211,.204,.176,.098]
 for(let j=0;j<profile.length;j++){
  const [h,z,lobe]=profile[j]
  for(let i=0;i<=count;i++){
   const u=i/count,x=(u-.5)*widths[j],face=j>4,curve=1-Math.sqrt(Math.max(0,1-(2*u-1)**2))
   const nose=face?Math.max(0,1-Math.abs(x)*6):0
   const knees=j<2?.063*Math.cos(x*24+Math.PI):0
   points.push(x,.411+h,z-lobe*curve+.036*nose+knees)
   uv.push(x,j>=5?(h-.733)*1.21:Math.max(-.354,(h-.733)*.86))
   if(i&&j){const a=points.length/3-1,b=a-count-1;indices.push(b-1,b,a-1,b,a,a-1)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:atlas,alphaTest:.49,roughness:1,side:T.DoubleSide})
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader='attribute vec4 place; attribute vec2 centerPx; varying float cloth,level; uniform float uE,uT;\n'+sh.vertexShader
   .replace('#include <uv_vertex>',`#include <uv_vertex>
    cloth=fract(2.71*place.y+place.w*3.27);
    level=position.y;
    vMapUv=vec2(centerPx.x+(place.y<0.?-uv.x:uv.x)*115.,1024.-centerPx.y+uv.y*123.)/vec2(1536.,1024.);`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float wake=smoothstep(.18+place.z*.48,.49+place.z*.48,uE);
    float turned=sin(place.x*9.63+place.w*33.41)*.54*smoothstep(.91,1.13,position.y);
    transformed.xz=mat2(cos(turned),sin(turned),-sin(turned),cos(turned))*(transformed.xz-vec2(0.,.175))+vec2(0.,.175);
    float pitch=(.09*(place.w-.5)+.039*sin(uT*(1.+place.z)+place.x)+wake*(place.w-.4)*.24);
    float lean=smoothstep(.24,.9,position.y);
    // El hombro se desplaza con el torso. La cabeza compensa el movimiento al seguir la jugada.
    float shoulder=smoothstep(.54,.84,position.y)*(1.-smoothstep(.96,1.13,position.y));
    float slant=sin(place.x*42.8+place.y*27.);
    transformed.y+=position.x*shoulder*slant*.29;
    transformed.x*=1.+.184*slant*shoulder;
    transformed.x+=lean*(place.z-.5)*.255-.053*slant*smoothstep(.93,1.23,position.y);
    transformed.z+=lean*(place.w-.5)*.15;
    transformed.y+=lean*(.135*sin(place.x+place.z*9.2)+.024*cos(uT*1.76+place.w*8.));
    transformed.x+=.079*lean*sin(place.x+place.w*4.66+uT*.61);
    transformed.y+=wake*(.115+.205*place.w)*smoothstep(.52,1.19,position.y);
    transformed.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*(transformed.yz-vec2(.4,.045))+vec2(.4,.045);`)
  sh.fragmentShader='varying float cloth,level;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float h=level-.41;
   float torso=smoothstep(.105,.33,h)*(1.-smoothstep(.59,.73,h));
   vec3 dye=mix(vec3(.71,.78,.87),vec3(1.24,1.07,.91),cloth);
   if(cloth>.89)dye=vec3(1.65,.46,.33);
   if(cloth<.067)dye=vec3(.55,.53,.49);
   diffuseColor.rgb*=mix(vec3(1.),dye,torso);
   diffuseColor.rgb*=.17+.67*smoothstep(.12,.72,h);`)
 }
 const m=new T.Object3D(),tone=new T.Color()
 // Distintas densidades por fila, sin cambios abruptos al mover la cámara.
 function grid(cols,rows){
  const ix=[],v=(i,j)=>rows[j]*(count+1)+cols[i]
  for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++)
   ix.push(v(i-1,j-1),v(i,j-1),v(i-1,j),v(i,j-1),v(i,j),v(i-1,j))
  return ix
 }
 const middle=grid([0,2,4,6,8],[0,2,4,5,6,8,9]),far=grid([0,4,8],[0,4,5,6,8,9])
 for(const group of blocks.values()){
  const geo=g.clone(),row=group[0].r
  if(row>=6)geo.setIndex(row<16?middle:far)
  const seated=new T.InstancedMesh(geo,mat,group.length),slots=[],centers=[]
  group.forEach(({p,yaw,r,id},i)=>{
   const h=.78+.4*rand()+.084*sinSector(Math.floor(p.x+p.z),r),jitter=rand()-.5;centers.push(...faces[id])
   m.position.copy(p);m.position.y+=.35*(1-h)+.045*jitter;m.position.addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),rand()*.22-.084)
   m.scale.set(.816+.21*rand(),h,.91+rand()*.13)
   m.rotation.set(.065*rand()-.027,yaw+jitter*.7,(rand()-.5)*.205,'YXZ');m.updateMatrix()
   seated.setMatrixAt(i,m.matrix)
   const l=(.33+.46*rand())*(1-.39*r/32)
   tone.setRGB(l*(.85+rand()*.24),l*(.92+.09*rand()),l*(.85+.34*rand()))
   seated.setColorAt(i,tone)
   slots.push(id,rand()-.5,rand(),rand())
  })
  geo.setAttribute('centerPx',new T.InstancedBufferAttribute(new Float32Array(centers),2))
  geo.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(slots),4))
  seated.userData.noAO=true;seated.computeBoundingSphere();seated.boundingSphere.radius+=.5
  scene.add(seated)
 }
}
