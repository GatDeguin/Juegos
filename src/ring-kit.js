import * as T from 'three'
import {hide} from './hide.js'

// Tension the six rows of gathered elastic only along the weave. Preserve
// their valleys, the gold piping and the two embroidered centre patches.
function relaxElastic(pos,normal,faces,tint){
  const links=[]
  for(let k=0;k<faces.length;k++){
    const i=faces[k],j=faces[k%3===2?k-2:k+1]
    if(tint[i]!==1||Math.abs(pos[3*i])<.079)continue
    const y=pos[3*i+1]
    if(y<.016||y>.114)continue
    ;(links[i]??=[]).push(j)
  }
  const ribs=[]
  links.forEach((neighbors,i)=>{
    const dy=j=>pos[3*j+1]-pos[3*i+1]
    const row=neighbors.filter(j=>Math.abs(dy(j))<.0046)
    if(row.length===2&&neighbors.some(j=>dy(j)>.0048)&&neighbors.some(j=>dy(j)<-.0048)){
      ribs.push([3*i,3*row[0],3*row[1]])
    }
  })
  const radius=i=>Math.hypot(pos[i],pos[i+2]-.027)
  for(let pass=0;pass<2;pass++){
    const radii=ribs.map(([i,j,k])=>.51*radius(i)+.245*(radius(j)+radius(k)))
    const old=normal.slice()
    ribs.forEach(([i,j,k],r)=>{
      const scale=radii[r]/radius(i)
      pos[i]*=scale;pos[i+2]=.027+(pos[i+2]-.027)*scale
      for(let d=0;d<3;d++)normal[i+d]=.55*old[i+d]+.225*(old[j+d]+old[k+d])
      const length=Math.hypot(normal[i],normal[i+1],normal[i+2])
      for(let d=0;d<3;d++)normal[i+d]/=length
    })
  }
}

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
        // The gusset hangs lower at its centre seam. The original flat
        // underside made a straight ledge between the two moving thighs.
        const crotch=T.MathUtils.smoothstep(-xyz[1],.145,.225)
        const rise=T.MathUtils.smoothstep(Math.abs(xyz[0]),0,.106)
        xyz[1]+=crotch*(.021*rise-.006)
        xyz[2]+=Math.sign(xyz[2]-.031)*crotch*(1-rise)*.008
      }
      pos.push(...xyz)
      for(let j=6;j<9;j++)normal.push(dv.getInt8(p+j)/127)
      const c=bytes[p+9]
      pigments.push(c)
      // Continue the warp and the reflection through the hip seam.
      const hip=name==='Satin',u=xyz[0]+(hip?.143:0),v=xyz[1]-(hip?.048:0)
      finish.push(c===2?.34:c===5?.87:c===1||c===4?.64:name==='Bota'?.55:.548+.046*Math.sin(Math.abs(u)*14+v*17+xyz[2]*7))
      uv.push((u+.55*xyz[2])*9,(v+.31*xyz[2])*11)
    }
    const geo=new T.BufferGeometry()
    const faces=new Uint16Array(bytes.buffer,p,indices).slice()
    if(name==='Cintura')relaxElastic(pos,normal,faces,pigments)
    // Keep a hard edge on tightly rolled hems and laces. Averaging normals
    // across a near-right angle can reverse the highlight as the ankle bends.
    if(name!=='Cintura'){
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3()
      for(let j=0;j<indices;j+=3){
        const i=faces[j],k=faces[j+1],l=faces[j+2]
        a.fromArray(pos,i*3)
        b.fromArray(pos,k*3).sub(a)
        c.fromArray(pos,l*3).sub(a)
        n.crossVectors(b,c).normalize()
        a.fromArray(normal,i*3).add(b.fromArray(normal,k*3)).add(c.fromArray(normal,l*3)).normalize()
        if(n.dot(a)>.958)continue
        for(let r=j;r<j+3;r++){
          const v=faces[r]
          faces[r]=pigments.length
          pigments.push(pigments[v]);finish.push(finish[v]);uv.push(uv[2*v],uv[2*v+1])
          pos.push(pos[3*v],pos[3*v+1],pos[3*v+2])
          a.fromArray(normal,v*3).lerp(n,.8).normalize()
          normal.push(a.x,a.y,a.z)
        }
      }
    }
    for(const [key,arr,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['tailor',finish,1]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    geo.setIndex(new T.BufferAttribute(faces,1))
    // The hinge and the vertex indices do not change during a match.
    // Cache the deformation of each used, mobile vertex in binding space.
    const moving=[],used=new Uint8Array(geo.attributes.position.count)
    // Let the hip turn through several rows, keeping the same .133 m
    // hinge used for the patella. The cuff and boot stay on their marks.
    const leg=name==='Satin',edge=leg?.070:.003,ease=leg?.126:.017
    for(const i of faces)used[i]=1
    if(name!=='Cintura')for(let j=0;j<used.length;j++){
      const d=(leg?-1:1)*geo.attributes.position.getY(j)-edge
      if(!used[j]||d<=0)continue
      const k=Math.min(d/ease,1)
      moving.push(j*3,k,d<ease?.5*d*k:d-.5*ease)
    }
    kit[name]={geo,swatches,pigments,moving:Float64Array.from(moving)}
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
    if(name==='Cintura'||name==='Satin')part.userData.patternNormal=geo.attributes.normal.array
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
    const leg=m===part,{geo,moving}=kit[m.name],src=geo.attributes,dst=m.geometry.attributes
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
    const p=dst.position.array,n=dst.normal.array,from=src.position.array,basis=m.userData.basis||src.normal.array
    const slope=vertical-1
    for(let j=0;j<moving.length;j+=3){
      const i=moving[j],k=moving[j+1],a=moving[j+2]
      const ripple=a*flutter*8,travel=sz+ripple
      p[i]=from[i]+sx*a
      p[i+1]=from[i+1]+sign*a*slope
      p[i+2]=from[i+2]+a*travel
      const nx=basis[i],nz=basis[i+2]
      const ny=(basis[i+1]-sign*k*(nx*sx+nz*(travel+ripple)))/(1+k*slope)
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
      n[i]=nx*inv;n[i+1]=ny*inv;n[i+2]=nz*inv
    }
    dst.position.needsUpdate=dst.normal.needsUpdate=true
  }
}
