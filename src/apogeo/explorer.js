import * as T from 'three'
import {v,metal,lit,box,rod,ring,disk,group,batch,add,surface,silver,dark,steel,black,orange,gold} from './hardware.js'
import {makeHand} from './gloves.js'
import {insulation,lifePack,missionPatch,helmetTrim} from './lifePack.js'

// The visor, shell and life support unit exist behind the player's eyes.
// They participate in the reflection scene, even outside the raster frustum.
const shell=metal(0xe8ecea,.21,.35)
const twill=insulation()
const folded=insulation()
folded.vertexColors=true
const gasket=metal(0x131313,.17,.63)
const stripe=metal(0xbf281b,.11,.51)
const lamp=lit(0xd4edff)
const glass=metal(0x86420e,.85,.135)
glass.userData.visor=true
function ellipsoid(root,m,x,y,z,w,h,d){
 const o=add(root,new T.SphereGeometry(1,28,18),m,x,y,z)
 o.scale.set(w,h,d)
 return o
}
function tube(root,m,points,r,loop=false){
 const path=new T.CatmullRomCurve3(points,loop)
 return add(root,new T.TubeGeometry(path,Math.max(48,points.length),r,10,loop),m)
}
function band(root,m,y,r,h){
 return rod(root,m,[0,y-h*.5,.029],[0,y+h*.5,.029],r,48)
}
function canopy(g){
 const point=(u,a,bias)=>{
  const s=x=>Math.sign(x)*Math.abs(x)**.78
  const x=s(Math.cos(a))*1.22*u,y=s(Math.sin(a))*.755*u-.031
  return v((.185+bias)*Math.sin(x)*Math.cos(y),(.165+bias)*Math.sin(y)+.002,
    .004-(.202+bias)*Math.cos(y)*Math.cos(x))
 }
 const pos=[],idx=[],uv=[],slices=72
 for(let i=0;i<=18;i++)for(let j=0;j<=slices;j++){
  const p=point(i/18,j*Math.PI*2/slices,0)
  pos.push(p.x,p.y,p.z);uv.push(p.x/.4+.5,p.y/.35+.5)
  if(i&&j){
   const k=i*(slices+1)+j
   idx.push(k-slices-2,k,k-1)
   if(i>1)idx.push(k-slices-2,k-slices-1,k)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
 const norm=[]
 for(let i=0;i<pos.length;i+=3){
  const n=v(pos[i]/.185**2,(pos[i+1]-.002)/.165**2,(pos[i+2]-.004)/.202**2).normalize()
  norm.push(n.x,n.y,n.z)
 }
 geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 // Towards the observer standing in front of the suit, along local -Z.
 add(g,geo,glass)
 for(const [r,u,lift,m] of [[.0135,1.09,-.007,shell],[.008,1.039,.001,steel],[.0054,1.008,.002,gasket],[.0019,.977,.002,gold]]){
  tube(g,m,Array.from({length:slices},(_,j)=>point(u,2*Math.PI*j/slices,lift)),r,true)
 }
 for(const side of [-1,1])for(let j=0;j<6;j++){
  const a=side>0?(j-2.5)*.37:Math.PI+(j-2.5)*.37
  const p=point(1.086,a,.0065)
  ellipsoid(g,steel,p.x,p.y,p.z,.003,.003,.003)
 }
}
export function explorer(){
 const body=new T.Group()
 ellipsoid(body,shell,0,.002,.047,.182,.181,.191)
 canopy(body)
 for(const s of [-1,1]){
  const x=s*.186
  rod(body,gasket,[x*.87,0,.028],[x*1.05,0,.028],.07,36)
  rod(body,shell,[x,0,.028],[x*1.08,0,.028],.064,36)
  rod(body,silver,[x*1.08,0,.028],[x*1.1,0,.028],.046,36)
  const side=group(body,x*.97,.078,-.015)
  side.rotation.y=-s*.045
  box(side,twill,0,0,.04,.083,.094,.179,.016)
  box(side,steel,0,0,-.054,.085,.078,.024,.012)
  for(let k of [-1,1]){
   disk(side,black,.018*k,0,-.068,.017,.015,18)
   disk(side,silver,.018*k,0,-.076,.014,.012,18)
   disk(side,lamp,.018*k,0,-.083,.011,.005,18)
  }
  for(let i=0;i<3;i++)box(side,gasket,s*.042,.028-i*.012,.033,.003,.005,.074)
 }
 box(body,shell,0,.166,-.012,.149,.043,.094,.018)
 for(let i=-3;i<=3;i++)box(body,steel,i*.015,.166,-.06,.006,.012,.004)
 for(const [m,y,r,h] of [[silver,-.154,.156,.031],[steel,-.174,.165,.011],[black,-.188,.166,.018],[silver,-.201,.171,.009],[twill,-.222,.184,.031]])band(body,m,y,r,h)
 box(body,twill,0,-.47,.042,.438,.53,.342,.108)
 box(body,twill,0,-.332,.242,.447,.79,.219,.047)
 box(body,shell,0,-.341,.35,.406,.746,.045,.023)
 for(let i=0;i<4;i++){
  box(body,gasket,0,-.166-i*.142,.362,.362,.012,.032)
  box(body,steel,0,-.166-i*.142,.375,.355,.006,.012)
 }
 rod(body,steel,[-.196,-.044,.246],[-.196,.234,.246],.006)
 rod(body,shell,[-.196,.226,.246],[-.196,.243,.246],.009)
 for(const s of [-1,1]){
  const x=.205*s
  ellipsoid(body,twill,x,-.305,.021,.102,.116,.15)
  tube(body,steel,[v(.136*s,-.209,-.077),v(.15*s,-.29,-.126),v(.16*s,-.545,-.132),v(.116*s,-.689,-.096)],.011)
  box(body,shell,.166*s,-.372,-.129,.027,.14,.03,.005)
  box(body,gasket,.166*s,-.35,-.145,.024,.037,.012,.003)
  disk(body,silver,.153*s,-.564,-.13,.038,.046)
  disk(body,black,.153*s,-.564,-.155,.03,.012)
  disk(body,s===1?orange:steel,.153*s,-.564,-.164,.021,.01)
  ring(body,silver,.153*s,-.564,-.171,.021,.0025)
 }
 lifePack(body)
 helmetTrim(body)
 box(body,twill,0,-.572,-.128,.189,.176,.073,.015)
 box(body,dark,0,-.489,-.167,.187,.012,.009,.002)
 missionPatch(body,0,-.565,-.17,.063)
 for(const side of [-1,1]){
  box(body,dark,.175*side,-.625,-.082,.057,.105,.061,.008)
  box(body,steel,.175*side,-.623,-.112,.058,.05,.012,.006)
  box(body,black,.175*side,-.623,-.12,.034,.033,.005)
  for(let j=-1;j<=1;j++)box(body,dark,.056*side+j*.012,-.65,-.167,.007,.013,.006)
 }
 batch(body)
 return body
}

// Quilted pressure garment between two joints, with gathered fabric at
// both ends. The small creases are in the mesh so that they cast shadows.
function bellows(parent,a,b,radius,endRadius,seed){
 const axis=b.clone().sub(a)
 const g=group(parent,...a.toArray()),length=axis.length()
 g.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize())
 const steps=80,slices=32,verts=[],uv=[],idx=[],shade=[]
 for(let i=0;i<=steps;i++){
  const t=i/steps,y=length*t
  for(let j=0;j<=slices;j++){
   const u=j*Math.PI*2/slices,crease=seed+t*65+2.1*Math.sin(u+t*11)+1.14*Math.sin(3*u-t*6)+.63*Math.sin(u*5+seed+14*t)
   const stiffness=.85+.23*Math.cos(u*2+seed)+.19*Math.sin(t*12+seed)
   const r=(radius*(1-t)+endRadius*t)*(.975+stiffness*(.053*Math.cos(crease)+.014*Math.sin(2.8*crease))+.042*Math.sin(2*u+4*t)+.02*Math.sin(7*u+6*t))
   // Oclusión dentro de los pliegues y junto al aro de cada junta.
   const valley=.5-.5*Math.cos(crease)
   const seam=Math.abs(Math.sin(u+.15*Math.sin(t*6.+seed)))
   const edge=Math.min(t,1-t)
   const ao=.99-.29*valley*valley-.28*Math.exp(-edge*21)-.16*Math.exp(-seam*23)
   shade.push(ao,ao+.012*valley,ao+.038*valley)
   const radiusAtSeam=r+.0021*Math.exp(-seam*18)
   verts.push(radiusAtSeam*Math.cos(u),y,radiusAtSeam*Math.sin(u));uv.push(2*j/slices,3*t)
   if(i&&j){
    const p=verts.length/3-1
    idx.push(p-slices-2,p-1,p,p,p-slices-1,p-slices-2)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
 geo.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 // Unir normales en la costura del cilindro para que no haya un corte de luz.
 const n=geo.attributes.normal
 const start=v(),end=v()
 for(let i=0;i<=steps;i++){
  const a=i*(slices+1),b=a+slices
  start.fromBufferAttribute(n,a).add(end.fromBufferAttribute(n,b)).normalize()
  n.setXYZ(a,start.x,start.y,start.z);n.setXYZ(b,start.x,start.y,start.z)
 }
 add(g,geo,folded)
 return g
}
export function exterior(){
 const model=explorer(),outer=group(model)
 ellipsoid(outer,twill,0,-.71,.012,.216,.155,.17)
 for(let s of [-1,1]){
  const {elbow,shoulder,cuff}=makeHand(model,s,true)
  bellows(outer,elbow,cuff,.081,.069,6*s)
  ellipsoid(outer,twill,...cuff.toArray(),.067,.067,.067)
  const upper=bellows(outer,shoulder,elbow,.103,.083,8*s)
  if(s>0){
   const insignia=group(outer,.227,-.292,-.124)
   insignia.rotation.y=-.35
   missionPatch(insignia,0,0,-.005,.047)
  }
  rod(upper,stripe,[0,.111,0],[0,.154,0],.111,48,.11)
  // Dobladillo y presillas del brazalete de identificación.
  for(const y of [.115,.150])rod(upper,dark,[0,y,0],[0,y+.0017,0],.1114,48)
  for(let j=0;j<12;j++){
   const u=j*Math.PI/6
   const tack=box(upper,gasket,.1113*Math.sin(u),.117,.1113*Math.cos(u),.009,.004,.0016)
   tack.rotation.y=u
  }
  for(const y of [.106,.154])rod(upper,gasket,[0,y,0],[0,y+.006,0],.111,36)
  ellipsoid(outer,twill,...elbow.toArray(),.085,.086,.083)
  const hip=v(.11*s,-.705,.046),knee=v(.185*s,s>0?-1.122:-1.06,s>0?-.097:-.218)
  const boot=v(.21*s,s>0?-1.528:-1.45,s>0?.09:.04)
  const thigh=bellows(outer,hip,knee,.112,.105,7*s)
  box(thigh,twill,0,.2,-.096,.142,.176,.041,.015)
  box(thigh,shell,0,.126,-.112,.151,.063,.029,.011)
  ellipsoid(outer,steel,...knee.toArray(),.103,.103,.106)
  const lower=bellows(outer,knee,boot,.108,.081,4*s)
  rod(lower,stripe,[0,.087,0],[0,.124,0],.111,32)
  box(outer,twill,boot.x,boot.y,boot.z-.033,.192,.162,.285,.054)
  box(outer,steel,boot.x,boot.y-.072,boot.z-.034,.198,.055,.291,.018)
  for(let j=-4;j<=4;j++)box(outer,black,boot.x,boot.y-.101,boot.z-.034+.029*j,.18,.012,.013)
 }
 tube(outer,twill,[v(-.149,-.565,-.183),v(-.232,-.549,-.241),v(-.28,-.58,-.104),v(-.263,-.55,.14),v(-.18,-.63,.29)],.018)
 tube(outer,steel,[v(-.206,-.411,-.112),v(-.23,-.46,-.116),v(-.229,-.493,-.067),v(-.2,-.512,-.094)],.007)
 // Safety tether leads back toward the station, behind the observer.
 tube(outer,shell,[v(-.23,-.477,-.113),v(-.27,-.77,-.23),v(-.72,-.861,-.426),v(-1.6,-.78,-.7),v(-2.1,-.68,-2),v(-2.7,-.6,-6)],.007)
 batch(outer)
 model.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
 return model
}
