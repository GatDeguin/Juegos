// Las filas comparten malla. Cada espectador conserva su ropa, postura y demora.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Palcos entre la última fila y la cubierta. Un atlas de luz lineal y
// dos lotes de geometría para las cuatro tribunas.
export function pressBoxes(scene,stands,sun,lamps,crowd){
 const hash=i=>.5+.5*Math.sin(i*47.3+Math.cos(i*1.23)*17)
 function texture(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
 }
 lamps.map=texture(256,64,c=>{
  c.fillStyle='#111720';c.fillRect(0,0,256,64)
  for(let i=0;i<6;i++)for(let row=0;row<2;row++){
   const x=(i+.5)*256/6,y=16+row*32
   const g=c.createRadialGradient(x,y,4,x,y,20)
   g.addColorStop(0,'#fff');g.addColorStop(.52,'#ecfaff');g.addColorStop(1,'#53657e')
   c.fillStyle=g;c.fillRect(x-19,y-14,38,28)
  }
 })
 lamps.needsUpdate=true
 const glass=texture(1024,128,c=>{
  c.fillStyle='#060b13';c.fillRect(0,0,1024,128)
  for(let k=0;k<24;k++){
   const x=1024*k/24,w=1024/24-2,warm=hash(Math.floor(k/3)+31)>.44
   const light=c.createLinearGradient(0,8,0,122)
   light.addColorStop(0,warm?'#ffcd93':'#afcde9')
   light.addColorStop(.34,warm?'#ce8856':'#6094b3')
   light.addColorStop(1,'#232d3e')
   c.globalAlpha=.44+.56*hash(7*k+9)
   c.fillStyle=light;c.fillRect(x,5,w,119)
   c.fillStyle='#fffdec';c.fillRect(x+3,11,w-6,5)
   for(let j=0;j<3;j++){
    const u=x+hash(8*k+17*j)*w,y=65+hash(9*k+j)*39
    c.fillStyle='#0a101c';c.fillRect(u-9,y+4,18,40)
    c.beginPath();c.arc(u,y,6,0,Math.PI*2);c.fill()
   }
   c.fillStyle='#0d1824';c.fillRect(x,98,44,24)
  }
 })
 const mat=new T.MeshStandardMaterial({color:0x142338,emissive:0xffffff,emissiveMap:glass,roughness:.24,metalness:.42})
 mat.onBeforeCompile=sh=>{
  sh.uniforms.day=sun
  sh.vertexShader='varying float unit;\n'+sh.vertexShader
   .replace('#include <uv_vertex>',`#include <uv_vertex>
    unit=fract(float(gl_InstanceID)*.618034);
    vEmissiveMapUv.x=(vEmissiveMapUv.x+floor(4.*unit))*.25;`)
  sh.fragmentShader='varying float unit;uniform float day;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float power=fract(31.7*unit);
   totalEmissiveRadiance*=mix(.021,1.71,power*power)*(1.-.89*day);
   float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   totalEmissiveRadiance*=.63+.37*facing;
   reflectedLight.directSpecular*=1.+.42*(1.-facing);`)
 }
 const bays=[],frame=[],ribbon=[],item=new T.Object3D()
 for(const st of stands){
  const {P,y,D}=st.roof,n=Math.ceil(st.L/6.3),width=st.L/n
  item.rotation.y=Math.atan2(-st.out.x,-st.out.z)
  function add(list,s,d,h,w,b,l){
   item.position.copy(P(s,d,h));item.scale.set(w,b,l);item.updateMatrix()
   list.push(item.matrix.clone())
  }
  for(let i=0;i<n;i++){
   const s=(i+.5)*width-st.L*.5
   add(bays,s,D-.28,y-2.42,width-.16,2.36,1)
   add(frame,s-width*.5,D-.42,y-2.42,.18,2.88,.42)
   add(ribbon,s,D-1.15,y-3.74,width-.12,.149,1)
  }
  for(const h of [-1.1,-3.74])add(frame,0,D-.5,y+h,st.L,.32,1.28)
 }
 const led=new T.ShaderMaterial({
  uniforms:{day:sun,time:crowd.uT,energy:crowd.uE},
  vertexShader:`varying vec2 panel;
   void main(){
    panel=vec2(float(gl_InstanceID)+uv.x,uv.y);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform float day,time,energy;
   varying vec2 panel;
   void main(){
    float local=fract(panel.x);
    float joint=smoothstep(.0,.053,min(local,1.-local));
    float chase=.5+.5*cos(panel.x*.94-time*3.);
    float pulse=smoothstep(.35,.95,energy)*chase*chase;
    vec3 tint=mix(vec3(.27,.86,1.62),vec3(.96,1.24,1.58),step(.76,local));
    float strip=(.63+2.4*pulse)*joint*(1.-.9*day);
    gl_FragColor=vec4(tint*strip,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 for(const [cells,geo,m] of [[ribbon,new T.PlaneGeometry(),led],[bays,new T.PlaneGeometry(),mat],[frame,new T.BoxGeometry(),new T.MeshStandardMaterial({color:0x192539,roughness:.47,metalness:.49})]]){
  const mesh=new T.InstancedMesh(geo,m,cells.length)
  cells.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
  scene.add(mesh)
 }
}

// Piezas que no se mueven entre sí. Hornear únicamente el transform local
// de cada pieza conserva el seguimiento del conjunto (cámaras de prensa).
export function combineRigid(group){
 group.updateMatrixWorld(true)
 const origin=group.matrixWorld.clone().invert(),sets=new Map()
 group.traverse(o=>{
  if(!o.isMesh)return
  const key=[o.material.uuid,o.castShadow,o.receiveShadow,!!o.geometry.index].join('/')
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(o)
 })
 for(const parts of sets.values()){
  if(parts.length===1)continue
  const merged=mergeGeometries(parts.map(part=>part.geometry.clone().applyMatrix4(
   new T.Matrix4().multiplyMatrices(origin,part.matrixWorld)
  )))
  if(!merged)continue
  const first=parts[0],batch=new T.Mesh(merged,first.material)
  batch.castShadow=first.castShadow
  batch.receiveShadow=first.receiveShadow
  for(const part of parts)part.removeFromParent()
  group.add(batch)
 }
}
const V=(...xyz)=>new T.Vector3(...xyz)
// Perfiles independientes. Los brazos rotan desde la manga sin tensar el pecho.
// Todas las medidas se expresan en metros desde el escalón de cada fila.
function model(index){
 const geo=new T.BufferGeometry(),v=[],parts=[],arms=[],ix=[]
 const standing=index===2,seat=standing?.51:0,lean=[.06,.148,.039][index]
 const profile=(rows,n,side=1)=>{
  let last
  for(const [x,y,z,w,d,part,arm=0] of rows){
   const start=v.length/3
   for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n
    v.push(side*x+Math.cos(t)*w,y+seat,z+Math.sin(t)*d)
    parts.push(part);arms.push(arm)
    if(last!==undefined){
     const a=last+i,b=last+(i+1)%n
     ix.push(a,a+n,b,b,a+n,b+n)
    }
   }
   last=start
  }
 }
 const waist=index===0?.187:.163
 profile([[0,.355,0,.129,.113,2],[0,.46,0,.18,.133,2],
  [0,.476,.005,waist+.008,.137,1],[0,.551,.023,waist,.15,1],
  [0,.718,lean*.6,waist-.008,.127,1],[0,.88,lean,.198,.139,1],
  [0,.963,lean,.191,.104,1],[0,.998,lean,.113,.086,1],
  [0,1.005,lean,.062,.057,0],[0,1.108,lean+.019,.066,.061,0]],8)
 const head=lean+.033
 profile([[0,1.044,head+.05,.031,.035,0],[0,1.092,head+.019,.075,.085,0],
  [0,1.166,head,.094,.106,0],[0,1.222,head,.091,.106,0],
  [0,1.232,head,.095,.109,3],[0,1.274,head-.01,.081,.088,3],
  [0,1.298,head-.013,.046,.052,3],[0,1.305,head-.012,0,0,3]],8)
 for(const s of [-1,1]){
  const reach=index===1&&s===1
  const knee=standing?.035:.39,leg=standing?.107:index===0?.142:.097
  profile([[leg,-seat+.012,knee+.087,.062,.121,4],[leg,-seat+.08,knee+.086,.064,.11,4],
   [leg,-seat+.098,knee,.053,.062,2],[leg,standing?-.028:.38,knee,.079,.08,2],
   [leg,.432,knee-.027,.087,.098,2],[.083,.487,.036,.101,.114,2],[.078,.52,-.028,.08,.074,2]],5,s)
  // El antebrazo gira hacia delante hasta el regazo.
  const wrist=standing?.163:reach?.064:.106
  profile([[wrist,.532,lean+.33,.018,.021,0,1],[wrist,.575,lean+.297,.041,.051,0,1],
   [wrist+.015,.618,lean+.236,.033,.039,0,1],[.214,reach?.711:.65,lean+.041,.048,.061,0,1],
   [.217,.749,lean+.012,.049,.052,0,1],[.212,.755,lean+.012,.065,.075,1,.99],
   [.192,.895,lean,.067,.083,1,.62],[.174,.951,lean,.056,.063,1,.23],
   [.158,.973,lean,.029,.037,1,0]],6,s)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('part',new T.Float32BufferAttribute(parts,1))
 geo.setAttribute('arm',new T.Float32BufferAttribute(arms,1))
 geo.setIndex(ix);geo.computeVertexNormals()
 return geo
}
// Centros individuales de las caras en popular-tl.png, en píxeles del atlas.
// La silueta la define el perfil de cabeza, cuello, hombros y asiento.
const faces=[[59,25],[109,27],[141,23],[180,22],[224,17],[279,27],[322,19],[377,26],[466,22],[505,28],[595,17],[642,30],[690,32],[753,19],[846,28],[921,30],[960,22],[1109,36],[1173,41],[1275,26],[1331,25],[1382,24],[1429,32],[1470,17],[1513,35],[30,78],[89,88],[133,91],[190,84],[225,79],[258,85],[321,98],[381,83],[418,67],[478,82],[546,102],[601,81],[664,98],[720,82],[761,98],[803,82],[852,101],[902,88],[969,79],[1006,77],[1055,90],[1110,89],[1169,90],[1217,99],[1262,84],[1308,78],[1360,93],[1404,93],[1453,85],[1503,98],[54,157],[115,155],[151,158],[205,148],[254,166],[312,145],[364,164],[397,157],[450,153],[493,144],[582,157],[626,147],[673,139],[722,163],[782,153],[819,157],[860,164],[928,163],[966,145],[1021,153],[1069,163],[1109,163],[1173,146],[1229,162],[1282,151],[1337,161],[1392,152],[1442,145],[1486,164],[72,218],[113,234],[178,216],[215,208],[251,232],[312,219],[374,214],[446,225],[490,221],[558,220],[590,213],[641,214],[706,217],[767,212],[809,213],[851,219],[901,208],[969,219],[1038,219],[1086,236],[1137,227],[1202,221],[1260,222],[1300,218],[1352,221],[1400,219],[1452,226],[1506,226],[60,428],[108,441],[165,444],[224,423],[278,438],[332,443],[383,435],[429,443],[490,430],[542,448],[598,430],[653,439],[695,436],[769,440],[820,438],[867,431],[914,429],[968,437],[1017,422],[1081,434],[1145,426],[1176,429],[1229,430],[1285,434],[1331,429],[1427,441],[1478,436]]
// La línea de fondo reúne soportes, tensores y equipos de prensa.
// Los cilindros, cajas y tapas se agrupan en tres llamadas de dibujo.
export function goalLine(scene,post,height,depth,backHeight){
 const rods=[],cases=[],caps=[],obj=new T.Object3D(),up=V(0,1,0)
 const rod=(a,b,r,color)=>{
  obj.position.lerpVectors(a,b,.5)
  obj.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  obj.scale.set(r,a.distanceTo(b),r);obj.updateMatrix()
  rods.push([obj.matrix.clone(),color])
 }
 const solid=(list,pos,w,h,d,color,yaw=0)=>{
  obj.position.copy(pos);obj.rotation.set(0,yaw,0);obj.scale.set(w,h,d);obj.updateMatrix()
  list.push([obj.matrix.clone(),color])
 }
 const metal=0x293039,cable=0x888d92,white=0xe6ebe8,rubber=0x10141a
 for(const s of [-1,1]){
  const x=(post+.54)*s,z=-depth-1.08,y=backHeight+.43
  rod(V(x,0,z),V(x,y,z),.032,0x205087)
  rod(V(x,.02,z),V(x,.17,z),.052,metal)
  rod(V(x,y-.094,z),V(x,y-.048,z),.038,white)
  rod(V(x,y-.072,z),V(s*post,backHeight,-depth),.0056,cable)
  rod(V(s*post,backHeight,-depth),V(s*post,.013,-depth),.0057,white)
  // Arco del otro extremo, visible por encima del travesaño en la cabecera.
  rod(V(s*post,0,105),V(s*post,height,105),.06,white)
  rod(V(s*post,0,105+depth),V(s*post,backHeight,105+depth),.021,white)
  rod(V(s*post,height,105),V(s*post,backHeight,105+depth),.016,white)
 }
 rod(V(-post,height,105),V(post,height,105),.06,white)
 rod(V(-post,backHeight,105+depth),V(post,backHeight,105+depth),.014,white)
 rod(V(-post,.017,-depth),V(post,.017,-depth),.014,0xbabeb8)
 for(let j=0;j<15;j++){
  const x=(j/7-1)*post
  rod(V(x,.003,-depth-.054),V(x,.029,-depth+.022),.0085,metal)
 }
 // Cámaras remotas sobre minitrípodes y un micrófono con paraviento.
 for(const [x,z,h,yaw] of [[-3.14,-2.87,.209,.61],[-1.44,-2.64,.312,.34],[2.27,-2.78,.132,-.2]]){
  const mount=V(x,h,z),f=V(Math.sin(yaw),.105,Math.cos(yaw)).normalize()
  const box=V(x+.12,.026,z-.26)
  solid(cases,box,.14,.052,.09,0x202225,yaw)
  rod(mount,box,.006,rubber)
  for(let i=0;i<5;i++){
   const end=V(x+.12+.125*i,.011,z-.32-.11*i+.034*Math.sin(x*9+i))
   rod(box,end,.005,rubber);box.copy(end)
  }
  for(let j=0;j<3;j++){
   const a=yaw+j*Math.PI*2/3,foot=V(x+.183*Math.sin(a),.012,z+.183*Math.cos(a))
   const mid=foot.clone().lerp(mount,.54)
   rod(foot,mid,.008,metal);rod(mid,mount,.012,rubber)
   rod(mid,mid.clone().lerp(mount,.14),.014,0x596069)
   rod(mid,mount.clone().add(V(0,-.045,0)),.004,metal)
   solid(caps,foot,.04,.031,.037,rubber)
  }
  rod(mount,mount.clone().add(V(0,.053,0)),.033,metal)
  mount.y+=.094
  const at=t=>mount.clone().addScaledVector(f,t)
  solid(cases,mount,.146,.107,.083,rubber,yaw)
  const side=V(Math.cos(yaw),0,-Math.sin(yaw))
  solid(cases,at(-.047),.096,.071,.012,0x303942,yaw)
  solid(cases,at(-.054),.074,.052,.005,0x142529,yaw)
  solid(caps,at(-.042).add(V(0,.045,0)),.049,.035,.05,metal,yaw)
  solid(caps,at(.019).addScaledVector(side,.059),.057,.102,.094,metal,yaw)
  solid(cases,at(.005).add(V(0,.055,0)).addScaledVector(side,.045),.033,.016,.041,0x43434a,yaw)
  for(let j=0;j<3;j++)solid(caps,at(-.045).addScaledVector(side,-.057).add(V(0,.021*(j-1),0)),.009,.009,.011,0x747b81,yaw)
  solid(cases,mount.clone().add(V(0,.059,0)),.055,.026,.052,metal,yaw)
  rod(at(.025),at(.164),.047,x>1?0xd4d0c1:0x252a31)
  if(x<-2)solid(cases,mount.clone().add(V(0,.085,-.03)),.171,.031,.19,0x3e4754,yaw)
  rod(at(.048),at(.079),.049,metal)
  for(const t of [.045,.056,.062,.068,.074,.112,.118,.127,.135,.142,.15])rod(at(t),at(t+.003),.051,rubber)
  rod(at(.083),at(.087),.048,0x943a2e)
  rod(at(.113),at(.128),.05,0x84898a)
  const hood=x>1?.262:x<-2?.196:.18
  rod(at(.161),at(hood),.056,rubber)
  rod(at(hood-.011),at(hood-.008),.057,metal)
  rod(at(hood),at(hood+.003),.047,0x182c3c)
  solid(caps,at(hood+.004).addScaledVector(side,.012).add(V(0,.012,0)),.019,.01,.004,0x618588,yaw)
 }
 rod(V(.02,0,-2.64),V(.02,.189,-2.64),.014,metal)
 solid(caps,V(.02,.214,-2.64),.124,.136,.303,0xa4a2a4,.21)
 for(const [records,geom] of [[rods,new T.CylinderGeometry(1,1,1,9)],[cases,new T.BoxGeometry()],[caps,new T.SphereGeometry(.5,10,8)]]){
  const batch=new T.InstancedMesh(geom,new T.MeshStandardMaterial({roughness:.69,metalness:.12}),records.length)
  records.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(c))})
  batch.castShadow=batch.receiveShadow=true;scene.add(batch)
 }
}
// Muestras de tela tomadas sólo del pecho de los espectadores del atlas.
// Se separan de las coordenadas de la cara y de la pose de cada brazo.
const clothUV=`
 vec2 jerseyAt(float variant,vec2 coord){
  float k=floor(variant*10.);
  vec2 center=k<1.?vec2(595.,77.):k<2.?vec2(375.,641.):k<3.?vec2(625.,636.):
   k<4.?vec2(414.,302.):k<5.?vec2(239.,473.):k<6.?vec2(1134.,414.):
   k<7.?vec2(1373.,707.):k<8.?vec2(811.,957.):k<9.?vec2(980.,886.):vec2(951.,702.);
  vec2 px=center+vec2(16.,-9.)*clamp(coord,vec2(-1.),vec2(1.));
  return vec2(px.x,1024.-px.y)/vec2(1536.,1024.);
 }
`
// El reloj y la excitación ya viajan en cada cuadro de repetición.
// Una misma grada comparte una tendencia, cada hincha conserva un desfase.
const reaction=`
 vec3 terraceLight(vec3 seat,float day){
  // El alero protege las últimas filas. Las bocas de acceso dejan
  // manchas de luz más cálida entre sectores, sin seguir a la cámara.
  float section=seat.x+seat.z;
  float aisle=abs(fract((section+1.6)/14.5)-.5);
  float spill=exp(-28.*aisle*aisle-.105*(seat.y-6.6)*(seat.y-6.6));
  float pool=.5+.5*cos(.39*section+.23*seat.y);
  float roof=smoothstep(2.,15.,seat.y);
  vec3 night=vec3(.67,.77,.98)*(.91-.63*roof+.28*pool)+vec3(.93,.52,.21)*spill;
  return mix(night,vec3(.98-.39*roof),day);
 }
 float crowdResponse(vec3 seat,float phase,float intensity,float moment){
  float group=.5+.5*sin(seat.x*.4+seat.z*.27+seat.y*.47);
  float onset=.128+group*.145+.35*phase;
  float energy=smoothstep(onset,onset+.32,intensity);
  float accent=.5+.5*sin(moment*(2.1+1.34*phase)+phase*20.+seat.y*.63);
  return energy*(.62+.21*accent+.17*group);
 }
`
export function fans(scene,material,uniforms,people,seats,atlas){
 let seed=394279
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const shirt=[0x36556b,0x112d4b,0x85c6e7,0xe1ebef,0x245788,0x427dae,0x121519,0x5288b0,0xeef6f7,0xb2986d,0x962c38,0x438881]
 const skin=[0x98644b,0xc58b63,0xd8a079,0x724533,0xc79d82,0x6d4d38,0xdda484]
 material.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms,{facesMap:{value:atlas}})
  sh.uniforms.standDay=uniforms.day||{value:1}
  sh.vertexShader='uniform float standDay;varying vec3 poolLight;attribute vec2 portrait;varying vec3 faceCoord,kitCoord;uniform float uT,uE;attribute float arm,part;attribute vec4 person;attribute vec3 skin;varying vec3 tint;\n'+reaction+sh.vertexShader
  .replace('#include <begin_vertex>',`#include <begin_vertex>
   float phase=person.x,amp=person.y,stand=person.w;
   poolLight=terraceLight(instanceMatrix[3].xyz,standDay);
   float cheer=crowdResponse(instanceMatrix[3].xyz,phase,uE,uT);
   float beat=sin(uT*(4.+phase*5.)+amp*17.);
   float y=position.y-stand*.51;
   float variation=fract(phase*62.46+amp*9.);
   float side=sign(position.x);
   // Rotación y elevación independientes para las extremidades.
   float gesture=fract(variation*5.59+side*.304+amp);
   float crowdWave=.5+.5*sin(uT*.93+variation*52.);
   transformed.x*=mix(.865,1.12,variation);
   transformed.y+=.026*side*sin(phase*12.)*smoothstep(.62,1.26,y);
   float strength=smoothstep(.24,.8,y);
   // Coordenadas en la cara. La textura nunca se proyecta sobre el pecho.
   float fh=y-1.162;
   faceCoord=vec3((portrait+vec2(position.x*142.,-fh*144.))/vec2(1536.,1024.),(1.-smoothstep(.068,.094,abs(position.x)))*(1.-smoothstep(.076,.114,abs(fh)))*smoothstep(.045,.135,position.z)*(1.-step(.5,part)));
   faceCoord.y=1.-faceCoord.y;
   kitCoord=vec3(position.x,y,variation);
   float w=clamp(arm,0.,1.);
   float oneSide=step(0.,position.x*(phase-.5));
   float held=step(.44,amp)*mix(.35,1.96,fract(amp*13.41))*mix(step(.77,phase),1.,oneSide);
   float bend=smoothstep(.42,.94,y);
   float yaw=sin(amp*17.3+phase*4.8+uT*(.28+.51*amp))*(.11*bend+.38*smoothstep(.92,1.17,y))*(1.-.58*cheer);
   float salute=(1.46+gesture*1.11+beat*.21)*mix(.21,1.,smoothstep(.13,.29,amp+oneSide*.23));
   float lift=mix(held+.10*beat+gesture*.4,salute,cheer)*w;
   transformed.x+=side*w*(.085*gesture-.029+.038*crowdWave);
   transformed.y+=w*(.068*gesture-.041);
   vec2 delta=transformed.yz-vec2(.935+stand*.51,.078);
   transformed.yz+=mat2(cos(lift)-1.,-sin(lift),sin(lift),cos(lift)-1.)*delta;
   transformed.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*transformed.xz;
   transformed.x+=strength*(.037*sin(uT*(.8+phase)+amp*30.)+person.z*.022+.129*(phase-.5));
   transformed.z+=strength*(.155*amp-.045+(.064-.109*cheer)*smoothstep(.12,.56,uE));
   transformed.y+=strength*(.078*sin(phase*51.)+.05*position.x);
   transformed.y+=strength*cheer*(.069+.131*amp)*(.7+.3*beat);
   vec3 cloth=instanceColor;
   // La grada permanece en sombra bajo la cubierta, con variación por sector.
   float shade=sin(instanceMatrix[3].x*.92+instanceMatrix[3].z*1.13);
   cloth*=mix(.44,.89,variation)*(.82+.16*shade);
   cloth*=.91+.084*sin(position.y*42.+position.x*18.+phase*3.);
   cloth*=mix(.65,1.,smoothstep(.01,.17,abs(position.x)+.07*sin(position.y*17.)));
   float stripe=step(.5,fract((position.x+position.y*.07)*10.));
   if(phase<.22)cloth=mix(cloth,vec3(.54,.6,.62),stripe*.49);
   if(phase>.61&&amp>.39)cloth*=mix(.26,1.,smoothstep(.035,.071,abs(position.x)));
   if(phase>.93)cloth=mix(cloth,vec3(.092,.27,.46),.77*smoothstep(.84,.91,y));
   tint=(part<.5?skin:part<1.5?cloth:part<2.5?vec3(.026,.041,.066):part<3.5?skin*(.033+.33*amp*amp):vec3(.04));
   tint*=mix(.24,.81,smoothstep(.22,1.35,y))*(.74+.26*person.z);
  `)
  .replace('#include <color_vertex>','vColor=vec3(1.);')
  sh.fragmentShader='uniform sampler2D facesMap;varying vec3 faceCoord,tint,kitCoord,poolLight;\n'+clothUV+sh.fragmentShader.replace('#include <color_fragment>',`
   vec3 faceInk=texture2D(facesMap,faceCoord.xy).rgb;
   vec3 weave=texture2D(facesMap,jerseyAt(kitCoord.z,vec2(kitCoord.x*4.7,(kitCoord.y-.783)*4.3))).rgb;
   float weight=smoothstep(.53,.65,kitCoord.y)*(1.-smoothstep(.93,1.014,kitCoord.y))*(1.-smoothstep(.163,.218,abs(kitCoord.x)));
   vec3 tex=mix(tint,weave*.48,weight*(.38+.31*kitCoord.z));
   diffuseColor.rgb*=mix(tex,faceInk*.94,faceCoord.z*.89)*poolLight;
  `)
 }
 const bins=new Map(),figures=[0,1,2].map(model),blocks=new Map()
 const prevSeat=new Map()
 for(const o of people){
  const aisle=Math.floor((o.p.x+o.p.z)*.085)+Math.round(11*o.yaw)
  const energy=.5+.5*sinSector(aisle,o.r)
  // Cuerpos completos en las filas de prensa y las cabeceras.
  // Lejos del campo las siluetas interpoladas reducen el coste por asiento.
  if(atlas&&o.r>=6&&(o.r>13||rand()<.78)){
   const sector=[o.yaw,Math.floor((o.p.x+o.p.z)/23),o.r<6?0:o.r<16?1:2].join('/')
   const block=blocks.get(sector)||[]
   const near=prevSeat.get(o.yaw)||[]
   const place=Math.floor((o.p.x+o.p.z)*1.8)
   const seatPhase=Math.sin((place*17.31+o.r*83.41+o.yaw*4.32)*2.1)*4937.21
   const family=seatPhase-Math.floor(seatPhase)
   let id=0
   for(let t=0;t<9;t++){
    id=Math.floor((rand()+family)*faces.length)%faces.length
    if(!near.includes(id))break
   }
   near.push(id);if(near.length>82)near.shift();prevSeat.set(o.yaw,near)
   block.push({...o,id,family,standing:rand()<.05+.13*energy+.19*family});blocks.set(sector,block)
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
  const crowd=new T.InstancedMesh(g,material,group.length),ids=[],colors=[],portraits=[]
  group.forEach(({p,yaw,r},i)=>{
   const k=.825+rand()*.219
   m.position.copy(p)
   m.position.addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),index===2?.18:-.069)
   const heading=rand()-.5
   m.rotation.set(.31*heading,yaw+heading*1.15,.125*Math.sin(p.x*11.8+p.z*7.37),'YXZ')
   m.scale.set(k*(.851+rand()*.189),k,k*.92);m.updateMatrix()
   crowd.setMatrixAt(i,m.matrix)
   crowd.setColorAt(i,new T.Color(choose(shirt)).multiplyScalar(.7+rand()*.3))
   ids.push(rand(),rand(),1-r/32,index===2?1:0)
   colors.push(...new T.Color(choose(skin)).toArray())
   portraits.push(...faces[(i*47+r*17+Math.floor(rand()*19))%faces.length])
  })
  g.setAttribute('portrait',new T.InstancedBufferAttribute(new Float32Array(portraits),2))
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
  m.rotation.set(0,yaw,0)
  for(const [w,h,d,y,z] of [[.45,.35,.05,.602,-.26],[.446,.048,.363,.407,-.091],[.092,.4,.11,.2,-.12]]){
   m.position.copy(p).add(V(Math.sin(yaw)*z,y,Math.cos(yaw)*z));m.scale.set(w,h,d);m.updateMatrix()
   batch.setMatrixAt(i,m.matrix);batch.setColorAt(i++,color)
  }
 }
 scene.add(batch)
}
// Volumen por asiento. Los perfiles incluyen espalda, pecho, cuello y cara.
// La textura sólo ocupa el óvalo de la cara. La camiseta se sombrea por separado.
function sinSector(k,r){return Math.sin(k*1.87+Math.floor(r/5)*.92)}
function terrace(scene,blocks,atlas,rand,uniforms){
 const profile=[[-.02,.314,.085],[.135,.28,.105],[.315,.201,.108],[.467,.19,.104],[.539,.149,.064],[.594,.177,.071],[.641,.213,.091],[.704,.17,.074],[.789,.102,.07],[.841,.044,.02]]
 const points=[],uv=[],indices=[],count=8,widths=[.405,.435,.462,.496,.442,.159,.211,.204,.176,.098]
 for(let j=0;j<profile.length;j++){
  const [h,z,lobe]=profile[j]
  for(let i=0;i<=count;i++){
   const u=i/count,x=(u-.5)*widths[j],face=j>4,curve=1-Math.sqrt(Math.max(0,1-(2*u-1)**2))
   const nose=face?Math.max(0,1-Math.abs(x)*6):0
   const knees=j<2?.063*Math.cos(x*24+Math.PI):0
   points.push(x,.411+h,z-lobe*curve+.036*nose+knees)
   uv.push(x,Math.max(-.113,Math.min(.117,h-.721)))
   if(i&&j){const a=points.length/3-1,b=a-count-1;indices.push(b-1,b,a-1,b,a,a-1)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:atlas,alphaTest:.49,roughness:1,side:T.DoubleSide})
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.uniforms.standDay=uniforms.day||{value:1}
  sh.vertexShader='uniform float standDay;varying vec3 poolLight;attribute vec4 place; attribute vec2 centerPx; attribute float raised; varying float cloth,level,localX; uniform float uE,uT;\n'+reaction+sh.vertexShader
   .replace('#include <uv_vertex>',`#include <uv_vertex>
    cloth=fract(2.71*place.y+place.w*3.27);
    poolLight=terraceLight(instanceMatrix[3].xyz,standDay);
    level=position.y;localX=position.x;
    vMapUv=vec2(centerPx.x+(place.y<0.?-uv.x:uv.x)*139.,1024.-centerPx.y+uv.y*139.)/vec2(1536.,1024.);`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float wake=crowdResponse(instanceMatrix[3].xyz,place.z,uE,uT);
    // Extender la base de las figuras de pie hasta la fila de apoyo.
    transformed.y-=raised*(1.-smoothstep(.38,.79,position.y));
    float turned=sin(place.x*9.63+place.w*33.41+uT*(.19+.41*place.z))*.47*smoothstep(.91,1.13,position.y)*(1.-.54*wake);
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
    transformed.y+=lean*(.135*sin(place.x+place.z*9.2)+.018*cos(uT*(.77+place.z)+place.w*8.));
    transformed.x+=.052*lean*sin(place.x+place.w*4.66+uT*(.45+.37*place.w));
    transformed.y+=wake*(.115+.205*place.w)*smoothstep(.52,1.19,position.y);
    transformed.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*(transformed.yz-vec2(.4,.045))+vec2(.4,.045);`)
  sh.fragmentShader='varying vec3 poolLight;varying float cloth,level,localX;\n'+clothUV+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float h=level-.411;
   float neck=smoothstep(.54,.598,h);
   float sleeve=smoothstep(.144,.181,abs(localX));
   vec3 team=mix(vec3(.027,.057,.094),vec3(.17,.399,.597),smoothstep(.23,.63,cloth));
   float stripes=.5+.5*sin(75.4*localX)*(1.-smoothstep(.018,.063,fwidth(localX)));
   if(cloth>.69) team=mix(vec3(.65,.71,.74),vec3(.09,.31,.48),step(.89,cloth)*stripes);
   if(cloth<.075) team=vec3(.23,.046,.031);
   team*=.66+.14*cos(localX*44.+h*13.+cloth)+.093*sin(h*51.+3.*cloth);
   team=mix(vec3(.026,.04,.058),team,smoothstep(.055,.124,h));
   team=mix(team,vec3(.39,.22,.12),max(sleeve*(1.-smoothstep(.31,.38,h)),smoothstep(.485,.577,h)*(1.-smoothstep(.07,.12,abs(localX)))));
   vec3 weave=texture2D(map,jerseyAt(cloth,vec2(localX*4.41,(h-.346)*5.5))).rgb;
   float jersey=smoothstep(.117,.24,h)*(1.-smoothstep(.487,.54,h));
   team=mix(team,weave,(.52+.32*fract(cloth*4.17))*jersey*(1.-.54*sleeve));
   // El cuello y la cara conservan los colores del atlas.
   float stripe=1.-smoothstep(.021,.038,abs(h-.39));
   team=mix(team,vec3(.78,.72,.62),stripe*jersey*step(.77,fract(cloth*7.13))*.68);
   diffuseColor.rgb=mix(team,diffuseColor.rgb,neck);
   float torso=smoothstep(.105,.33,h)*(1.-smoothstep(.59,.73,h));
   vec3 dye=mix(vec3(.71,.78,.87),vec3(1.24,1.07,.91),cloth);
   if(cloth>.909)dye=vec3(1.52,.54,.45);
   if(cloth<.101)dye=vec3(.5,.47,.42);
   diffuseColor.rgb*=mix(vec3(1.),dye,torso);
   diffuseColor.rgb*=poolLight*(.17+.56*smoothstep(.08,.62,h));`)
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
  const seated=new T.InstancedMesh(geo,mat,group.length),slots=[],centers=[],raised=[]
  group.forEach(({p,yaw,r,id,family,standing},i)=>{
   const h=.87+.24*rand()+.044*sinSector(Math.floor(p.x+p.z),r),jitter=rand()-.5;centers.push(...faces[id])
   m.position.copy(p);m.position.y+=.35*(1-h)+.045*jitter+(standing?.31:0);m.position.addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),rand()*.22-.084)
   m.scale.set(.78+.34*family,h,.86+rand()*.25)
   m.rotation.set(.065*rand()-.027,yaw+jitter*.7,(rand()-.5)*.205,'YXZ');m.updateMatrix()
   seated.setMatrixAt(i,m.matrix);raised.push(standing?.39/h:0)
   const l=(.49+.49*rand())*(1-.42*r/32)
   tone.setRGB(l*(.85+rand()*.24),l*(.92+.09*rand()),l*(.85+.34*rand()))
   seated.setColorAt(i,tone)
   slots.push(id,rand()-.5,rand(),family)
  })
  geo.setAttribute('raised',new T.InstancedBufferAttribute(new Float32Array(raised),1))
  geo.setAttribute('centerPx',new T.InstancedBufferAttribute(new Float32Array(centers),2))
  geo.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(slots),4))
  seated.userData.noAO=true;seated.computeBoundingSphere();seated.boundingSphere.radius+=.5
  scene.add(seated)
 }
}
