import * as T from 'three'
import {boxer} from './boxer.js'
import {hide,leatherAO,leatherNormal} from './hide.js'
import {ringWorld} from './vision/ring.mjs'

const v=(...a)=>new T.Vector3(...a)
const world=p=>v(...ringWorld(p))
const tau=2*Math.PI
function texture(draw){
  const c=document.createElement('canvas')
  c.width=c.height=512
  let seed=417
  draw(c.getContext('2d'),()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
function mesh(parent,g,m,name){
  const obj=new T.Mesh(g,m)
  obj.name=name;obj.castShadow=obj.receiveShadow=true
  parent.add(obj)
  return obj
}

function jersey(c,random){
  // Bind the printed marks to the cloth, including the collar and sleeve hems.
  c.fillStyle='#16383d';c.fillRect(0,0,512,512)
  for(const side of [-1,1]){
    c.save()
    c.translate(256,0);c.scale(side,1)
    c.fillStyle='#10242f'
    c.beginPath();c.moveTo(82,0);c.lineTo(145,162);c.lineTo(235,239);c.lineTo(265,0);c.fill()
    c.strokeStyle='#d4984c';c.lineWidth=3;c.stroke()
    c.strokeStyle='#425353';c.lineWidth=1;c.setLineDash([2,1]);c.stroke()
    c.restore()
  }
  c.fillStyle='#f6dfad';c.textAlign='center'
  c.font='italic 900 18px Arial';c.fillText('PULSO',196,172,63)
  c.fillStyle='#e5a258';c.fillRect(166,177,59,3)
  c.fillStyle='#0e2428';c.fillRect(280,157,63,24)
  c.strokeStyle='#718383';c.lineWidth=1;c.strokeRect(280,157,63,24)
  c.fillStyle='#efe9cd';c.font='bold 14px Arial';c.fillText('SOSA',311,174,55)
  for(let i=0;i<9000;i++){
    c.fillStyle=random()<.5?'#bdd4c012':'#020c161e'
    c.fillRect(random()*512,random()*512,1,2)
  }
  for(let y=0;y<512;y+=2){c.fillStyle='#7ca3950c';c.fillRect(0,y,512,1)}
  c.globalCompositeOperation='destination-out'
  c.beginPath();c.ellipse(256,15,63,104,0,0,tau);c.fillStyle='#000';c.fill()
  c.globalCompositeOperation='source-over'
  c.lineWidth=11;c.strokeStyle='#0b2026';c.stroke()
  c.lineWidth=2;c.strokeStyle='#b7965e';c.stroke()
  for(const side of [-1,1]){
    c.save();c.translate(256,0);c.scale(side,1)
    // The hem crosses the entire upper arm, perpendicular to the
    // humerus in bind pose. Nothing closes back over the elbow.
    c.beginPath();c.moveTo(274,117);c.lineTo(127,285);c.lineTo(127,395)
    c.lineTo(151,520);c.lineTo(274,520);c.closePath()
    c.globalCompositeOperation='destination-out';c.fill()
    c.globalCompositeOperation='source-over'
    c.strokeStyle='#ba884e';c.lineWidth=8;c.stroke()
    c.restore()
  }
}

function dress(coach,rays){
  const {body,root}=coach
  // The trainer has a separate skeleton and materials. Do not recolour the
  // league portraits, the live opponent, or Vega's POV equipment.
  root.getObjectByName('crop1').visible=false
  const hair=root.getObjectByName('crop4')
  hair.visible=true
  hair.material.color.set(0xbab6af)
  hair.getObjectByName('Mechones').material.color.set(0x969793).multiplyScalar(38)
  root.getObjectByName('Protector bucal').visible=false
  // Only the local kit's club-colour cloth is dyed. Leave the embroidered
  // waistband, piping, boot soles and laces with their original pigments.
  const source=new T.Color(0x20678b),cloth=new T.Color(0x193238),boot=new T.Color(0x663627)
  root.traverse(part=>{
    if(!['Satin','Cintura','Bota'].includes(part.name))return
    const color=part.geometry.attributes.color,dye=part.name==='Bota'?boot:cloth
    for(let i=0;i<color.count;i++){
      const r=color.getX(i),g=color.getY(i),b=color.getZ(i)
      const k=b/source.b
      if(Math.abs(r-source.r*k)+Math.abs(g-source.g*k)>.0001)continue
      color.setXYZ(i,k*dye.r,k*dye.g,k*dye.b)
    }
    color.needsUpdate=true
  })
  const a=body.geometry.attributes
  const geo=new T.BufferGeometry()
  const uv=[],pos=[],norm=[],index=[],p=v(),n=v()
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<a.position.count;i++){
    p.fromBufferAttribute(a.position,i)
    n.fromBufferAttribute(a.normal,i).normalize()
    const x=p.x/.159,y=p.y/.159,z=p.z/.159
    const waist=Math.exp(-((y-3.4)**2)/1.5)
    const fold=(.48+waist)*(.0047*Math.sin(9*y+2*Math.cos(x*3))+.0029*Math.sin(15*x+6*y))
    const slack=.009+.019*waist
    p.addScaledVector(n,slack+fold)
    // Cloth bridges the line below the pecs. It does not reproduce the
    // centre crease or the hard lower edge of each muscle in its normals.
    const bridge=smooth(z,.38,1.05)*(1-smooth(Math.abs(x),1.1,1.57))*
      smooth(y,3.25,4.13)*(1-smooth(y,5.12,5.86))
    if(bridge){
      const envelope=.283-.023*x*x-.035*(y-4.81)**2
      p.z+=bridge*Math.max(0,envelope+fold-p.z)
      n.lerp(v(.31*x,.47*(y-4.78),1).normalize(),.93*bridge).normalize()
    }
    pos.push(p.x,p.y,p.z)
    norm.push(n.x,n.y,n.z)
    // The projected sleeve seam must meet on the back of the arm too.
    const back=z<0?(1-smooth(Math.abs(x),1.2,1.65))*.21:0
    uv.push(.5+x/7,(y-1.6)/5.4-back)
  }
  const ids=body.geometry.index.array
  for(let i=0;i<ids.length;i+=3){
    const j=ids[i],k=ids[i+1],l=ids[i+2]
    if([j,k,l].every(o=>a.position.getY(o)<1.09&&Math.abs(a.position.getX(o))<.53))
      index.push(j,k,l)
  }
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  for(const key of ['skinIndex','skinWeight'])geo.setAttribute(key,a[key])
  const mat=new T.MeshStandardMaterial({map:texture(jersey),roughness:.91,alphaTest:.5,side:T.DoubleSide})
  const shirt=new T.SkinnedMesh(geo,mat)
  shirt.name='Camiseta de Beto';shirt.castShadow=shirt.receiveShadow=true
  shirt.bind(body.skeleton,body.bindMatrix)
  root.add(shirt);rays.receive(mat)
}

function print(c,random){
  const stain=c.createRadialGradient(250,236,14,256,256,248)
  stain.addColorStop(0,'#67443a');stain.addColorStop(.44,'#462926')
  stain.addColorStop(.79,'#281a20');stain.addColorStop(1,'#8a5341')
  c.fillStyle=stain;c.fillRect(0,0,512,512)
  for(const [r,width,tint] of [[220,3,'#e9bb78'],[207,2,'#da9961'],[116,17,'#c98136'],
    [99,3,'#e4b572'],[68,6,'#f2dfb2']]){
    c.setLineDash(r>215?[6,5]:[])
    c.beginPath();c.arc(256,256,r,0,tau);c.strokeStyle=tint;c.lineWidth=width;c.stroke()
  }
  c.beginPath();c.arc(256,256,52,0,tau);c.fillStyle='#f3dda8';c.fill()
  c.fillStyle='#eab56f';c.font='italic 900 29px Arial';c.textAlign='center';c.fillText('PULSO',256,112,124)
  // Scuffs collect at the striking mark. Keep the flank less abraded.
  for(let i=0;i<5500;i++){
    const a=random()*tau,r=random()**1.65*235
    const x=256+Math.sin(a)*r,y=256+Math.cos(a)*r
    c.strokeStyle=random()<.54?'#2a100c66':'#ebc89540'
    c.lineWidth=.35+random()*1.4
    c.beginPath();c.moveTo(x,y);c.lineTo(x+2+random()*5,y+random()*6-4);c.stroke()
  }
}

const width=s=>1+s*(.168-.052*s*s)
const outline=(a,r,z)=>[.149*r*width(Math.sin(a))*Math.cos(a),.193*r*Math.sin(a),z]
const profile=r=>.003*Math.sin(r*Math.PI)-.014*r**6
function dent(x,y,load,u,v){
  const rim=Math.max(0,1-(x/.146)**4-(y/.186)**4)
  return load*Math.exp(-((x-u)**2+(y-v)**2)/.0055)*rim
}

// The first-person glove and the full rig have different leather spans.
// After both rigs have posed, find the deepest knuckle against the actual
// curved print. Only the trainer's padded backing yields, never Vega's arm,
// the collision capsule, or the impact that was already scored.
function seatPad(group,hand,h,age,u,v){
  if(!hand||age<0||age>15)return
  group.updateWorldMatrix(true,false)
  hand.updateWorldMatrix(true,true)
  const inv=group.matrixWorld.clone().invert(),local=new T.Matrix4(),p=group.position.clone()
  let gap=.16
  for(const name of ['Cuero','Pulgar']){
    const m=hand.getObjectByName(name)
    if(!m)continue
    const pos=m.geometry.attributes.position
    local.multiplyMatrices(inv,m.matrixWorld)
    for(let j=0;j<pos.count;j++){
      p.fromBufferAttribute(pos,j).applyMatrix4(local)
      if(p.z>gap+.004||p.z<-.12)continue
      const x=p.x/.149,y=p.y/.193
      let r=Math.sqrt(x*x+y*y)
      if(r>1.13)continue
      for(let i=0;i<2;i++){
        const w=width(y/(r||1))
        r=Math.sqrt(x*x/(w*w)+y*y)
      }
      if(r>.95)continue
      gap=Math.min(gap,p.z-profile(r)+dent(p.x,p.y,h.compression*1.58,u,v))
    }
  }
  // During a repeated camera sample, pay out only the recoil already
  // under way. Release any attraction early, then protect the near edge
  // against a sliding knuckle while the rest of the hand clears it.
  const release=h.repeated?Math.min(.109,.032+1.58*h.recoil[2]):.039
  const fade=(value,a,b)=>1-T.MathUtils.smoothstep(value,a,b)
  const grip=gap>0?fade(gap,release,release+.044)*(h.repeated?1:fade(age,1,5)):1
  const distance=T.MathUtils.clamp(gap+.002,-.064,release)*grip*fade(age,12,16)
  if(!distance)return
  group.translateZ(distance)
  group.updateWorldMatrix(false,true)
  return true
}
function shell(rows,front){
  const xyz=[],uv=[],indices=[],n=56
  for(let j=0;j<rows.length;j++){
    const [r,z]=rows[j]
    for(let i=0;i<=n;i++){
      const a=tau*i/n
      xyz.push(...outline(a,r,z))
      if(front)uv.push(.5+.5*r*Math.cos(a),.5+.5*r*Math.sin(a))
      else uv.push(2*i/n,j/(rows.length-1))
      if(j&&i){
        const k=j*(n+1)+i,l=k-n-1
        indices.push(l-1,k-1,k,l-1,k,l)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

function equipment(coach,rays){
  const rough=hide(3.8),normal=leatherNormal(3.8),ao=leatherAO(3.8)
  const leather={roughnessMap:rough,normalMap:normal,aoMap:ao,normalScale:new T.Vector2(.42,.42)}
  const printMap=texture(print)
  const flank=new T.MeshStandardMaterial({...leather,color:0x252532,roughness:.56})
  const seam=new T.MeshStandardMaterial({...leather,color:0x985330,roughness:.67})
  const back=shell([[.94,-.012],[.99,-.019],[1,-.033],[.991,-.055],[.99,-.083],
    [.953,-.097],[.81,-.109],[.44,-.111],[0,-.11]])
  const edge=new T.CatmullRomCurve3(Array.from({length:56},(_,i)=>v(...outline(i*tau/56,.962,-.014))),true)
  const pipe=new T.TubeGeometry(edge,56,.005,6,true)
  const sphere=new T.SphereGeometry(1,24,16)
  const disk=shell(Array.from({length:19},(_,i)=>{
    const r=.95*i/18
    return [r,profile(r)]
  }),true)
  const up=v(0,1,0)
  return [0,1].map(i=>{
    coach.contacts[2+i].visible=false
    const group=new T.Group()
    group.name=i?'Manopla derecha':'Manopla izquierda'
    coach.root.add(group)
    const mat=new T.MeshStandardMaterial({...leather,map:printMap,roughness:.56})
    const face=mesh(group,disk.clone(),mat,'Blanco')
    const pos=face.geometry.attributes.position,rest=pos.array.slice()
    mesh(group,back,flank,'Lomo')
    mesh(group,pipe,seam,'Ribete')
    const palm=mesh(coach.root,sphere,flank,'Correa')
    for(const m of [mat,flank,seam])rays.receive(m,true)
    let previous=0,u=0,w=0
    const n=v(),backPoint=v(),drive=v()
    function strap(){
      const wrist=coach.wrists[i]
      backPoint.copy(group.position).addScaledVector(n,-.115)
      drive.subVectors(backPoint,wrist)
      palm.scale.set(.079,drive.length()*.5+.05,.069)
      palm.position.lerpVectors(wrist,backPoint,.5)
      palm.quaternion.setFromUnitVectors(up,drive.normalize())
    }
    const update=h=>{
      n.set(h.normal[0],h.normal[1],-h.normal[2]).normalize()
      const x=v().crossVectors(up,n).normalize(),y=v().crossVectors(n,x)
      group.position.copy(world(h.face))
      group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,n))
      strap()
      mat.color.setScalar(.39+.61*h.ready)
      mat.roughness=.69-.18*h.ready
      const load=h.compression*1.58
      if(load!==previous){
        previous=load
        // A restart during the catch reuses this mesh with fresh hands.
        const [a,b,c]=h.hit?.offset||[0,0,0],local=v(1.58*a,1.48*b,-1.58*c)
        u=local.dot(x);w=local.dot(y)
        for(let j=0;j<pos.count;j++){
          pos.setZ(j,rest[j*3+2]-dent(rest[j*3],rest[j*3+1],load,u,w))
        }
        pos.needsUpdate=true
        face.geometry.computeVertexNormals()
      }
      if(rays.enabled){
        const center=group.position.clone().addScaledVector(n,-.059)
        rays.add(center.clone().addScaledVector(y,-.07),center.addScaledVector(y,.07),.105,2)
      }
    }
    update.seat=(hand,h,age)=>{if(seatPad(group,hand,h,age,u,w))strap()}
    return update
  })
}

export function crearManoplas(w,rays){
  let coach,pads,m,dressed=false
  const f={frame:0,state:'fight',enemy:{hp:1,maxHp:1,stamina:94,action:'idle'},opts:{rival:12},duel:{lead:-1}}
  const steps=[{side:-1,x:-.179,z:1.04,lift:0},{side:1,x:.177,z:1.311,lift:0}]
  const update=(bag,reduced,quality,dt)=>{
    m=bag?.circuit?.kind==='pads'&&bag.circuit.equipment
    if(!m){if(coach)coach.root.visible=false;return}
    if(!coach){
      // Separate from both fighters used by the ring and its replay.
      coach=boxer(w.scene,false,{
        get enabled(){return rays.enabled},
        receive:(...args)=>rays.receive(...args),local:(...args)=>rays.local(...args),mitt(){}
      })
      coach.root.name='Beto Sosa · esquina'
      pads=equipment(coach,rays)
    }
    f.frame=m.frame
    const [l,r]=m.hands,t=f.frame/60
    const lead=r.ready-l.ready
    const load=l.recoil[2]+r.recoil[2]
    const breath=reduced?0:Math.sin(3.41*t)*.009
    // Clear the punching lane with the hips and chest first. Keep the
    // face beside the presented pad so Beto can watch the return hand.
    const sway=-.071*lead+(reduced?0:.009*Math.sin(1.87*t))
    const dip=.084*Math.max(0,(1.49-l.center[1])*l.ready,(1.49-r.center[1])*r.ready)
    const stance={
      hip:[sway*.61,.978-dip,1.175+.18*load],steps,
      chest:[sway,1.454+breath-dip,1.137+.52*load],
      head:[sway-.046*lead,1.662+breath-dip,1.088+.6*load],
      yaw:-.162*lead+.73*(r.recoil[2]-l.recoil[2]),face:[.035,.099*lead,breath],
      speech:.22*Math.max(0,Math.sin(t*3.41)),fold:.037+.21*load,
      arms:m.hands.map((h,i)=>({fist:h.center,flare:.12,
        elbow:[(i?1:-1)*.27,h.center[1]-.228,.994],brace:.6}))
    }
    coach.pose(stance,f,0,reduced,{head:[0,1.68,0],chest:[0,1.47,0]})
    if(!dressed){dress(coach,rays);dressed=true}
    for(let i=0;i<2;i++)pads[i](m.hands[i])
  }
  update.seat=gloves=>{
    if(!m||!gloves)return
    for(let i=0;i<2;i++){
      const h=m.hands[i]
      if(h.hit)pads[i].seat(gloves[h.hit.side<0?0:1],h,m.frame-h.hit.frame)
    }
  }
  return update
}
