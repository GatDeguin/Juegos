// Soft tissue is cosmetic. Work in the rest frame of the head, in metres,
// so that the deformation survives skinning without moving the hit boxes.
import * as T from 'three'

const {clamp,smoothstep}=T.MathUtils
const bell=(x,r)=>Math.exp(-(x*x)/(r*r))
export const duration=19

export function facialResponse(geometry,rest){
  const {position,normal}=geometry.attributes
  const baseN=normal.array.slice(),used=[],index=geometry.index.array
  const area=new Float32Array(position.count)
  const accumulated=new Float32Array(position.array.length)
  const mobile=new Uint8Array(position.count),tri=[]
  const tmp=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  function cross(points,i,j,k){
    tmp.fromArray(points,i*3)
    return a.fromArray(points,j*3).sub(tmp).cross(b.fromArray(points,k*3).sub(tmp))
  }
  for(let i=0;i<position.count;i++){
    const x=rest[3*i]/.159,y=rest[3*i+1]/.159,z=rest[3*i+2]/.159
    const lateral=Math.abs(x)
    const soft=smoothstep(z,.44,1.08)*smoothstep(y,6.78,7.13)*(1-smoothstep(y,8.27,8.66))
    if(soft<=0)continue
    const socket=bell(lateral-.30,.226)*bell(y-8.2,.153)
    const bone=bell(x,.143)*bell(y-8.08,.31)
    const jaw=bell(y-7.25,.32)*bell(x,.53)
    const lip=bell(y-7.426,.137)*bell(x,.269)
    const cheek=bell(lateral-.422,.285)*bell(y-7.86,.323)
    const mobility=soft*(1-.95*socket)*(1-.74*bone)
    mobile[i]=1
    used.push({i,x:x*.159,y:(y-8.03)*.159,z:(z-.59)*.159,
      compliance:mobility*(.53+.49*cheek+.24*lip),jaw:soft*jaw,lip:soft*lip,cheek:mobility*cheek})
  }
  // Accumulate the change in triangle area normals, not the new normals
  // themselves. Preserve the authored shading and the split UV boundaries.
  for(let t=0;t<index.length;t+=3){
    const i=index[t],j=index[t+1],k=index[t+2]
    if(!(mobile[i]||mobile[j]||mobile[k]))continue
    const len=cross(rest,i,j,k).length()
    area[i]+=len;area[j]+=len;area[k]+=len
    tri.push(i,j,k)
  }
  const saved=position.array.slice()
  let active=false
  const state={peak:0}
  function restore(){
    if(!active)return
    for(const v of used){
      const p=v.i*3
      for(let j=p;j<p+3;j++){
        position.array[j]=saved[j];normal.array[j]=baseN[j]
      }
    }
    state.peak=0
    active=false
    normal.needsUpdate=true
  }
  function shade(){
    const pos=position.array
    accumulated.fill(0)
    for(let t=0;t<tri.length;t+=3){
      const i=tri[t],j=tri[t+1],k=tri[t+2]
      const n=cross(pos,i,j,k)
      const x=n.x,y=n.y,z=n.z
      cross(saved,i,j,k)
      for(let q=t;q<t+3;q++){
        const r=tri[q]*3
        accumulated[r]+=x-a.x;accumulated[r+1]+=y-a.y;accumulated[r+2]+=z-a.z
      }
    }
    for(const v of used){
      const p=v.i*3
      a.fromArray(accumulated,p).multiplyScalar(.78/Math.max(1e-7,area[v.i])).clampLength(0,.52)
      tmp.fromArray(baseN,p).add(a).normalize().toArray(normal.array,p)
    }
    normal.needsUpdate=true
  }
  function apply(hit,age){
    if(!hit?.high||hit.blocked||!hit.offset||age<0||age>=duration)return
    const [sx,sy,sz]=hit.offset,[dx,dy,dz]=hit.direction
    const cx=clamp(sx*1.16,-.099,.099),cy=clamp(sy*1.12,-.113,.032)
    const cz=clamp(-sz*1.22,.049,.142)
    const power=clamp(hit.force,.12,1.56)*(.61+.39*hit.square)
    const side=clamp(cx/.078,-1,1),hook=clamp(dx-.19*side,-1,1)
    const fall=1-smoothstep(age,12,duration)
    const load=power*fall
    // The knuckles first compress the cheek. A transverse pulse travels
    // outwards, then the mobile lower lip and jaw catch up with the skull.
    const press=load*(.45+.55*smoothstep(age,0,1))*Math.exp(-.115*age*age)
    const swing=load*Math.sin(.637*age)*Math.exp(-.199*age)
    const lag=load*Math.sin(.54*age)*Math.exp(-.163*age)
    const lower=1-smoothstep(cy,-.089,.013)
    const pos=position.array
    saved.set(pos)
    state.peak=0
    for(const v of used){
      const p=v.i*3
      const x=v.x-cx,y=v.y-cy,z=v.z-cz
      const d=Math.sqrt(x*x+y*y+.54*z*z)
      const contact=bell(d,.063)*v.compliance
      const displaced=press*bell(d-.076,.028)*v.compliance
      const phase=age-d*27
      const ripple=phase>0?load*bell(d,.17)*Math.sin(phase*1.56)*Math.exp(-.343*phase)*v.compliance:0
      const squeeze=press*contact
      const chin=lag*(.53+.47*lower)*v.jaw
      const shear=swing*(.56*v.cheek+.83*v.lip)
      // Limit the maximum displacement even when jaw and cheek overlap.
      tmp.set(
        (.019*dx-.008*side)*squeeze+.066*x*displaced+.016*hook*chin+.012*hook*shear,
        (.017*dy+.002)*squeeze+.072*y*displaced+(.010*dy-.008)*chin+.005*dy*shear,
        -(.012+.009*dz)*squeeze+.0056*displaced+.0054*ripple-.0056*chin-.004*shear
      ).clampLength(0,.026)
      state.peak=Math.max(state.peak,tmp.length())
      pos[p]+=tmp.x;pos[p+1]+=tmp.y;pos[p+2]+=tmp.z
    }
    active=true
    shade()
  }
  return {restore,apply,state}
}
