import * as T from 'three'
import {hide} from './hide.js'

// Blender's three sections are local to the hip, thigh and ankle respectively.
// Keep a single draw for all fabric, piping and embroidery on each section.
let kit
function unpack(){
  if(kit)return kit
  const bytes=Uint8Array.from(atob(RING_KIT),x=>x.charCodeAt(0))
  const dv=new DataView(bytes.buffer),n=dv.getUint32(0,true)
  const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+n)))
  const swatches=Object.values(meta.tints).map(s=>new T.Color('#'+s))
  kit={}
  for(const [name,[offset,count,indices]] of Object.entries(meta.mesh)){
    const pos=[],normal=[],uv=[],pigments=[],finish=[]
    let p=4+n+offset
    for(let i=0;i<count;i++,p+=10){
      const xyz=[0,2,4].map(k=>dv.getInt16(p+k,true)/16000)
      if(name==='Cintura'){
        // Pull the rear elastic against the lumbar curve.
        const cinch=T.MathUtils.smoothstep(xyz[1],-.051,.14)
        xyz[0]*=1-.044*cinch
        xyz[2]*=1-(xyz[2]<0?.232:.068)*cinch
      }
      if(name==='Satin'){
        // Break the regular piping lines with a bias cut, fixed to the UVs.
        const [x,y,z]=xyz
        const w=T.MathUtils.smoothstep(-y,.12,.33)
        xyz[1]+=w*(.013*Math.sin(x*23+z*5)+.007*Math.sin(z*19-x*13))
      }
      pos.push(...xyz)
      for(let j=6;j<9;j++)normal.push(dv.getInt8(p+j)/127)
      const c=bytes[p+9]
      pigments.push(c)
      finish.push(c===2?.34:c===5?.87:c===1||c===4?.64:name==='Bota'?.55:name==='Satin'?.564+.06*Math.sin(xyz[0]*14+xyz[1]*17+xyz[2]*7):.51)
      uv.push((xyz[0]+.55*xyz[2])*9,(xyz[1]+.31*xyz[2])*11)
    }
    const geo=new T.BufferGeometry()
    for(const [key,arr,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['tailor',finish,1]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,p,indices),1))
    kit[name]={geo,swatches,pigments}
  }
  return kit
}

export function uniform(club){
  const weave=hide()
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    bumpMap:weave,bumpScale:.00023,roughness:.52})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute float tailor; varying float vWeave;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvWeave=tailor;')
    s.fragmentShader='varying float vWeave;\n'+s.fragmentShader.replace(
      '#include <roughnessmap_fragment>', 'float roughnessFactor=vWeave;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vWeave < .36 ? .29 : .012;')
  }
  const pieces=[]
  function attach(parent,name,side=1){
    const {geo}=unpack()[name]
    const surface=geo.clone()
    surface.setAttribute('color',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3))
    const part=new T.Mesh(surface,mat)
    part.name=name;part.scale.x=side;part.castShadow=part.receiveShadow=true
    parent.add(part);pieces.push(part)
    paint(part,club)
    return part
  }
  function paint(part,team){
    const {swatches,pigments,geo}=kit[part.name]
    const dye=new T.Color(team)
    const tint=part.geometry.attributes.color
    const pos=geo.attributes.position
    for(let i=0;i<tint.count;i++){
      const p=pigments[i],color=(p===0||p===6||p===7)?dye:swatches[p]
      const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i)
      const contact=part.name==='Cintura'?T.MathUtils.smoothstep(y,.114,.151)*(1-T.MathUtils.smoothstep(Math.hypot(x,z),.14,.24)):0
      const lace=part.name==='Bota'&&p===3?.72+.14*Math.sin(y*148+x*91):1
      const shade=lace*(1-.78*contact)*(p===6?.54:p===7?1.41:1)
      tint.setXYZ(i,color.r*shade,color.g*shade,color.b*shade)
    }
    tint.needsUpdate=true
  }
  return {attach,recolor:team=>pieces.forEach(p=>paint(p,team))}
}

const direction=new T.Vector3(),inverse=new T.Quaternion()
// Each horizontal slice moves as a unit. The vertical derivative remains
// positive even in a deep slip. Normals follow the inverse-transpose Jacobian.
export function dressLeg(part,boot,delta,lower,side,time,lift){
  for(const m of [part,boot]){
    const leg=m===part, src=kit[m.name].geo.attributes,dst=m.geometry.attributes
    if(leg)direction.copy(delta).normalize()
    else direction.copy(lower).applyQuaternion(inverse.copy(m.quaternion).invert()).negate().normalize()
    const sign=leg?-1:1
    const reach=leg?T.MathUtils.clamp(delta.length()/.604,.65,1.18):1
    const vertical=leg?Math.max(.325,reach*-direction.y-.125):Math.max(.58,direction.y)
    const sx=direction.x*side*reach*(leg?1.16:1.04)
    const sz=direction.z*reach*(leg?1.16:1.04)
    if(leg){
      const cuff=m.userData.cuff??={hip:m.position}
      cuff.dx=sx*side;cuff.dz=sz;cuff.dy=vertical
    }
    const flutter=leg?(.002+.071*lift)*Math.sin(time*.087+side*1.5):0
    const pos=dst.position,normal=dst.normal,edge=leg?.110:.003
    for(let i=0;i<pos.count;i++){
      const y=src.position.getY(i),d=sign*y-edge
      if(d<=0)continue
      const ease=leg?.046:.017
      const k=Math.min(d/ease,1),a=d<ease?.5*d*k:d-.5*ease
      const travel=sz+a*flutter*8
      pos.setXYZ(i,src.position.getX(i)+sx*a,y+sign*a*(vertical-1),src.position.getZ(i)+a*travel)
      const nx=src.normal.getX(i),nz=src.normal.getZ(i)
      const ny=(src.normal.getY(i)-sign*k*(nx*sx+nz*(travel+a*flutter*8)))/(1+k*(vertical-1))
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
      normal.setXYZ(i,nx*inv,ny*inv,nz*inv)
    }
    pos.needsUpdate=normal.needsUpdate=true
  }
}
