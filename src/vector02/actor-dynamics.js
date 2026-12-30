import * as T from 'three'
import {splitPlate,openSocket} from './actor-fracture.js'

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const step=1/120, down=vec(0,-1,0)
const {clamp}=T.MathUtils

// Verificación final con los vértices de soporte reales. Las esferas
// del solver no representan puntas de cañón, alerones ni esquinas.
function support(group,held){
  const parts=[]
  group.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.parent===held||o.userData.severed)return
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    parts.push(o)
  })
  return ()=>{
    group.updateWorldMatrix(true,true)
    let min=Infinity
    for(const mesh of parts){
      const {min:lo,max:hi}=mesh.geometry.boundingBox
      const m=mesh.matrixWorld.elements
      const x=m[1],y=m[5],z=m[9],off=m[13]
      if(off+x*(x<0?hi.x:lo.x)+y*(y<0?hi.y:lo.y)+z*(z<0?hi.z:lo.z)>=min)continue
      const a=mesh.geometry.attributes.position.array
      for(let i=0;i<a.length;i+=3){
        const level=off+x*a[i]+y*a[i+1]+z*a[i+2]
        if(level<min)min=level
      }
    }
    return min
  }
}

// Transferir la pieza real a un eje por su centro de masa. El dueño de
// geometría y material sigue siendo el actor durante todo su ciclo de vida.
function release(root,obj,side,force,rest=false,shard=0,occluders){
  const hub=new T.Group(),box=new T.Box3()
  root.add(hub)
  obj.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  const m=new T.Matrix4(),b=new T.Box3()
  obj.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const geo=o.geometry
    if(!geo.boundingBox)geo.computeBoundingBox()
    m.multiplyMatrices(inverse,o.matrixWorld)
    box.union(b.copy(geo.boundingBox).applyMatrix4(m))
  })
  box.getCenter(hub.position)
  hub.attach(obj)
  if(occluders&&occluders.length<6){
    const extent=box.getSize(vec()).multiplyScalar(.5)
    const axis=extent.x>extent.y?(extent.x>extent.z?0:2):(extent.y>extent.z?1:2)
    const radius=.83*Math.max(extent.getComponent((axis+1)%3),extent.getComponent((axis+2)%3))
    if(radius>.029)occluders.push({hub,radius,tip:vec().setComponent(axis,extent.getComponent(axis)-radius)})
  }
  const ground=support(hub)
  const location=hub.position.clone().applyMatrix4(root.matrixWorld)
  const recenter=new T.Matrix4(),localRotation=new T.Quaternion(),prior=new T.Quaternion()
  root.getWorldQuaternion(prior)
  const velocity=vec(side*(.86+force),.82+force,.38+force*.77)
  if(obj.userData.ejectOutward){
    // El normal local del cassette sigue el rumbo del animal. Primero
    // liberar la guía hacia afuera, incluso si el disparo llega de costado.
    const normal=vec(0,0,1).transformDirection(obj.matrixWorld)
    velocity.copy(normal).multiplyScalar(1.51+force)
    velocity.y+=.83+force*.85
  }
  const spin=vec(7.6*side,-5.7,9.4*side)
  // El cañón blindado cae cerca del bastidor. La misma velocidad
  // angular que una chapa lo lanzaría por encima del otro brazo.
  if(obj.userData.heavy){spin.multiplyScalar(.31);velocity.set(side*1.43,.14,.38)}
  if(shard){
    velocity.x+=side*(shard===1?.54:-1.04)
    velocity.y+=shard===1?.19:-.27
    velocity.z-=shard*.44
    spin.multiplyScalar(shard===1?-1.4:1.71)
  }
  const turn=new T.Quaternion(),euler=new T.Euler()
  let time=0
  if(rest){
    location.x+=side*.28
    location.y+=.003-ground()
    time=2.2
  }
  return (dt,actor)=>{
    root.getWorldQuaternion(localRotation).invert()
    recenter.copy(root.matrixWorld).invert()
    for(let a=time>2.1?0:dt;a>0;a-=step){
      const h=Math.min(a,step)
      velocity.y-=9.81*h
      location.addScaledVector(velocity,h)
      prior.multiply(turn.setFromEuler(euler.set(spin.x*h,spin.y*h,spin.z*h)))
    }
    hub.quaternion.multiplyQuaternions(localRotation,prior)
    hub.position.copy(location).applyMatrix4(recenter)
    if(time>2.1)return
    time+=dt
    const height=ground()
    if(height<.003){
      // El mezclador lee un contacto por actor en el cuadro siguiente.
      // Si coinciden dos desprendimientos conservar el de mayor velocidad.
      if(-velocity.y>(actor.debrisCue?.velocity??.9)){
        actor.debrisCue={x:location.x,z:location.z,velocity:-velocity.y}
      }
      location.y+=.003-height
      hub.position.y+=.003-height
      velocity.y=Math.max(0,-velocity.y*.36-.065)
      velocity.x*=.71;velocity.z*=.71
      spin.multiplyScalar(.62)
    }
  }
}

// Restricciones de distancia en metros locales. El bastidor conserva
// forma por triangulación. Los pistones se pliegan al quedarse sin carga.
function collapse(rig,kind,impact,side){
  const {root,bones:{body,limbs}}=rig
  const big=kind==='boss',pup=kind==='hound',air=kind==='drone'
  const points=[],rods=[],drives=[],scratch=vec()
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  const at=(mesh,x=0,y=0,z=0)=>vec(x,y,z).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse)
  const hit=impact&&Number.isFinite(impact.x+impact.y+impact.z)?impact:at(body,0,.1,.23)
  function point(pos,radius,mass=1){
    const power=(big?.65:1)/(1+pos.distanceToSquared(hit)*(big?.88:4))
    const impulse=vec(side*(.19+power*.8),.13+power*.73,-.26-power*2.1)
    if(air)impulse.y-=1
    const node={p:pos,old:pos.clone().addScaledVector(impulse,-step),radius,w:1/mass}
    points.push(node);return node
  }
  function link(a,b,minimum=1){
    rods.push({a,b,len:a.p.distanceTo(b.p)*minimum,minimum})
  }
  const [w,h,d,r]=big?[1.06,.61,.58,.46]:air?[.32,.11,.27,.12]:pup?[.2,.106,.472,.135]:[.159,.246,.101,.134]
  const frame=[
    point(at(body,-w),r,3),point(at(body,w),r,3),point(at(body,0,h),r,3),
    point(at(body,0,-h),r,3),point(at(body,0,0,d),r,3),point(at(body,0,0,-d),r,3)
  ]
  for(let i=1;i<frame.length;i++)for(let j=0;j<i;j++)link(frame[i],frame[j])
  const X=vec(),Y=vec(),Z=vec(),basis=new T.Matrix4()
  function rotation(){
    X.subVectors(frame[1].p,frame[0].p).normalize()
    Y.subVectors(frame[2].p,frame[3].p)
    Z.crossVectors(X,Y).normalize()
    Y.crossVectors(Z,X)
    return basis.makeBasis(X,Y,Z)
  }
  const orientation=new T.Quaternion().setFromRotationMatrix(rotation()).invert()
  const midpoint=frame[0].p.clone().lerp(frame[1].p,.5)
  const chassis=new T.Group(),assembly=new T.Group()
  root.add(assembly);assembly.add(chassis);chassis.position.copy(midpoint)
  chassis.attach(body)
  function anchor(pos,radius){
    const pivot=point(pos,radius,2)
    for(const a of frame)link(a,pivot)
    return pivot
  }
  anchor(at(rig.bones.head),big?.51:pup?.15:.123)
  if(big){
    anchor(at(body,0,1.04,-.25),.152)
    for(const {tool} of rig.bones.tools)if(tool.visible)anchor(at(tool,0,0,.855),.171)
  }
  if(kind==='guard')anchor(at(body,0,.163,-.17),.049)
  const orientationDelta=new T.Quaternion(),q0=new T.Quaternion()
  function segment(mesh,left,right,len,tip){
    assembly.attach(mesh)
    const initial=mesh.quaternion.clone().invert()
    const tipQ=tip?.quaternion.clone()
    drives.push(()=>{
      scratch.subVectors(right.p,left.p)
      mesh.position.copy(left.p)
      mesh.scale.y=scratch.length()/len
      mesh.quaternion.setFromUnitVectors(down,scratch.normalize())
      if(tip){
        tip.position.copy(right.p)
        tip.quaternion.copy(q0.multiplyQuaternions(mesh.quaternion,initial)).multiply(tipQ)
      }
    })
  }
  function limb(a,b,tip,l1,l2,arm,sign){
    if(!a.visible)return
    const proximal=anchor(at(a),big?.18:.063)
    const knee=point(b.visible?at(b):at(a,0,-l1),big?.287:arm?.071:.084)
    if(!b.visible){
      link(proximal,knee)
      segment(a,proximal,knee,l1)
      return
    }
    const end=point(tip?at(tip):at(b,0,-l2),big?.29:pup?.056:arm?.071:.111)
    if(!arm)knee.old.z-=step*(big?.61:pup?-1.08:1.48)
    else knee.old.x-=step*sign*1.04
    link(proximal,knee);link(knee,end)
    // Topes mecánicos. Ni el tobillo ni la muñeca atraviesan la cadera.
    rods.push({a:proximal,b:end,len:(l1+l2)*.38,minimum:.38})
    rods.push({a:frame[3],b:end,len:big?.72:pup?.226:.248,minimum:.2})
    if(tip)assembly.attach(tip)
    segment(a,proximal,knee,l1)
    segment(b,knee,end,l2,tip)
  }
  if(!air)for(const l of limbs){
    if(pup)limb(l.upper,l.lower,l.pad,.417,.428,false,l.side)
    else{
      limb(l.thigh,l.shin,l.boot||l.foot,big?.93:.442,big?.93:.43,false,l.side)
      if(!big)limb(l.arm,l.fore,l.hand,.31,.285,true,l.side)
    }
  }
  function advance(floor){
    for(const {p,old} of points){
      scratch.subVectors(p,old).multiplyScalar(.993)
      old.copy(p);p.add(scratch);p.y-=9.81*step*step
    }
    for(let pass=0;pass<6;pass++){
      for(const {a,b,len,minimum} of rods){
        scratch.subVectors(b.p,a.p)
        const d=scratch.length()
        if(d<1e-6||(minimum<1&&d>=len))continue
        const e=(1-len/d)/(a.w+b.w)
        a.p.addScaledVector(scratch,a.w*e)
        b.p.addScaledVector(scratch,-b.w*e)
      }
      for(const {p,old,radius} of points)if(p.y<floor+radius){
        const v=p.y-old.y
        p.y=floor+radius
        old.y=p.y+Math.min(0,v*.26+.0016)
        old.x+=.21*(p.x-old.x);old.z+=.21*(p.z-old.z)
      }
    }
  }
  const ground=support(assembly,rig.load)
  let clock=0
  return (age,floor)=>{
    while(clock+step<=age+1e-6){advance(floor);clock+=step}
    chassis.position.lerpVectors(frame[0].p,frame[1].p,.5)
    chassis.quaternion.copy(orientationDelta.setFromRotationMatrix(rotation())).multiply(orientation)
    for(const apply of drives)apply()
    assembly.position.y=0
    assembly.position.y=Math.max(0,.002-ground())
  }
}

export function dynamics(rig,kind,variant,quality){
  const {root,bones,update}=rig
  const detached=new Set(),debris=[]
  let last=0,falling=null,side=variant%2?1:-1,contact,shards=0
  const sockets=[]
  const occluders=quality?rig.castoffs=[]:null
  const damaged=new Set()
  function open(zone,anchor,x,y,z,r,sign,leg=false){
    if(!quality||damaged.has(zone))return
    damaged.add(zone)
    sockets.push(openSocket(anchor,x,y,z,r,sign,leg,quality))
  }
  const origin=vec()
  // Las cadenas animadas siguen recibiendo órdenes hasta el apagado.
  // Transferir sólo la carcasa al mundo y conservar los anclajes originales
  // de Blender que usa el lote, sin duplicar geometrías ni materiales.
  function sever(parts,sign,force,animate){
    const group=new T.Group()
    group.userData.heavy=kind==='boss'
    root.add(group)
    for(const node of parts){
      const shell=node.isMesh?node.clone(false):new T.Group()
      // La alimentación deja de llegar a los cinco emisores de la
      // torreta. La otra conserva su propio atributo de iluminación.
      if(shell.geometry?.attributes.beacon){
        const {beacon,color}=shell.geometry.attributes
        for(let i=0;i<beacon.count;i++)if(beacon.getX(i)){
          beacon.setX(i,0)
          color.setXYZ(i,.055,.013,.008)
        }
        beacon.needsUpdate=color.needsUpdate=true
      }
      node.parent.add(shell)
      shell.position.copy(node.position)
      shell.quaternion.copy(node.quaternion)
      shell.scale.copy(node.scale)
      for(const part of [...node.children]){
        if(part!==rig.load&&part!==rig.muzzle&&!rig.muzzles?.includes(part))shell.add(part)
      }
      group.attach(shell)
      node.visible=false
      node.userData.severed=true
    }
    // Con movimiento reducido la pieza cae sin arco ni rebote.
    debris.push(release(root,group,sign,force,!animate,0,occluders))
  }
  function loseParts(d,t){
    if(kind==='drone'){
      for(const zone of ['rotorL','rotorR'])if(d[zone]>=1){
        const side=zone==='rotorL'?-1:1
        eject(zone,.63,!t)
        open(zone,bones.body,side*.174,.051,.162,.062,side)
      }
      return
    }
    if(kind==='boss')for(const {tool,side} of bones.tools){
      if(tool.visible&&d[side<0?'armL':'armR']>=1){
        const muzzle=rig.muzzles[side<0?0:1]
        muzzle.visible=false
        if(rig.muzzle===muzzle)rig.muzzle=rig.muzzles[side<0?1:0]
        sever([tool],side,.32,t)
        open(side<0?'armL':'armR',bones.body,side*1.157,-.173,.274,.23,side)
      }
    }
    for(const l of bones.limbs){
      const sign=l.side
      if(l.arm?.visible&&d[sign<0?'armL':'armR']>=1){
        open(sign<0?'armL':'armR',bones.body,l.arm.position.x*.83,.246,.021,.083,sign)
        sever([l.arm,l.fore,l.hand],sign,.46,t)
      }
      const joint=(l.fore===-1?'rear':'leg')+(sign<0?'L':'R')
      if((l.shin||l.lower).visible&&d[joint]>=1){
        sever([l.shin||l.lower,l.boot||l.pad||l.foot],sign,.19,t)
        const big=kind==='boss',dog=kind==='hound'
        open(joint,l.thigh||l.upper,0,big?-.93:dog?-.417:-.442,0,big?.154:dog?.047:.065,sign,true)
      }
    }
    if(kind==='guard'&&bones.gun.visible&&
       (d.armL>=1||d.armR>=1||d.legL>=1||d.legR>=1)){
      rig.muzzle.visible=false
      sever([bones.gun],bones.lead,.13,t)
    }
  }
  function eject(zone,force,rest=false){
    const list=bones.plates[zone]
    if(!list)return
    const sign=zone.endsWith('L')?-1:zone.endsWith('R')?1:side
    for(const piece of list){
      if(detached.has(piece))continue
      detached.add(piece)
      // Romper la pala exterior sin cortar las fijaciones del motor ni
      // desarmar la jerarquía que lleva los dos rotores de ese costado.
      if(quality&&!rest&&shards<(quality===2?4:2)){
        const surface=zone.startsWith('rotor')?
          bones.limbs.find(l=>l.side===sign&&l.fore>0).rotor:piece
        const parts=splitPlate(root,surface,contact,sign,quality)
        for(let i=0;i<parts.length;i++){
          debris.push(release(root,parts[i],sign,force*.72,false,i+1))
          shards++
        }
      }
      debris.push(release(root,piece,sign,force,rest,0,occluders))
      break
    }
  }
  rig.update=(s,dt,t)=>{
    const fallingNow=s.fall>0
    const zone=s.zone||'core'
    const serial=s.serialHit??0
    const hurt=serial>last
    if(hurt){
      contact=s.impact
      last=serial
      side=zone.endsWith('L')?-1:zone.endsWith('R')?1:Math.sign(s.impact?.x)||side
    }
    if(!falling&&(!fallingNow||!t)){
      update(s,dt,t)
    }
    if(hurt&&t){
      const amount=s.damage?.[zone]??0
      const threshold=zone.startsWith('rotor')||kind==='boss'&&zone==='head'?1:.45
      if(amount>=threshold||fallingNow)eject(zone,.39+amount*.52)
    }
    if(!falling&&s.damage)loseParts(s.damage,t)
    for(const cool of sockets)cool(dt,!!t)
    if(fallingNow&&t&&!falling){
      rig.shutdown?.()
      if(rig.muzzle?.isMesh)rig.muzzle.visible=false
      eject(zone,.83)
      if(kind==='guard'&&bones.gun.visible)debris.push(release(root,bones.gun,bones.lead,.34,false,0,occluders))
      if(kind==='drone')eject(side<0?'rotorL':'rotorR',.55)
      if(kind==='boss'){eject('core',.86);eject('head',.62)}
      falling=collapse(rig,kind,s.impact,side)
    }
    if(falling||debris.length){
      const floor=-root.getWorldPosition(origin).y
      if(falling)falling(1.7*clamp(s.fall,0,1),floor)
      const h=clamp(dt,0,.1)
      for(const integrate of debris)integrate(h,s)
    }
  }
}
