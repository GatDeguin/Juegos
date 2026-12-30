import * as T from 'three'

const {sin,cos,max,min}=Math
const V=()=>new T.Vector3()
// Del índice al meñique. Diámetro y longitudes desiguales, con los
// metacarpianos formando un arco en la base de los dedos (milímetros).
const fingers=[
  [-29,32,0,10.2,35,22,18,-.22],
  [-9,36,-3,10.4,38,25,19,-.048],
  [11,32,-1,9.7,35,23,18,.11],
  [29,23,5,8.6,27,17,15,.29]
]

// Una sola superficie dinámica por pareja de manos o por multitud.
// +Y sigue el metacarpo, +Z mira a la palma. Se invierte el orden
// de caras al reflejar el pulgar para mantener la piel a una sola cara.
function handBatch(group,quality,total,crowd){
  const detail=!crowd&&quality>0
  const sides=detail?(quality>1?12:8):crowd?(quality?6:5):6
  const palm=detail?9:6,digit=detail?9:5,stride=(palm+digit*5)*sides
  const geometry=new T.BufferGeometry(),faces=[]
  const attr=()=>new T.BufferAttribute(new Float32Array(6*total*stride),3).setUsage(T.DynamicDrawUsage)
  const position=attr(),normal=attr(),tint=attr()
  const cs=new Float32Array(sides),sn=new Float32Array(sides)
  const ridgeWave=new Float32Array(sides),ridgeSlope=new Float32Array(sides)
  for(let j=0;j<sides;j++){
    cs[j]=cos(2*Math.PI*j/sides);sn[j]=sin(2*Math.PI*j/sides)
    ridgeWave[j]=cos(12*cs[j]);ridgeSlope[j]=.17*sin(12*cs[j])
  }
  let slot=0,index=0
  function tri(i,j,k){
    if(slot%2)faces.push(i,j,k)
    else faces.push(i,k,j)
  }
  function tube(n){
    const end=index+(n-1)*sides
    for(let j=1;j<sides-1;j++){
      tri(index,index+j,index+j+1)
      tri(end,end+j+1,end+j)
    }
    for(;index<end;index+=sides)for(let j=0;j<sides;j++){
      const a=index+j,b=index+(j+1)%sides
      tri(a,a+sides,b);tri(b,a+sides,b+sides)
    }
    index+=sides
  }
  for(;slot<total*2;slot++){
    tube(palm)
    for(let j=0;j<5;j++)tube(digit)
  }
  geometry.setIndex(faces)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',normal)
  geometry.setAttribute('color',tint)
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.59}))
  mesh.name=crowd?'VZ02/manos de pasajeros':'VZ02/manos'
  mesh.castShadow=!crowd&&quality>0
  mesh.frustumCulled=false
  group.add(mesh)
  const colors=new Int32Array(total*2).fill(-1),skin=new T.Color()
  const x=V(),y=V(),z=V(),center=V(),aim=V(),base=V(),axis=V(),radial=V(),depth=V()
  const gripAxis=V(),gripNormal=V(),contact=V(),palmCenter=V()
  const euler=new T.Euler()
  let paint=false,scale=1

  // Una sección por articulación. Las normales giran con las falanges.
  // En el dorso se aclara la lámina de la uña, en la palma el pliegue.
  function ring(px,py,pz,w,h,pitch,spread,shade,tip=0,arch=0){
    const c=cos(pitch),s=sin(pitch),a=cos(spread),b=sin(spread)
    base.copy(center).addScaledVector(x,scale*px).addScaledVector(y,scale*py).addScaledVector(z,scale*pz)
    axis.copy(y).multiplyScalar(c).addScaledVector(z,s)
    radial.copy(x).multiplyScalar(a).addScaledVector(axis,-b)
    depth.copy(z).multiplyScalar(c).addScaledVector(y,-s)
    if(tip===2)axis.multiplyScalar(a).addScaledVector(x,b)
    for(let j=0;j<sides;j++,index++){
      const u=cs[j],v=sn[j],nail=tip&&v<-.64
      // El borde cubital cae antes que el radial. Los tendones sobresalen
      // en el dorso y la almohadilla del pulgar redondea el lado opuesto.
      const rounded=arch*max(0,8*u*u+5*u)
      const ridge=arch*v*(1.9*ridgeWave[j]-.8)
      const thenar=v>0&&u<0&&w>30?-u*v*9:0
      const r=scale*u*w,d=scale*(v*(h+(nail?.36:0))+ridge+thenar)
      const lift=-scale*rounded
      position.setXYZ(index,base.x+r*radial.x+d*depth.x+lift*axis.x,base.y+r*radial.y+d*depth.y+lift*axis.y,base.z+r*radial.z+d*depth.z+lift*axis.z)
      const flat=w>20?.58:1,cap=tip===2?1.36:arch*.32
      const lateral=u*flat+arch*ridgeSlope[j]
      const norm=1/Math.sqrt(lateral*lateral+v*v+cap*cap)
      normal.setXYZ(index,(lateral*radial.x+v*depth.x+cap*axis.x)*norm,
        (lateral*radial.y+v*depth.y+cap*axis.y)*norm,(lateral*radial.z+v*depth.z+cap*axis.z)*norm)
      if(paint){
        const k=shade*(v>0?1.04:1)*(1+.044*arch*ridgeWave[j]),glow=nail?.138:0
        tint.setXYZ(index,skin.r*k+glow,skin.g*k+glow*.76,skin.b*k+glow*.69)
      }
    }
  }
  // Mover sólo los centros de giro, sin estirar las falanges al cerrar.
  function finger(px,py,pz,r,l1,l2,l3,a,mcp,pip,dip,thumb){
    const ca=cos(a),sa=sin(a)
    if(detail)ring(px*.93,py-10,thumb?pz*.61:pz,r*1.16,r*1.17,mcp*.26,a,.93)
    ring(px,py,pz,r*1.04,r*1.14,mcp*.53,a,1.055)
    for(let i=0;i<3;i++){
      const length=i===0?l1:i===1?l2:l3
      const pitch=i===0?mcp:i===1?pip:dip
      const dx=length*sa,dy=length*ca*cos(pitch),dz=length*ca*sin(pitch)
      const width=r*(i===0?.92:i===1?.83:.77)
      if(detail)ring(px+dx*.57,py+dy*.57,pz+dz*.57,width,width*.97,pitch,a,i===2?1.05:1,i===2?1:0)
      if(i<2){
        px+=dx;py+=dy;pz+=dz
        ring(px,py,pz,width*1.082,width*1.05,i===0?(mcp+pip)*.5:(pip+dip)*.5,a,thumb&&i===0?.97:.79)
      }else{
        ring(px+dx*.81,py+dy*.81,pz+dz*.81,width*.94,width*.94,pitch,a,1.04,1)
        ring(px+dx,py+dy,pz+dz,width*.39,width*.4,pitch,a,1,2)
      }
    }
  }
  function pose(side,wrist,cuff,wave,guide,shield,run,haze,blind,step,gesture,item,roll,skinTone,variant,world,turn,size,grip){
    index=stride*slot
    paint=colors[slot]!==skinTone
    if(paint){
      colors[slot]=skinTone;skin.set(skinTone)
      tint.needsUpdate=true
    }
    slot++
    scale=.001*size*(.978+.011*(variant%5))
    const face=max(blind,haze),spread=max(wave,guide,shield,face)
    const bag=item==='bag',phone=item==='phone'
    const radius=item==='tool'?24:item==='pack'?94:item==='thermos'?69:phone?10:bag?15:55
    center.copy(wrist)
    y.subVectors(wrist,cuff).normalize()
    y.y-=.14*(1-spread)
    y.lerp(aim.set(side*(gesture-.5)*.34,1,.06),wave*.84)
    y.lerp(aim.set(side*.86,.05,.49),guide*.88)
    y.lerp(aim.set(-side*.48,.64,-.61),shield*.81)
    y.lerp(aim.set(-side*.81,.32,-.08),face*.84).normalize()
    z.set(-side*.94,.17,-.69)
    z.lerp(aim.set(-side*.22,.02,1),wave)
    z.lerp(aim.set(-side*.4,.81,.44),guide)
    z.lerp(aim.set(-side,.06,-.18),shield)
    z.lerp(aim.set(-side*.23,-.27,-1),face)
    if(world){
      center.applyMatrix4(world)
      y.transformDirection(world);z.transformDirection(world)
    }
    if(item){
      // Mismo orden de giro que el accesorio. El teléfono y la manija
      // siguen al actor, el objeto que se arroja está en espacio de escena.
      if(bag||phone)euler.set(bag?roll:0,turn,0,'YXZ')
      else euler.set(roll,.4,roll*.26,'XYZ')
      gripAxis.set(0,bag?-1:0,bag?0:1).applyEuler(euler)
      gripNormal.set(-side,0,0).applyEuler(euler)
      y.lerp(gripAxis,grip).normalize();z.lerp(gripNormal,grip)
      const offset=bag?.013*size:phone?.025*size:0
      contact.copy(center)
      center.addScaledVector(gripNormal,(offset-radius*.001-14*scale)*grip).addScaledVector(gripAxis,bag?0:-18*scale*grip)
    }
    x.crossVectors(y,z)
    if(x.lengthSq()<.0001)x.crossVectors(y,aim.set(0,1,0))
    if(x.lengthSq()<.0001)x.set(1,0,0)
    x.normalize();z.crossVectors(x,y).normalize();x.multiplyScalar(side)
    const effort=min(1,.345+.036*(variant%4)+run*(.47+.064*step*side))
    const close=grip*min(1,35/radius)+(1-grip)*effort*(1-spread)
    // Carpo, eminencias tenar e hipotenar y arco de los nudillos.
    // Con un bulto ancho, conservar la unión al extremo real de la manga.
    if(item){palmCenter.copy(center);center.lerp(contact,.63)}
    ring(0,-56,-1,26,18,0,0,.69)
    if(item)center.lerpVectors(palmCenter,contact,.26)
    ring(0,-40,-1,30,19,0,0,.85)
    if(item)center.copy(palmCenter)
    if(detail)ring(-2,-27,0,35,20,0,0,.98)
    ring(-3,-12,1,39,20,0,0,1)
    if(detail)ring(-1,5,0,40,17,0,0,1,0,.28)
    ring(0,18,0,41,15,0,0,.94,0,.51)
    if(detail)ring(0,26,0,40,14,.08*close,0,.98,0,.76)
    ring(-1,33,0,39,13,.14*close,0,1,0,1)
    ring(-3,41,1,34,7.5,.24*close,0,.78,0,1.18)
    for(let i=0;i<4;i++){
      const f=fingers[i],pinky=phone&&i===3
      const curl=close*(.64+i*.163+grip*(.26-i*.094))+.05*face+.033*i*guide
      const fan=f[7]*(.06*grip+(1-grip)*(.55-.36*run+.5*wave+.29*guide-.19*face))
      const joint=.052+curl*1.16+.034*i+grip*(.078-curl*.28-.034*i)
      const middle=joint+curl*1.44+.071
      finger(f[0]+(pinky?7:0),f[1],f[2],f[3],f[4],f[5],f[6],pinky?.19:fan,
        joint,middle,middle+curl*.91+.07,false)
    }
    // Eje del pulgar en oposición. Al cerrar cruza hacia el índice desde
    // el lado radial. Se reutiliza la terna local una vez dibujado el resto.
    aim.copy(x);x.copy(z).negate();z.copy(aim)
    const opposition=grip+(1-grip)*(.22+close*.62)
    finger(-6,-22,-23,14.1,30,25,20,-.24-opposition*.53,
      -.82-.24*opposition,-.54+opposition*.79,-.26+opposition*1.23,true)
  }
  function begin(){slot=0}
  function finish(){
    geometry.setDrawRange(0,slot*geometry.index.count/(2*total))
    position.needsUpdate=normal.needsUpdate=true
  }
  function dispose(){geometry.dispose();mesh.material.dispose()}
  return {pose,begin,finish,dispose}
}

export function civilHands(group,flesh,quality,variant){
  const pair=handBatch(group,quality,1,false)
  return (side,wrist,cuff,wave,guide,shield,run,haze,blind,step,gesture=.5,item,roll=0)=>{
    if(side<0)pair.begin()
    pair.pose(side,wrist,cuff,wave,guide,shield,run,haze,blind,step,gesture,item,roll,flesh,variant,null,0,1,item?1:0)
    if(side>0)pair.finish()
  }
}

export function crowdHands(group,quality,total){
  const batch=handBatch(group,quality,total,true)
  function hand(p,root,s,b,mid,skin,run,step,cover,phone,bag){
    const occupied=phone||bag||p.hand
    const wave=occupied||s!==-p.side?0:p.wave
    // El mismo reloj del lanzamiento, con unos instantes para abrir
    // los dedos tras soltar. No desplazar el origen de la trayectoria.
    const release=s>0&&p.hand&&!p.carried&&p.hurl?min(1,(.7-p.hurl)*4):0
    const grip=release?max(0,1-(p.hurl-.416)/.105):1
    const item=phone?'phone':bag?'bag':s>0?p.carried?.item||(release&&grip?p.gripItem:null):null
    const roll=bag?.15*step:-p.hurl||.31*sin(p.phase)*p.speed
    const reach=s===p.side?p.reach:0
    batch.pose(s,b,mid,wave,max(reach,release),cover?p.brace*(1-run):0,run,
      !occupied&&s===p.side?p.haze:0,occupied?0:p.shade,step,.5,item,roll,skin,p.seed,root,p.turn,p.scale,item?grip:0)
  }
  return {hand,begin:batch.begin,finish:batch.finish,dispose:batch.dispose}
}
