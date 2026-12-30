import * as T from 'three'

// Los apoyos están en metros, en el espacio del portador. El eje saliente
// de cada relieve es +Z después de convertir de Blender a Three.
const quarter=Math.PI*.5
const sideKey=(zone,s)=>zone+(s<0?'L':'R')
const opposite=[-1,1]

export function outfit(rig,kind,batch){
  const {plates:p,limbs,gun,tools}=rig.bones
  const fittings=rig.fittings=[]
  const servos=[]
  function couple(disk,shaft,side){
    servos.push({disk,shaft,side,base:disk.quaternion.clone(),axis:disk.parent})
  }
  function on(parent,id,zone,x,y,z,rx=0,ry=0,rz=0,scale=1){
    const group=batch(id)
    // Se conserva la geometría en el hueso para calcular los apoyos al
    // soltar el blindaje. Sólo se dibuja la copia del lote de la escena.
    const node=new T.Mesh(group.geometry,group.material)
    node.name='VZ02/anclaje/'+id
    node.userData.batched=true
    node.visible=false
    node.position.set(x,y,z)
    node.rotation.set(rx,ry,rz)
    node.scale.setScalar(scale)
    parent.add(node)
    fittings.push({node,group,zone})
    return node
  }
  if(kind==='guard'){
    // El alojamiento del cartucho no toca el superior. Ambas piezas
    // se sueltan en golpes sucesivos, cada una con su propio eje de caída.
    p.core.push(on(rig.bones.body,'cuirass','core',0,.207,.133))
    const collar=on(gun,'mantlet',sideKey('arm',rig.bones.lead),0,.006,rig.bones.barrel+.011)
    const sleeve=rig.bones.heavy?.39:.216
    collar.scale.set(sleeve,sleeve,.194)
    for(const {side,thigh,arm:upper,fore,shin} of limbs){
      const leg=sideKey('leg',side),arm=sideKey('arm',side)
      on(p.head.at(-1),'aural','head',side*.121,.024,.018,0,side*quarter)
      on(p[arm][0],'clutch',arm,side*.085,-.013,0,0,side*quarter)
      on(p[leg][0],'greave',leg,0,-.208,.061)
      on(thigh,'brake',leg,side*.082,-.229,.021,0,side*quarter,quarter,1.54)
      // Los acoples quedan en la raíz cuando se arranca la pieza.
      // La transmisión lineal viaja con el antebrazo que la contiene.
      couple(on(upper,'actuator',arm,side*.053,-.294,.016,0,side*1.27,0,.91),fore,side)
      couple(on(thigh,'actuator',leg,side*.042,-.425,.029,0,side*.86,0,1.01),shin,-side)
      on(fore,'piston',arm,side*.044,-.136,.026,0,side*1.15,0,.91)
      on(gun,'brake',sideKey('arm',rig.bones.lead),side*.051,.019,.148,0,side*quarter,0,2.14)
    }
  }else if(kind==='hound'){
    on(p.head.at(-1),'brow','head',0,.012,.077)
    for(const side of opposite){
      const flank=on(rig.bones.body,'radiator','core',side*.174,.047,0,0,side*quarter)
      flank.userData.ejectOutward=true
      p.core.push(flank)
    }
    for(const {upper,side,fore,lower} of limbs){
      const leg=sideKey(fore<0?'rear':'leg',side)
      on(p[leg][0],'tendon',leg,side*.076,-.187,0,0,side*quarter)
      couple(on(upper,'actuator',leg,side*.026,-.402,.035,0,side*.51,0,.76),lower,side*fore)
    }
  }else if(kind==='drone'){
    on(p.head.at(-1),'gimbal','head',0,0,.071)
    on(p.core[0],'spine','core',0,.192,.007,-quarter,0,quarter)
    for(const {side,fore,rotor} of limbs){
      const {x,y,z}=rotor.position,zone=sideKey('rotor',side)
      // La carcasa y la tapa van con el brazo basculante. La hélice gira libre.
      on(rotor.parent,'stator',zone,x,y-.189,z,quarter)
      if(fore>0)on(rotor.parent,'actuator',zone,-.167*side,.025,.245,0,-side*.37,0,.84)
      const origin=new T.Vector3(-.264*side,.044,.152*fore)
      const direction=new T.Vector3(x,y-.102,z).sub(origin)
      origin.addScaledVector(direction,.57)
      const span=direction.length()
      direction.normalize()
      const lateral=new T.Vector3(direction.z,0,-direction.x).normalize()
      const up=new T.Vector3().crossVectors(direction,lateral)
      const bridge=on(rotor.parent,'brake',zone,origin.x,origin.y+.031,origin.z)
      bridge.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(direction,lateral,up))
      bridge.scale.set(span*4.25,2.8,2.7)
    }
  }else if(kind==='boss'){
    for(const {tool,side} of tools){
      const zone=sideKey('arm',side)
      on(tool,'mantlet',zone,0,0,.563)
      on(p[zone][0],'yoke',zone,0,0,.021)
      on(tool,'piston',zone,side*.243,-.062,.231,0,side*quarter,0,2.17)
    }
    for(const {thigh,side,fore,shin} of limbs){
      const leg=sideKey(fore<0?'rear':'leg',side)
      on(p[leg][0],'yoke',leg,0,-.68,.204,0,0,Math.PI,.86)
      couple(on(thigh,'actuator',leg,0,-.93,.302,0,0,0,2.45),shin,side*fore)
    }
    // El canto de las placas pasa por fuera del aro fijo de 566 mm.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const scale=i%3===0?1:.9
      on(p.core[0],'scute','core',-.658*Math.sin(a),.658*Math.cos(a),.197,0,0,a,scale)
    }
  }
  for(const {node} of fittings){
    node.updateMatrix()
    node.matrixAutoUpdate=false
  }
  // El disco engrana con el eslabón distal. La orientación relativa
  // incorpora la flexión de la IK y el peso de la máquina al desplomarse.
  if(servos.length){
    const pose=rig.update
    rig.update=(state,dt,t)=>{
      pose(state,dt,t)
      for(const {disk,shaft,side,base,axis} of servos){
        if(!shaft.visible||!axis.visible||disk.parent!==axis)continue
        const bend=2*Math.acos(Math.min(1,Math.abs(axis.quaternion.dot(shaft.quaternion))))
        disk.quaternion.copy(base)
        disk.rotateZ(side*bend*.85)
        disk.updateMatrix()
      }
    }
  }
}
