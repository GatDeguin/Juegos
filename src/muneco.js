import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ringWorld} from './vision/ring.mjs'
import {leatherLoad} from './vision/bag-mechanics.mjs'

// Three padded regions, shaped in the same metres as the contact capsules.
// Keep the ballast on the gym floor. Only the flexible post and shell tilt.
export function trainingDummy(group,scene,leatherNormal){
 const body=new T.Group(),base=new T.Group()
 body.name='Muñeco · Pulso'
 base.name='Base · Pulso'
 group.add(body);scene.add(base)
 const bins=new Map()
 const part=(mat,geometry,x,y,z,roll=0)=>{
  if(!bins.has(mat))bins.set(mat,[])
  bins.get(mat).push(geometry.rotateZ(roll).translate(x,y,z))
 }
 const rubber=new T.MeshStandardMaterial({color:0x201d25,roughness:.81})
 const shell=new T.MeshStandardMaterial({color:0x553033,roughness:.58,normalMap:leatherNormal,normalScale:new T.Vector2(.32,.32)})
 const piping=new T.MeshStandardMaterial({color:0xd59154,roughness:.49})
 const cap=new T.MeshStandardMaterial({color:0x292535,roughness:.56})
 const stripe=new T.MeshStandardMaterial({color:0xe2c7a7,roughness:.65})
 const disc=[0,1].map(()=>new T.MeshStandardMaterial({color:0xb32d24,roughness:.62,emissive:0xe05220}))
 function flush(parent){
  for(const [material,chunks] of bins){
   const g=mergeGeometries(chunks.map(o=>o.index?o.toNonIndexed():o))
   const mesh=new T.Mesh(g,material)
   mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh)
   chunks.forEach(o=>o.dispose())
  }
  bins.clear()
 }
 const tube=(m,y,r,h,rt=r)=>part(m,new T.CylinderGeometry(rt,r,h,48),0,y,0)
 const ball=(m,x,y,z,a,b,c,roll=0)=>part(m,new T.SphereGeometry(1,36,22).scale(a,b,c),x,y,z,roll)
 const line=(m,path,r)=>part(m,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v))),18,r,7),0,0,0)
 const hoop=(m,x,y,z,r,w)=>part(m,new T.TorusGeometry(r,w,8,48),x,y,z)
 tube(rubber,.072,.489,.142,.463)
 tube(cap,.207,.469,.143,.388)
 tube(piping,.149,.469,.008)
 tube(rubber,.321,.201,.081,.156)
 for(let i=0;i<8;i++)tube(i===5?piping:rubber,.37+i*.0086,.132,.007,.125)
 flush(base)
 tube(rubber,-.592,.067,.281,.102)
 for(let i=0;i<8;i++)tube(cap,-.68+i*.022,.086+i*.003,.013)
 tube(piping,-.481,.111,.017)
 tube(rubber,-.439,.115,.078,.139)
 // A shaped wrap around the trunk rather than a cylindrical striking surface.
 const levels=[[-.45,.101,.093],[-.404,.14,.119],[-.312,.153,.142],[-.201,.16,.157],[-.119,.193,.159],[-.034,.234,.159],[.032,.26,.142],[.074,.237,.124],[.109,.151,.091],[.13,.096,.079]]
 const trunk=new T.LatheGeometry(levels.map(([y,x])=>new T.Vector2(x,y)),64)
 const a=trunk.attributes.position
 for(let i=0;i<a.count;i++){const [,w,d]=levels[i%levels.length];a.setZ(i,a.getZ(i)*d/w)}
 trunk.computeVertexNormals();part(shell,trunk,0,0,0)
 tube(rubber,.148,.101,.123,.091)
 for(const s of [-1,1]){
  ball(cap,s*.166,.015,0,.103,.099,.113,-s*.27)
  ball(shell,s*.093,-.026,.113,.117,.074,.048,-s*.15)
  line(piping,[[s*.09,.106,.069],[s*.164,.07,.098],[s*.218,.018,.102],[s*.181,-.072,.098],[s*.134,-.17,.09],[s*.11,-.33,.1]],.003)
  for(let i=0;i<4;i++)ball(rubber,s*(.136-.01*i),-.121-i*.049,.089,.035,.023,.029,s*.39)
 }
 for(const y of [-.341,-.38])tube(rubber,y,.157,.024)
 tube(stripe,-.363,.155,.007)
 ball(shell,0,.248,0,.13,.163,.13)
 ball(cap,0,.288,-.017,.135,.127,.128)
 for(const s of [-1,1]){
  ball(rubber,s*.12,.233,-.005,.022,.063,.055)
  ball(shell,s*.126,.233,.001,.02,.047,.042)
  ball(cap,s*.087,.249,.089,.033,.054,.02,s*.21)
  line(rubber,[[s*.109,.27,.075],[s*.101,.225,.089],[s*.065,.157,.091]],.006)
  line(stripe,[[s*.109,.305,.055],[s*.079,.323,.093],[s*.017,.327,.114]],.003)
  line(rubber,[[s*.126,.252,.041],[s*.108,.186,.063],[s*.078,.14,.078],[s*.024,.127,.09]],.009)
 }
 const chest=new T.Group()
 body.add(chest)
 for(const [i,y,z,r] of [[0,.229,.133,.065],[1,0,.154,.082]]){
  if(i===1)flush(body)
  ball(rubber,0,y,z-.017,r+.018,r+.017,.029)
  ball(disc[i],0,y,z,r,r,.018)
  hoop(stripe,0,y,z+.009,r*.91,.0031)
  hoop(piping,0,y,z+.017,r*.43,.0023)
  ball(stripe,0,y,z+.018,.006,.006,.001)
 }
 flush(chest)
 return model=>{
  body.visible=base.visible=!!model
  if(!model)return
  const [x,y,z]=ringWorld(model.anchor)
  base.position.set(x,0,z)
  body.rotation.y=model.twist
  const target=model.ribTarget
  chest.rotation.y=target?.angle||0
  chest.position.y=target?.height??-.174
  chest.scale.set(target?target.radius/.082:1,target?target.radius/.082:1,1)
  // Anchor the spring in world space, including on a lateral hit.
  const a=group.position,length=Math.hypot(a.x-x,a.y-y,a.z-z)
  body.scale.set(1.58,length/.73,1.58)
  for(let i=0;i<2;i++){
   const d=model.last
   const on=d&&!d.miss&&Number(!d.high)===i&&(!target||d.correct)
   disc[i].emissiveIntensity=(target&&i===1?.31:.047)+(on?.79*leatherLoad(model.frame-d.frame):0)
   disc[i].emissive.setHex(target&&i===1?0xffab25:0xe05220)
  }
 }
}
