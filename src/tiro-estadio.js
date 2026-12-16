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
export function fans(scene,material,uniforms,people,seats){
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
   float lift=cheer*(1.7+amp*.74+beat*.22)*w;
   vec2 delta=transformed.yz-vec2(.94+stand*.51,.03);
   transformed.yz+=mat2(cos(lift)-1.,-sin(lift),sin(lift),cos(lift)-1.)*delta;
   transformed.x+=strength*(.044*sin(uT*(1.+phase)+amp*30.)+person.z*.022);
   transformed.y+=strength*cheer*(.058+.09*amp)*(.7+.3*beat);
   vec3 cloth=instanceColor;
   if(phase<.27&&mod(floor(position.x*21.),2.)>.1)cloth=mix(cloth,vec3(.83,.91,.94),.83);
   tint=(part<.5?skin:part<1.5?cloth:part<2.5?vec3(.026,.041,.066):part<3.5?skin*(.033+.33*amp*amp):vec3(.04));
   tint*=mix(.36,.88,smoothstep(.12,1.45,position.y))*(.74+.26*person.z);
  `)
  .replace('#include <color_vertex>','vColor=vec3(1.);')
  sh.fragmentShader='varying vec3 tint;\n'+sh.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=tint;')
 }
 const bins=new Map(),figures=[0,1,2,3].map(model)
 for(const o of people){
  const index=o.r<8?(rand()<.14?2:rand()<.47?0:1):3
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
   const k=.86+rand()*.15
   m.position.copy(p)
   m.position.addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),index===2?.18:-.069)
   m.rotation.set(0,yaw+(rand()-.5)*.62,0);m.scale.set(k*(.85+rand()*.17),k,k*.92);m.updateMatrix()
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
 const chairs=seats.concat(people.filter(o=>o.r<8))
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
