// El eje X de la cabeza apunta al jugador, Y hacia arriba y Z al objetivo.
// La punta se construye hacia -X. La cara y las estrías comparten un único
// pivote en el punto de contacto para poder variar el loft de cada palo.
export function createClubHead(T,kind,materials,head){
  const wood=kind==='wood',hybrid=kind==='hybrid',putter=kind==='putter'
  const wedge=kind==='wedge'
  const face=new T.Group()
  head.add(face)
  const mesh=(parent,geometry,material,x,y,z)=>{
    const part=new T.Mesh(geometry,material)
    part.position.set(x,y,z)
    parent.add(part)
    return part
  }
  const box=(w,h,d)=>new T.BoxGeometry(w,h,d)
  if(wood||hybrid){
    const [width,height,depth]=wood?[.118,.058,.112]:[.092,.042,.075]
    face.position.set(-width*.5,wood?.024:.014,.005)
    const crown=new T.SphereGeometry(1,48,32)
    const p=crown.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      // Recortar la corona en la cara y aplanar la suela.
      p.setXYZ(i,x*width*.5,Math.max(y,-.72)*height*.5,
        Math.min(-.0005,(z-.61-.055*x)*depth*.61))
    }
    crown.computeVertexNormals()
    mesh(face,crown,materials.carbon,0,0,0)
    const plate=new T.CircleGeometry(1,48)
    plate.scale(width*.405,height*.402,1)
    mesh(face,plate,materials.faceMetal,0,0,0)
    for(let i=-2;i<=2;i++)for(const side of [-1,1]){
      mesh(face,box(width*.17,.0007,.00012),materials.grooves,side*width*.235,i*height*.117,0)
    }
  }else if(putter){
    face.position.set(-.054,.012,.008)
    // Talón y punta redondeados. Mantener la placa en el plano de
    // contacto y reservar atrás el peso de la cabeza y la guía central.
    const block=new T.BoxGeometry(.105,.026,.027,20,6,7)
    const v=block.attributes.position,corner=new T.Vector3(),point=corner.clone()
    for(let i=0;i<v.count;i++){
      point.fromBufferAttribute(v,i)
      corner.copy(point).clampScalar(-.047,.047)
      corner.y=T.MathUtils.clamp(point.y,-.009,.009)
      corner.z=T.MathUtils.clamp(point.z,-.009,.009)
      point.sub(corner).setLength(.004).add(corner)
      v.setXYZ(i,point.x,point.y,point.z)
    }
    block.computeVertexNormals()
    mesh(face,block,materials.putter,0,-.004,-.014)
    mesh(face,box(.076,.016,.0012),materials.faceMetal,0,-.002,-.0006)
    mesh(face,box(.002,.0008,.02),materials.white,0,.009,-.014)
    for(const side of [-1,1]){
      const weight=mesh(face,new T.CylinderGeometry(.006,.006,.0015,12),materials.chrome,side*.037,-.004,-.027)
      weight.rotation.x=Math.PI/2
    }
  }else{
    face.position.set(-.045,wedge?.004:.009,.004)
    const blade=new T.BoxGeometry(.082,.046,.014,8,4,2)
    const p=blade.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),v=p.getY(i)/.046+.5
      // Talón más bajo que la punta y borde delantero fino.
      p.setY(i,(wedge?-.006:-.011)+v*(.043-x*.24))
      p.setZ(i,(p.getZ(i)-.007)*(.40+.55*Math.sin(Math.PI*v)))
    }
    blade.computeVertexNormals()
    mesh(face,blade,materials.chrome,0,0,0)
    mesh(face,box(.059,.012,.003),materials.faceMetal,-.003,.009,-.011)
    mesh(face,box(.043,.003,.001),materials.grooves,-.003,.009,-.013)
    for(let i=0;i<7;i++)mesh(face,box(.058,.0008,.00012),materials.grooves,0,-.003+i*.005,0)
  }
  // El cuello une el talón a la vara, incluso cuando cambia el loft.
  const neckStart=new T.Vector3(0,.005,0)
  const neckEnd=face.position.clone().add(new T.Vector3(
    (wood||hybrid) ? .032 : putter ? .041 : .033,
    .002,
    (wood||hybrid) ? -.020 : -.006
  ))
  const direction=neckEnd.clone().sub(neckStart)
  const neck=mesh(head,new T.CylinderGeometry(.0075,.0085,direction.length(),16),
    wood||hybrid?materials.carbon:materials.chrome,0,0,0)
  neck.position.lerpVectors(neckStart,neckEnd,.5)
  neck.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize())
  face.rotation.x=-T.MathUtils.degToRad(wood?10.5:hybrid?23:putter?3:wedge?51:32)
  return face
}
