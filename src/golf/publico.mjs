import * as T from 'three'
import {st} from './estado.mjs'
import {Kit,V,cyl,lathe} from './piezas.mjs'

// Un cuerpo continuo por instancia. Las manos y la visera se mueven
// con la misma fase en el pase visible y en el mapa de sombras.
const SKIN=1,POLO=2,LOWER=3,HAT=4,HAIR=5,LEFT=6,RIGHT=7,TAIL=8,LENS=9
function spectator(){
 const k=new Kit(),up=V(0,1,0)
 function oval(part,x,y,z,w,h,d,c=0xffffff){
  k.add(new T.SphereGeometry(1,8,5),c,part,{at:[x,y,z],scale:[w,h,d]})
 }
 function limb(part,a,b,r0,r1){
  const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()))
  k.add(cyl(r1,r0,a.distanceTo(b),8),0xffffff,part,{at:a.clone().lerp(b,.5).toArray(),rot:e.toArray()})
 }
 oval(LOWER,0,.888,0,.183,.143,.125)
 k.add(lathe([[0,.938],[.174,.938],[.191,.96],[.197,.989],[.182,1.016],[.181,1.04],[.185,1.058],[.176,1.11],[.175,1.16],[.194,1.244],[.205,1.31],[.204,1.352],[.193,1.397],[.165,1.427],[.078,1.465],[0,1.465]],14),0xffffff,POLO,{scale:[1,1,.69]})
 k.add(cyl(.18,.18,.035,12),0x463731,0,{at:[0,.939,0],scale:[1,1,.72]})
 k.add(cyl(.099,.084,.051,12),0xe5dfcc,POLO,{at:[0,1.46,0]})
 limb(SKIN,V(0,1.43,0),V(0,1.56,.025),.068,.063)
 oval(SKIN,0,1.61,.033,.092,.122,.104)
 oval(SKIN,0,1.553,.064,.077,.065,.073)
 oval(SKIN,0,1.602,.137,.016,.021,.021)
 oval(HAIR,0,1.657,-.001,.098,.094,.104)
 oval(TAIL,0,1.535,-.108,.066,.137,.042)
 oval(HAT,0,1.695,.019,.108,.073,.125)
 oval(HAT,0,1.677,.14,.098,.011,.081)
 for(const s of [-1,1]){
  oval(SKIN,s*.091,1.612,.023,.017,.031,.019)
  oval(LENS,s*.044,1.634,.125,.042,.023,.015,0x24292d)
  const hip=V(s*.09,.89,0),knee=V(s*.112,.485,.035+s*.022),ankle=V(s*.134,.085,s*.044)
  limb(LOWER,hip,knee,.092,.069);limb(LOWER,knee,ankle,.07,.053)
  oval(LOWER,knee.x,knee.y,knee.z,.068,.064,.068)
  oval(0,ankle.x,.057,ankle.z+.047,.067,.061,.143,0xe1dcd1)
  oval(0,ankle.x,.023,ankle.z+.047,.069,.024,.147,0x33322e)
  const shoulder=V(s*.191,1.37,0),elbow=V(s*.234,1.084,.095),hand=V(s*.084,1.208,.308)
  oval(POLO,shoulder.x,shoulder.y,0,.072,.077,.082)
  limb(POLO,shoulder,shoulder.clone().lerp(elbow,.62),.081,.069)
  limb(SKIN,shoulder.clone().lerp(elbow,.56),elbow,.054,.042)
  oval(SKIN,elbow.x,elbow.y,elbow.z,.042,.046,.046)
  const arm=s<0?LEFT:RIGHT
  limb(arm,elbow,hand,.044,.029)
  oval(arm,hand.x,hand.y,hand.z,.033,.06,.041)
 }
 const g=k.geometry()
 g.deleteAttribute('grain')
 return g
}

const vertex=`
 attribute vec3 surf,complexion,trousers;
 attribute vec4 manner;
 uniform float galleryTime,applause;
 uniform vec3 subject;
 // Rotación rígida alrededor del codo. No estirar las manos al pasar
 // de la postura de espera al aplauso. La misma matriz gira la normal.
 mat3 aimArm(vec3 from,vec3 to){
  vec3 b=normalize(to),a=normalize(from),u=cross(a,b);
  mat3 k=mat3(0.,u.z,-u.y,-u.z,0.,u.x,u.y,-u.x,0.);
  return mat3(1.)+k+k*k/(1.+dot(a,b));
 }
 vec3 spectatorPose(vec3 v,inout vec3 n){
  float phase=manner.x;
  float sway=sin(phase+galleryTime*(.8+manner.y))*.012;
  float part=surf.x;
  if(part==6. || part==7.){
   float s=part==6.?-1.:1.;
   vec3 elbow=vec3(s*.234,1.084,.095),rest=vec3(-s*.15,.124,.213);
   vec3 idle=vec3(-s*.194,-.136,.117);
   if(manner.y<.28 || (manner.y>.71 && phase*s>0.))
    idle=vec3(-s*.028,-.266,-.046+.03*sin(galleryTime*1.8+phase));
   else if(manner.y>.58)idle=vec3(-s*.249,.101+s*.041,.121);
   else if(manner.y>.42)idle=vec3(-s*.17,.214+s*.024,.113);
   idle.y+=.018*sin(phase+galleryTime*1.9+s*1.61);
   float cheer=smoothstep(.0,.58,applause-.32*manner.z);
   float clap=.5+.5*cos(galleryTime*(14.+manner.y*6.)+phase);
   vec3 clapping=vec3(-s*(.124+.081*clap),.14+sway,.179-.049*clap);
   mat3 rot=aimArm(rest,mix(idle,clapping,cheer));
   v=elbow+rot*(v-elbow);n=rot*n;
  }
  if(v.y>1.49 || part==8.){
   if(part==4. && manner.w<.28)v=vec3(v.x*.75,1.66+(v.y-1.68)*.45,v.z*.38);
   if(part==8. && manner.z>.4)v=vec3(v.x*.7,1.62+(v.y-1.535)*.38,v.z*.45);
   if(part==9. && manner.y<.59)v=vec3(v.x*.38,1.63+(v.y-1.63)*.32,v.z-.002);
   vec3 look=subject-instanceMatrix[3].xyz;
   float yaw=clamp(atan(dot(look,instanceMatrix[0].xyz),dot(look,instanceMatrix[2].xyz)),-.73,.73)+sway*4.;
   float pitch=clamp(atan(look.y-1.58,length(look.xz)),-.19,.55)+sway*2.;
   mat2 ry=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
   mat2 rx=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch));
   v.yz=rx*(v.yz-vec2(1.535,.02))+vec2(1.535,.02);
   v.xz=ry*v.xz;n.yz=rx*n.yz;n.xz=ry*n.xz;
  }
  // Variación de complexión, respiración y caída de la tela. Se usa
  // también al dibujar la profundidad para mantener la silueta en el piso.
  float ribs=smoothstep(.94,1.09,v.y)*(1.-smoothstep(1.19,1.37,v.y));
  float chest=smoothstep(.85,1.19,v.y)*(1.-smoothstep(1.32,1.49,v.y));
  if(part==2. && abs(v.x)<.18){
   float fold=sin(v.y*44.+phase+6.*v.x)*.012*ribs;
   v.x*=1.+(manner.z-.54)*.36*ribs;
   v.z+=sign(v.z)*(.006*chest*sin(phase+galleryTime*2.14)+fold);
  }
  float leg=1.-smoothstep(.1,.88,v.y);
  v.z+=leg*sign(v.x)*(.21*sin(phase)-.04);
  v.x+=leg*sign(v.x)*(.055*cos(phase));
  // Pie de carga y cadera contraria. Las plantas permanecen fijas.
  float support=sin(phase+.84);
  float shift=smoothstep(.14,.89,v.y);
  float torso=smoothstep(.81,1.5,v.y);
  float bend=.095*(.08+manner.x*.14)+sway*1.62;
  v.x+=support*(.114*shift-.078*torso)+sway*torso;
  v.y-=chest*support*v.x*.15;
  v.z+=bend*torso+.06*support*shift;
  float twist=torso*(.31*support+sway*3.2);
  mat2 turn=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
  v.xz=turn*v.xz;n.xz=turn*n.xz;
  return v;
 }
`
const color=`
 vec3 dye=color;
 if(surf.x==1.||surf.x==6.||surf.x==7.)dye=complexion;
 if(surf.x==2.){
  dye*=instanceColor;
  vec3 trim=manner.w<.54?vec3(.78,.76,.66):vec3(.024,.049,.069);
  float seam=position.y+position.x*.067*sin(manner.x);
  float panel=1.-smoothstep(.018,.091,abs(seam-1.312));
  if(manner.y>.49)dye=mix(dye,trim,panel*.72);
  if(manner.w>.64&&seam<1.19)dye=mix(dye,trousers,.4);
  if(abs(position.x)>.21&&position.y<1.218)dye=mix(dye,trim,.81);
  dye*=.78+.22*max(normal.z,abs(normal.x));
  dye*=.84+.16*smoothstep(.96,1.12,position.y);
  if(position.y>1.42 && manner.y>.56)dye=mix(dye,vec3(.76,.74,.69),.6);
  if(position.y<1.1)dye*=.84;
 }
 if(surf.x==1.){
  float chin=1.-smoothstep(.034,.11,abs(position.y-1.49));
  float brim=smoothstep(1.58,1.64,position.y)*step(.28,manner.w);
  dye*=1.-.49*chin-.59*brim;
 }
 if(surf.x==3.)dye=position.y<.51&&manner.z<.26?complexion:trousers;
 if(surf.x==4.)dye=manner.y>.36?vec3(.81,.8,.74):instanceColor;
 if(surf.x==5.||surf.x==8.)dye=mix(vec3(.023,.012,.008),vec3(.36,.21,.082),manner.y*manner.y);
 vColor.rgb=dye*mix(.53,1.,smoothstep(.0,.32,position.y));
`

export function galleries(api){
 const u={galleryTime:{value:0},applause:{value:0},subject:{value:V()}}
 const geo=spectator(),mat=new T.MeshStandardMaterial({roughness:.81,vertexColors:true})
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 for(const m of [mat,depth]){
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u)
   s.vertexShader=vertex+s.vertexShader
   if(m===mat)s.vertexShader=s.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
     vec3 galleryPosition=spectatorPose(position,objectNormal);`)
    .replace('#include <begin_vertex>','vec3 transformed=galleryPosition;')
    .replace('#include <color_vertex>','#include <color_vertex>\n'+color)
   else s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 galleryN=normal;vec3 transformed=spectatorPose(position,galleryN);')
  }
  m.customProgramCacheKey=()=>'golf-publico-'+m.type
 }
 const gallery=new T.Group(),rows=[]
 gallery.name='Galería';api.scene.add(gallery)
 // Un plantel reconocible en cada escenario, estable al cambiar de calidad.
 let seed={sierra:31791,costa:57383,bosque:18233,desierto:65951}[st.course.id]
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const pick=a=>new T.Color(a[Math.floor(rand()*a.length)])
 const shirts=[0x28546c,0xebddb9,0xc3d1d4,0xeee9e0,...{
  sierra:[0x28624c,0xa44633,0xd1ae55,0x4d7790,0x605573],
  costa:[0x307e90,0xd36853,0x426183,0x71aa9d,0xe1cc9b],
  bosque:[0x385646,0x79665d,0xa36039,0x493342,0x986844],
  desierto:[0x586272,0x9d4935,0xd9ae71,0x75909a,0xb79775]
 }[st.course.id]]
 const skins=[0xb57b58,0x9a5940,0xcd916c,0x7f513e,0xe1b48c,0xd2a48a]
 const lower=[0xa69a80,0x364359,0x443c38,0x28454d,0xced0bf]
 const occupied=[],low=st.quality==='low'
 function row(hole,origin,dir,lateral,range,count){
  const line=[],side=V(-dir.z,0,dir.x)
  for(let i=0;i<count;i++){
   const forward=range+(rand()-.5)*2.12
   const across=lateral+(i-count*.5)*1.06+rand()*.32
   // Reservar desde la cámara la franja cubierta por el tablero del tee.
   if(range===13.5 && across<0 && -across/(forward+6)<(api.holes[hole].tee.hw+3.1)/14.6)continue
   const p=origin.clone().addScaledVector(dir,forward).addScaledVector(side,across)
   const {x,z}=p
   if(!['rough','firstcut'].includes(api.surface(x,z)))continue
   if(api.normal(x,z)[1]<.961||occupied.some(v=>v.distanceToSquared(p)<.68))continue
   if(api.trees.colliders.some(c=>(x-c.x)**2+(z-c.z)**2<((c.trunkR||.3)+.52)**2))continue
   occupied.push(p.clone());p.y=api.height(x,z)-.018
   line.push(p)
  }
  if(!line.length)return
  // Compartir los vértices e índices. Sólo los atributos por persona varían por lote.
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(geo.attributes))g.setAttribute(name,attr)
  g.setIndex(geo.index)
  const mesh=new T.InstancedMesh(g,mat,line.length),complexion=[],trousers=[],manner=[]
  line.forEach((p,i)=>{
   const yaw=Math.atan2(origin.x-p.x,origin.z-p.z)+(rand()-.5)*.76,w=.79+.37*rand()
   const m=new T.Matrix4().makeRotationY(yaw).scale(V(w,.9+.19*rand(),w)).setPosition(p)
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,pick(shirts))
   complexion.push(...pick(skins).toArray());trousers.push(...pick(lower).toArray())
   manner.push(rand()*6.28,rand(),rand(),rand())
  })
  const attr=(n,values,size)=>g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(values),size))
  attr('complexion',complexion,3);attr('trousers',trousers,3);attr('manner',manner,4)
  mesh.customDepthMaterial=depth;mesh.castShadow=mesh.receiveShadow=true
  mesh.name='Público '+(hole+1);mesh.computeBoundingSphere()
  rows.push({mesh,hole,line});gallery.add(mesh)
 }
 api.holes.forEach((h,i)=>{
  const tee=V(h.tee.c[0],0,h.tee.c[1]),pin=V(h.pin[0],0,h.pin[1])
  const dir=V(Math.sin(h.tee.ang),0,Math.cos(h.tee.ang))
  const approach=pin.clone().sub(V(h.fairway.at(-1)[0],0,h.fairway.at(-1)[1])).normalize()
  for(const side of [-1,1]){
   row(i,tee,dir,side*(h.tee.hw+(side<0?6.9:3.6)),13.5,low?3:5)
   row(i,pin,approach,side*10,21,low?4:7)
   row(i,pin,approach,side*17,17.5,low?3:6)
   if(!low)row(i,pin,approach,side*11,22.6,5)
  }
 })
 return {
  update(dt){
   const a=api.A
   u.galleryTime.value+=dt
   const cheer=a.state==='holed'||(a.state==='settle'&&api.distance()<5)
   u.applause.value+=((cheer?1:0)-u.applause.value)*(1-Math.exp(-dt*4))
   u.subject.value.copy(api.ball.position)
   for(const {mesh,hole,line} of rows){
    mesh.visible=hole===a.hole && !line.some(p=>p.distanceToSquared(api.camera.position)<13||
     (a.state==='address'&&p.distanceToSquared(a.ball)<12))
   }
  },
  dispose(){depth.dispose()}
 }
}
