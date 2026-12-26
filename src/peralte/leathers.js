import * as T from 'three'
import {clamp} from './route.js'
import {randomSource,relief} from './surfaces.js'

const pi=Math.PI,abs=Math.abs
const bell=x=>Math.exp(-x*x)

// El corte de cada panel se expresa en coordenadas de la prenda. Las dos
// mangas comparten mapas, igual que las perneras. Las costuras no se desplazan
// sobre el cuero al flexionar la articulación.
function leather(arm){
  const n=512,rng=randomSource(arm?85:431)
  const rgb=new Uint8ClampedArray(n*n*4),height=new Float32Array(n*n)
  const leather=[38,51,63],insert=[55,70,81],rubber=[20,26,34]
  const orange=[242,74,27],bone=[255,227,175],thread=[151,125,94]
  for(let j=0;j<n;j++){
    const t=(j+.5)/n*2.4-.25
    const taper=.075*bell((t-1)/.34)
    for(let i=0;i<n;i++){
      const u=(i+.5)/n-.5,a=u*2*pi
      const side=abs(u-.141+.041*Math.cos(4*t))
      const edge=side-.143+taper
      const band=t+.047*Math.cos(a-.61)+.021*Math.sin(2*a)
      const cuff=arm?1.73:1.77,cap=arm?.27:.21
      const guard=Math.hypot((t-1)/.294,(u-.135)/.189)
      const rib=abs(t-1)<.194&&guard>1.08
      const binding=Math.min(abs(band-cap),abs(band-cuff),abs(t-1.97))
      const seam=Math.min(guard>1?abs(edge):1,binding*.66,abs(guard-1)*.18)
      const stitch=abs(seam-.008)<.0022&&(Math.floor(j*.5+i*.32)%4!==0)
      const holes=edge<-.02&&t>.42&&t<1.67&&guard>1.13&&((i+(j&4))%8<2&&j%5<2)
      let base=edge<0?insert:leather
      if(u<-.19||rib||t>1.97)base=rubber
      if(band<cap&&(arm||band>.128)||band>cuff&&t<1.956)base=orange
      if(band>cap+.013&&band<cap+.04||band>1.863&&band<1.905)base=bone
      if(edge<-.005&&edge>-.023&&guard>1.04&&t>.33&&band<cuff)base=orange
      if(guard<1)base=guard>.86||guard<.76?rubber:leather
      if(seam<.004)base=rubber
      if(stitch)base=thread
      const grain=rng()+rng()-1,weave=Math.sin(i*2.7+j*.64)
      const ridge=rib?Math.sin(152*t+Math.cos(a)*2):guard<.69?.4*Math.sin(115*t+u*6):0
      const tone=(.97+.19*grain+.039*weave+.15*ridge)*(holes?.41:1)
      const p=j*n+i
      for(let k=0;k<3;k++)rgb[4*p+k]=base[k]*tone
      rgb[4*p+3]=255
      height[p]=.5+.085*grain+.031*weave+.16*ridge+(holes?-.36:stitch?.21:seam<.005?-.19:0)
    }
  }
  const map=new T.DataTexture(new Uint8Array(rgb.buffer),n,n)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.wrapS=T.RepeatWrapping;map.anisotropy=4;map.needsUpdate=true
  const normalMap=relief(height,n,1.14)
  normalMap.anisotropy=4
  return new T.MeshStandardMaterial({map,normalMap,roughness:.69,vertexColors:true})
}

// Radios en mm desde el hombro o la cadera (0) hasta el puño (2).
// Dos radios distintos para que el perfil no sea circular.
const sleeve=[[0,91,87],[.17,89,84],[.36,77,70],[.52,74,74],[.76,65,63],
  [.91,68,68],[1,71,73],[1.12,66,66],[1.29,70,68],[1.51,63,59],
  [1.7,54,49],[1.77,56,51],[1.93,54,48],[1.97,55,49],[2,46,41]]
const trouser=[[0,102,106],[.18,106,107],[.48,94,92],[.74,78,78],
  [.92,77,77],[1,76,79],[1.12,68,68],[1.32,74,76],[1.47,70,72],
  [1.68,54,56],[1.84,48,50],[1.94,53,54],[2,43,46]]

function profile(points,t){
  const i=points.findIndex(p=>p[0]>=t)
  if(i<=0)return points[0].slice(1)
  const a=points[i-1],b=points[i]
  const u=(t-a[0])/(b[0]-a[0])
  return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]
}

const around=40,stride=around+1,capRings=8,bodyRings=112,rings=bodyRings+2*capRings
// Cierre redondeado bajo la chaqueta, los guantes y el calzado. En una
// caída lateral la cadera gira respecto al muslo y deja a la vista la unión.
function section(j){
  const s=(j-capRings)/bodyRings
  const angle=clamp(Math.max(-s,s-1)*bodyRings/capRings)*pi/2
  const t=clamp(s)*2
  const tip=s<0?-.25:s>1?.14:0
  return {t,radius:Math.cos(angle),offset:tip*Math.sin(angle)}
}
function garment(group,material,arm,side){
  const geometry=new T.BufferGeometry(),indices=[],uv=[],colors=[],pattern=[],path=[]
  const pos=new T.BufferAttribute(new Float32Array(stride*(rings+1)*3),3)
  pos.setUsage(T.DynamicDrawUsage)
  // Perfil en reposo y reserva de tejido en el interior del pliegue.
  for(let j=0;j<=rings;j++){
    const {t,radius,offset}=section(j)
    path.push(t+offset)
    const [w,h]=profile(arm?sleeve:trouser,t)
    const atJoint=bell((t-1)/.32)
    for(let i=0;i<=around;i++){
      const u=i/around-.5,a=u*2*pi,x=Math.sin(a),y=Math.cos(a)
      const outward=u*side*(arm?1:-1)
      const guard=bell((outward-.135)/.148)*bell((t-1)/.25)
      const phase=48*t+1.72*Math.sin(3*a+7*t)+.8*Math.cos(2*a-17*t)
      const wave=Math.sin(phase)+.44*Math.sin(1.69*phase+2*a)
      const gather=atJoint+.55*bell((t-1.67)/.11)+.32*bell((t-.41)/.15)
      const fold=wave*(.62+2.1*gather)*(1-.75*guard)
      const r=fold+guard*9.4+1.2*Math.cos(a*3+4*t)
      pattern.push({x:x*(w+r)*.001*radius,y:y*(h+r)*.001*radius,extra:atJoint*wave*.004})
      const ao=clamp(.94+.041*fold-.19*bell((t-1.99)/.026),.54,1)
      colors.push(ao,ao,ao)
      uv.push(outward+.5,(path[j]+.25)/2.4)
      if(i&&j){
        const k=j*stride+i
        indices.push(k-stride-1,k-stride,k-1,k-stride,k,k-1)
      }
    }
  }
  geometry.setAttribute('position',pos)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  group.add(mesh)

  const vec=()=>new T.Vector3()
  const ab=vec(),bc=vec(),axis=vec(),start=vec(),end=vec(),back=vec()
  const center=vec(),tangent=vec(),top=vec(),right=vec(),bend=vec(),rotate=new T.Quaternion()
  return (a,b,c)=>{
    ab.subVectors(b,a);bc.subVectors(c,b)
    start.copy(ab).normalize();end.copy(bc).normalize()
    axis.subVectors(c,a).normalize()
    back.set(0,axis.z,-axis.y)
    if(back.lengthSq()<1e-8)back.set(-axis.z,0,axis.x)
    back.normalize().multiplyScalar(arm?-1:1)
    bend.subVectors(end,start)
    const amount=clamp(bend.length()*.72)
    const span=.22+.21*amount
    for(let j=0;j<=rings;j++){
      const t=path[j]
      const f=clamp((t-1+span)/(2*span))
      // Arco cuadrático tangente a los dos huesos. El transporte de la
      // sección desde el eje común evita que gire la costura al estirar.
      if(f<=0)center.copy(a).addScaledVector(ab,t)
      else if(f>=1)center.copy(b).addScaledVector(bc,t-1)
      else center.copy(b).addScaledVector(ab,-span*(1-f)**2).addScaledVector(bc,span*f*f)
      tangent.lerpVectors(ab,bc,f).normalize()
      rotate.setFromUnitVectors(axis,tangent)
      top.copy(back).applyQuaternion(rotate)
      right.crossVectors(tangent,top)
      const dx=right.dot(bend),dy=top.dot(bend)
      for(let i=0;i<=around;i++){
        const k=j*stride+i,{x,y,extra}=pattern[k]
        const inside=clamp((dx*x+dy*y)*11)
        const scale=1+extra*inside*14
        pos.setXYZ(k,center.x+(right.x*x+top.x*y)*scale,
          center.y+(right.y*x+top.y*y)*scale,center.z+(right.z*x+top.z*y)*scale)
      }
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    const normal=geometry.attributes.normal
    for(let j=0;j<=rings;j++){
      const k=j*stride
      top.fromBufferAttribute(normal,k).add(right.fromBufferAttribute(normal,k+around)).normalize()
      normal.setXYZ(k,top.x,top.y,top.z)
      normal.setXYZ(k+around,top.x,top.y,top.z)
    }
  }
}

export function leathers(){
  const arms=leather(true),legs=leather(false)
  return (group,side,arm)=>garment(group,arm?arms:legs,arm,side)
}
