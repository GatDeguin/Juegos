import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {workshop} from './shelter.js'

const lacquer=0x00bc69,edge=0x4affaa,forest=0x006644,foam=0x0a1e26
const iron=0x445964,alloy=0xb9cec8,seal=0x101e24
const paint=0,metal=1,rubber=2,sides=[-1,1]
const pinY=-.218,pinZ=-.017

// El frontal de la caja coincide con el plano de impacto del juego, Z=0.
// En el tren la guía nace del piso. En el archivo cuelga del techo.
function cabinet(q,height,ceiling){
 const {block,disc,slab,finish}=workshop(q)
 const rise=height-.27
 if(ceiling){
  const top=ceiling-height
  block(0,top,.48,.087,-.007,.198,seal,rubber,.01)
  block(0,top-.056,.36,.114,-.026,.165,iron,metal,.016)
  for(const a of sides){
   block(a*.097,top-.131,.046,top-.394,-.072,.062,alloy,metal,.008)
   block(a*.097,.416,.094,.164,-.049,.114,seal,rubber,.016)
   disc(a*.097,.339,.023,-.044,.021,alloy,metal,8)
  }
  block(0,.309,.376,.058,-.04,.132,iron,metal,.009)
 }else if(rise>0){
  block(0,-.258,.146,rise+.012,-.061,.119,iron,metal,.008)
  block(0,-.265,.087,rise+.004,-.055,.014,seal,rubber)
  for(const a of sides)block(a*.057,-.26,.011,rise+.002,-.056,.012,alloy,metal)
  block(0,.047-height,.419,.047,-.011,.189,seal,rubber,.013)
  block(0,.065-height,.384,.04,-.019,.174,iron,metal,.01)
  block(0,-.242,.279,.087,-.048,.137,iron,metal,.019)
  for(const a of sides){
   slab([[a*.052,.048-height],[a*.152,.048-height],[a*.061,Math.min(-.27,.164-height)]],
    -.033,.129,iron,metal)
   disc(a*.099,-.303,.013,-.04,.012,alloy,metal,6)
  }
 }

 // Fondo, juntas y cuna de goma vacía visibles desde que cede el cierre.
 block(0,.27,.69,.54,-.164,.036,forest,paint,.041,.009)
 block(0,.218,.59,.436,-.144,.024,foam,rubber,.025)
 for(const a of sides){
  block(a*.319,.24,.052,.48,-.033,.141,lacquer,paint,.009,.007)
  block(a*.301,.214,.018,.428,-.029,.037,seal,rubber,.004)
  block(0,a*.244+.026,.639,.052,-.033,.136,forest,paint,.009)
  block(0,a*.232+.007,.481,.014,-.03,.012,edge,paint,.004)
  for(const b of sides){
   const x=a*.309,y=b*.234
   block(x,y+.035,.072,.07,-.018,.164,iron,metal,.018)
   disc(x,y,.018,-.013,.013,foam,rubber,12)
   disc(x,y,.012,-.008,.011,alloy,metal,6)
   if(q)disc(x,y,.005,-.007,.003,seal,rubber,6)
  }
  block(a*.252,.187,.056,.374,-.074,.078,iron,metal,.013)
  for(let j=-1;j<=1;j++)block(a*.252,.135*j+.027,.034,.054,-.071,.011,seal,rubber,.008)
  block(a*.119,.146,.178,.292,-.119,.031,iron,metal,.018)
  block(a*.119,.126,.154,.252,-.114,.014,seal,rubber,.017)
  for(const b of sides)block(a*.119,b*.106+.009,.113,.018,-.103,.021,alloy,metal,.004)
  block(a*.156,pinY+.013,.109,.049,-.012,.058,iron,metal,.008)
 }
 return finish()
}

function hatch(q){
 const {block,disc,slab,finish}=workshop(q)
 block(0,.215,.576,.429,-.028,.033,forest,paint,.028,.009)
 block(0,.206,.563,.41,-.017,.021,lacquer,paint,.021,.008)
 for(const a of sides){
  block(a*.256,.161,.036,.322,-.011,.014,forest,paint,.008)
  for(let j=-2;j<=2;j++)block(a*.256,j*.055+.009,.019,.018,-.008,.008,edge,paint,.004)
  block(a*.156,pinY+.012,.082,.023,-.005,.025,iron,paint,.006)
  disc(a*.156,pinY,.006,-.004,.004,alloy,paint,8)
  if(q)for(const b of sides){
   const x=a*.212,y=b*.146
   slab([[x,y],[x+a*.015,y],[x+a*.015,y+b*.037],[x-a*.031,y+b*.037],
     [x-a*.031,y+b*.024],[x,y+b*.024]],-.014,.006,edge,paint,.001)
  }
 }
 // Una sola incrustación luminosa. El resto de la puerta recibe la luz
 // de la escena y conserva el contraste al apagar los pilotos.
 const r=.154,d=.055
 slab([[-d,r],[d,r],[d,d],[r,d],[r,-d],[d,-d],[d,-r],[-d,-r],
  [-d,-d],[-r,-d],[-r,d],[-d,d]],-.004,.016,0xf4fff9,metal,.003)
 const panel=finish()
 const [face,cross]=panel.root.children
 face.material.emissive.setHex(0x003a19)
 cross.material.emissive.setHex(0xcdfff9)
 cross.material.metalness=.11
 return panel
}

// Fleje superior, pasador y sello de inspección. Al soltarse conservan
// sus posiciones de montaje y giran en torno a sus propios centros.
const latch=[
 [0,.226,-.01,.156,.079,.02,0x24373e],
 [0,.223,-.004,.116,.052,.008,0xe9b857],
 [0,.221,-.002,.067,.019,.004,0x12232a],
 [-.063,.248,-.005,.014,.022,.008,0xd4d7cb],
 [.063,.248,-.005,.014,.022,.008,0xd4d7cb]
]

export function firstAid(scene,g){
 if(!g.kit)return {root:null,update(){},dispose(){}}
 const {x,y,z}=g.kit,q=g.prefs?.quality??1
 const root=new T.Group(),hinge=new T.Group()
 root.name='Botiquín · estación de emergencia'
 root.position.set(x,y,z)
 const ceiling=g.sector?.index===28?6.964:0
 const frame=cabinet(q,y,ceiling),door=hatch(q)
 // Mantener el anclaje fijo al retirar la estación del carril de tiro.
 const sliders=frame.root.children.map(mesh=>{
   const pos=mesh.geometry.attributes.position,top=[]
   for(let i=0;i<pos.count;i++)if(ceiling?pos.getY(i)<.48:pos.getY(i)>-.36)top.push(i,pos.getY(i))
   return {pos,top}
 })
 hinge.position.set(0,pinY,pinZ)
 door.root.position.set(0,-pinY,-pinZ)
 hinge.add(door.root)
 root.add(frame.root,hinge)
 const chips=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.13),
  new T.MeshStandardMaterial({roughness:.42,metalness:.53}),latch.length)
 chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
 chips.frustumCulled=false
 const pose=new T.Object3D()
 for(const [i,p] of latch.entries())chips.setColorAt(i,new T.Color(p[6]))
 root.add(chips)
 root.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=q===2}})
 scene.add(root)

 let previous=-2,offset=0
 function update(game){
  const kit=game.kit
  root.visible=!!kit
  if(!kit)return
  const age=kit.broken?(game.reduced?2:Math.min(2,kit.age||0)):-1
  if(age===previous)return
  const broken=age>=0
  if(broken!==(previous>=0)){
   const [face,cross]=door.root.children
   face.material.emissiveIntensity=broken?0:1
   cross.material.emissiveIntensity=broken?0:1
  }
  previous=age
  // La bisagra no abandona el bastidor. El tope limita la apertura en
  // estaciones bajas. Dos rebotes amortiguados antes de quedar colgando.
  const stop=Math.acos(T.MathUtils.clamp((.263-y)/.434,-.89,0))
  const swing=T.MathUtils.smoothstep(age,.019,.34)
  const t=Math.max(0,age-.34)
  hinge.rotation.x=stop*swing-.32*Math.abs(Math.sin(15*t))*Math.exp(-5.2*t)
  const slide=ceiling?-2.45*T.MathUtils.smoothstep(age,.29,1.51):Math.max(0,y-.726)*T.MathUtils.smoothstep(age,.48,1.23)
  if(slide!==offset){
   offset=slide
   hinge.position.y=pinY-offset
   for(const {pos,top} of sliders){
    for(let j=0;j<top.length;j+=2)pos.setY(top[j],top[j+1]-offset)
    pos.needsUpdate=true
   }
  }
  for(const [i,[a,b,c,w,h,d]] of latch.entries()){
   pose.scale.set(w,h,d)
   pose.position.set(a,b,c)
   pose.rotation.set(0,0,0,'YXZ')
   if(broken){
    const side=i%2?1:-1,vy=.64+i*.161
    const radius=.5*Math.hypot(w,h,d)
    const fall=(vy+Math.sqrt(vy*vy+19.62*(y+b-radius)))/9.81
    const u=Math.min(age,fall),bounce=Math.max(0,age-fall)
    const travel=u+.065*(1-Math.exp(-bounce*6.8))
    pose.position.x+=side*(.54+i*.17)*travel
    pose.position.z+=(1.41+i*.116)*travel
    pose.rotation.set((8.4+i*1.3)*u,side*3.21*u,(i-2)*2.45*u)
    if(age<fall)pose.position.y+=vy*u-4.905*u*u
    else{
     const k=T.MathUtils.smoothstep(bounce,0,.24)
     pose.rotation.x+=(Math.round((pose.rotation.x-Math.PI/2)/Math.PI)*Math.PI+Math.PI/2-pose.rotation.x)*k
     pose.rotation.z*=1-k
     pose.position.y=-y+radius*(1-k)+d*.5*k+.067*Math.abs(Math.sin(17*bounce))*Math.exp(-7*bounce)
    }
   }
   pose.updateMatrix()
   if(broken){
    // Durante el giro de reposo una esquina aún puede tocar el piso.
    const e=pose.matrix.elements
    const halfY=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))*.5
    e[13]=Math.max(e[13],halfY-y+.0001)
   }
   chips.setMatrixAt(i,pose.matrix)
  }
  chips.instanceMatrix.needsUpdate=true
 }
 update(g)
 return {root,update,dispose(){
  root.removeFromParent()
  frame.dispose();door.dispose()
  chips.geometry.dispose();chips.material.dispose();chips.dispose()
 }}
}
