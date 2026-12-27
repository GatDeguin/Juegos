// Iluminación de segunda incidencia y jardines a los lados del tee.
// Las plantas se muestrean en coordenadas del campo. No consumen números
// de la secuencia del juego, ni añaden obstáculos dentro de la calle.
import * as T from 'three'
import {st} from './estado.mjs'

const FIELDS={
 sierra:   {sky:0xd6e6ff,ground:0xf6e5bc,level:.157,rim:.084,leaves:[0x596727,0x9db445,0xba9b4b],flowers:[0xf2be40,0xfffae6],rimColor:0xfff3dc},
 costa:    {sky:0xa7cbff,ground:0xffb88a,level:.149,rim:.074,leaves:[0x748145,0xc9b267,0xaf893c],flowers:[0xfdf1b7,0xbba9cf],rimColor:0xffddbe},
 bosque:   {sky:0xb8d7fd,ground:0xddd8a6,level:.138,rim:.059,leaves:[0x385b2e,0x5e8e39,0x989339],flowers:[0xb7a1ee,0xffedd8],rimColor:0xffdfb9},
 desierto: {sky:0xcfe3ff,ground:0xffb280,level:.178,rim:.079,leaves:[0x708659,0xb6ac54,0x9fa675],flowers:[0xf6622c,0xffc837],rimColor:0xffd7aa}
}
const C=x=>new T.Color(x)
const V=(...xyz)=>new T.Vector3(...xyz)
function border(api,h,idx,colors,material){
 const t=h.tee,{sin,cos}=Math,front=V(sin(t.ang),0,cos(t.ang)),right=V(-front.z,0,front.x)
 const center=V(t.c[0],0,t.c[1]),point=(r,d)=>{
  const p=center.clone().addScaledVector(right,r).addScaledVector(front,d)
  p.y=api.height(p.x,p.z)
  return p
 }
 const pos=[],col=[],bend=[],ix=[]
 const vert=(p,c,b=0)=>{pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b);bend.push(b);return bend.length-1}
 let seed=9824+idx*271
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const leaf=(p,a,d,height,w,c,tip,curve=.46,stiff=.45,baseBend=0)=>{
  const dx=cos(a)*d,dz=sin(a)*d,wide=V(-sin(a)*w,0,cos(a)*w)
  const q=p.clone().add(V(dx*curve,height*.68,dz*curve))
  const v=vert(p.clone().sub(wide),c,baseBend),r=c.clone().lerp(tip,.45)
  vert(p.clone().add(wide),c,baseBend)
  vert(q.clone().addScaledVector(wide,.73),r,baseBend+height*stiff*.42)
  vert(q.clone().addScaledVector(wide,-.73),r,baseBend+height*stiff*.42)
  vert(p.clone().add(V(dx,height,dz)),tip,baseBend+height*stiff)
  ix.push(v,v+2,v+1,v,v+3,v+2,v+3,v+4,v+2)
 }
 const flower=(p,a,H,c)=>{
  const tip=V(cos(a)*.07,H,sin(a)*.07).add(p)
  const stalk=C(colors.leaves[1]),dark=stalk.clone().multiplyScalar(.37)
  leaf(p,a,.07,H+.024,.006,dark,stalk,.68,.99)
  const n=st.course.id==='bosque'?8:5
  for(let j=0;j<n;j++){
   const u=a+j*6.283185/n,b=H,rr=st.course.id==='bosque'?.025:.043
   const q=tip.clone()
   if(n>5)q.y+=.016*j
   const v=vert(q,C(0xe6a924),b)
   for(const [offset,k,y] of [[-.41,.74,.012],[0,1,.019],[.41,.74,.014]]){
    vert(q.clone().add(V(cos(u+offset)*k*rr,y,sin(u+offset)*k*rr)),c,b)
   }
   ix.push(v,v+1,v+2,v,v+2,v+3)
  }
 }
 const arid=st.course.id==='desierto',blades=st.quality==='low'?10:24
 // Dos franjas interrumpidas junto al cartel y el banco. Queda libre la
 // línea entre la pelota y la bandera desde cualquiera de las cámaras.
 for(const side of [-1,1])for(let i=0;i<18;i++){
  const f=-3.5+i*.94+rand()*.36,r=side*(t.hw+.72+.87*rand())
  if(side>0&&f>1.2&&f<6.7||side<0&&f>7&&f<9.2)continue
  const size=.7+.65*rand(),color=C(colors.flowers[rand()>.67?1:0]),big=rand()<.27
  for(let j=0;j<(arid?4:10);j++){
   const p=point(r+(rand()-.5)*1.05,f+(rand()-.5)*1.05)
   p.y-=.028
   const H=size*(big?.42:.21)*(.72+.69*rand())
   for(let k=0;k<blades;k++){
    const a=2.4*k+rand(),u=H*(.42+rand()*.74),d=(.23+.88*rand())*u
    const light=C(colors.leaves[Math.floor(rand()*3)]).multiplyScalar(.72+.55*rand())
    const base=p.clone().add(V(cos(a)*.042,0,sin(a)*.042))
    leaf(base,a,d,u,arid?.036:.009+rand()*.009,light.clone().multiplyScalar(.19),light,arid?.63:.39,arid?.26:.91)
    if(k<2&&rand()<.45)flower(base,a,H*1.16,color)
   }
   if(!arid&&big&&rand()<.86){
    const a=rand()*6.28,u=.33+H*.95
    leaf(p,a,.13,u,.006,C(0x725f26),C(0xe5c570),.54,.88)
    const end=p.clone().add(V(cos(a)*.13,u,sin(a)*.13))
    for(let j=0;j<5;j++)leaf(end,j*2.4,.035+.035*rand(),.13+.09*rand(),.021,C(0xb48e42),C(0xffecb5),.43,.48,u*.88)
   }
  }
 }
 const g=new T.BufferGeometry()
 for(const [name,list,n] of [['position',pos,3],['color',col,3],['bend',bend,1]])g.setAttribute(name,new T.Float32BufferAttribute(list,n))
 g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=.8
 const shrubs=new T.Mesh(g,material)
 shrubs.name='Jardín de salida '+(idx+1);shrubs.receiveShadow=true
 api.scene.add(shrubs);st.hideInMirror.push(shrubs)
 return {mesh:shrubs,center}
}

function markers(group){
 // Hitos de esmalte rojo, zócalo torneado y dos filetes de latón.
 const ring=new T.LatheGeometry([[.074,.012],[.091,.012],[.091,.027],[.08,.034],[.075,.034],[.074,.012]].map(a=>new T.Vector2(...a)),36)
 const brass=new T.MeshStandardMaterial({color:0xffcb72,metalness:.77,roughness:.29})
 const enamel=new T.MeshPhysicalMaterial({color:0xc82c25,roughness:.34,clearcoat:.43,clearcoatRoughness:.19})
 const stripe=new T.MeshStandardMaterial({color:0xffedd1,roughness:.45})
 const add=(g,geo,mat,y=0)=>{const m=new T.Mesh(geo,mat);m.position.y=y;m.receiveShadow=true;g.add(m)}
 for(const g of group.children){
  const [body,band]=g.children
  body.material.dispose();band.material.dispose();band.geometry.dispose()
  body.material=enamel
  // El cilindro anterior quedaba dentro del cono.
  band.geometry=new T.CylinderGeometry(.061,.068,.027,36)
  band.position.y=.106;band.material=stripe
  add(g,ring,brass)
  for(const y of [.087,.124,.196]){
   const radius=.085-y*.1945
   add(g,new T.CylinderGeometry(radius-.0009,radius+.0008,.008,36),brass,y)
  }
 }
}

// El mapa dinámico abarca el golpe. El verde de la textura de oclusión
// almacena la sombra de las copas fuera de ese mapa. Se calcula al cargar.
export function canopy(api,dir){
 const {aoTex,colliders}=api.trees,{width:n,data}=aoTex.image,cells=n/640
 const norm=Math.hypot(dir.x,dir.z)||1,ux=-dir.x/norm,uz=-dir.z/norm
 const horizontal=norm/Math.max(dir.y,.145)
 for(let k=1;k<data.length;k+=4)data[k]=255
 for(const {x,z,base,cy,top,bottom,cr,pine} of colliders){
  const rise=cy-base
  let walk=rise*horizontal
  // Corregir el centro de la elipse en las pendientes.
  const slope=api.height(x+ux*walk,z+uz*walk)-base
  if(Number.isFinite(slope))walk=Math.max(0,Math.min(rise*1.35,rise-slope))*horizontal
  const cx=(x+320+ux*walk)*cells,cz=(z+320+uz*walk)*cells
  const length=Math.hypot(cr,(top-bottom)*.45*horizontal)*cells+.25,width=cr*cells+.34
  const w=Math.ceil(Math.abs(ux)*length+Math.abs(uz)*width),h=Math.ceil(Math.abs(uz)*length+Math.abs(ux)*width)
  for(let y=Math.max(0,Math.floor(cz-h));y<=Math.min(n-1,cz+h);y++){
   for(let j=Math.max(0,Math.floor(cx-w));j<=Math.min(n-1,cx+w);j++){
    const dx=j+.5-cx,dz=y+.5-cz,a=(dx*ux+dz*uz)/length
    const b=(dx*uz-dz*ux)/(width*(pine?1-.44*a:1))
    const r=a*a+b*b
    if(r>=1)continue
    const ix=4*(y*n+j)+1
    data[ix]=Math.max(54,data[ix]*(.39+.61*r*r))
   }
  }
 }
 aoTex.needsUpdate=true
}

export function dressCourse(api,group){
 const light=st.light,colors=FIELDS[st.course.id]
 const sky=new T.HemisphereLight(colors.sky,colors.ground,light.E*colors.level)
 const bounce=new T.DirectionalLight(colors.rimColor,light.E*colors.rim)
 bounce.position.copy(light.sunDir).multiplyScalar(-180).setY(107)
 sky.name='Rebote de cielo y suelo';bounce.name='Luz de horizonte'
 api.scene.add(sky,bounce)
 const sh=api.sun.shadow
 sh.bias=st.quality==='low'?-.00012:-.000044;sh.normalBias=st.quality==='low'?.034:.018
 sh.radius=2.15
 markers(group)
 canopy(api,light.sunDir)
 const gust={value:V()},material=new T.MeshStandardMaterial({
  vertexColors:true,roughness:.87,side:T.DoubleSide
 })
 material.onBeforeCompile=s=>{
  s.uniforms.gpBreeze=gust
  s.vertexShader='attribute float bend;uniform vec3 gpBreeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float wave=.73+.26*sin(dot(position.xz,vec2(.59,.79))-2.65*gpBreeze.z);
   transformed.xz+=gpBreeze.xy*wave*bend;
   transformed.y-=.29*bend*wave*dot(gpBreeze.xy,gpBreeze.xy);`)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
   outgoingLight+=diffuseColor.rgb*(.24+edge*.68);
   #include <opaque_fragment>`)
 }
 const beds=api.holes.map((h,i)=>border(api,h,i,colors,material))
 const calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 return cam=>{
  if(!calm)gust.value.set(st.wind.x*.031,st.wind.z*.031,st.time)
  for(const b of beds)b.mesh.visible=cam.position.distanceToSquared(b.center)<145*145
 }
}
