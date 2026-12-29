// Soft tissue is cosmetic. Work in the rest frame of the head, in metres,
// so that the deformation survives skinning without moving the hit boxes.
import * as T from 'three'
import {accumulateSurface} from './puerto/surface.mjs'
import {swellingField} from './face-damage.js'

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
    const soft=smoothstep(z,.38,1.07)*smoothstep(y,6.78,7.14)*(1-smoothstep(y,8.19,8.61))
    if(soft<=0)continue
    // The orbit and nasal bridge carry the impulse into the skull. The
    // corner of the mouth can travel with the cheek, unlike the eye socket.
    const orbit=bell(lateral-.303,.254)*bell(y-8.19,.175)
    const bridge=bell(x,.146)*bell(y-8.075,.31)
    const mobileSkin=soft*(1-.99*orbit)*(1-.81*bridge)
    const jaw=soft*bell(y-7.26,.354)*bell(x,.59)
    const lip=soft*bell(y-7.49,.165)*bell(x,.305)
    const cheek=mobileSkin*bell(lateral-.427,.31)*bell(y-7.805,.331)
    const fold=mobileSkin*bell(lateral-.172-.50*(7.72-y),.084)*bell(y-7.635,.198)
    mobile[i]=1
    used.push({i,soft,x:x*.159,y:(y-8.03)*.159,z:(z-.59)*.159,
      compliance:.46*mobileSkin+.53*cheek+.22*lip,jaw,lip,cheek,fold,
      buccal:soft*bell(y-7.584,.328)*bell(x,.55),
      lower:smoothstep(7.48-y,-.077,.09),mobileSkin})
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
  const faceIndex=Uint32Array.from(tri),saved=position.array.slice()
  let active=false
  const state={peak:0,point:new T.Vector3(),pressure:new T.Vector4(0,0,0,0),shear:new T.Vector4(0,0,0,0)}
  function restore(){
    if(!active)return
    for(const v of used){
      const p=v.i*3
      for(let j=p;j<p+3;j++){
        position.array[j]=saved[j];normal.array[j]=baseN[j]
      }
    }
    state.peak=0
    state.point.set(0,0,0)
    state.pressure.set(0,0,0,0);state.shear.set(0,0,0,0)
    active=false
    normal.needsUpdate=true
  }
  function shade(){
    const pos=position.array
    accumulateSurface(accumulated,pos,faceIndex,saved)
    for(const v of used){
      const p=v.i*3
      a.fromArray(accumulated,p).multiplyScalar(.78/Math.max(1e-7,area[v.i])).clampLength(0,.52)
      tmp.fromArray(baseN,p).add(a).normalize().toArray(normal.array,p)
    }
    normal.needsUpdate=true
  }
  const basis=new T.Quaternion(),angles=new T.Euler(),centre=new T.Vector3(),drive=new T.Vector3()
  const swell=swellingField(used)
  function apply(hit,age,swelling,preload=1,macro=false){
    const shock=hit?.high&&!hit.blocked&&hit.offset&&age>=0&&age<duration
    if(!shock&&!swelling)return
    const pos=position.array
    saved.set(pos)
    active=true
    if(swelling)swell(pos,swelling)
    if(!shock){shade();return}
    // Freeze the indentation in the tissue struck at contact. Re-projecting
    // from the glove each frame would slide the dent as the head recoils.
    const [pitch=0,yaw=0,roll=0]=hit.attitude||[]
    basis.setFromEuler(angles.set(.132+pitch,yaw,roll,'YXZ')).invert()
    const [sx,sy,sz]=hit.offset
    centre.set(1.32*sx,1.36*sy,-1.49*sz).applyQuaternion(basis)
    drive.fromArray(hit.direction)
    drive.z*=-1
    drive.applyQuaternion(basis).normalize()
    const dx=drive.x,dy=drive.y,dz=-drive.z
    const cx=clamp(centre.x,-.089,.089),cy=clamp(centre.y,-.139,.049)
    const cz=clamp(centre.z,.061,.154)
    const side=clamp(cx/.079,-1,1)
    const cross=clamp(.94*dx-.43*side,-1,1)
    const under=smoothstep(dy,.16,.79)*(1-smoothstep(cy,-.091,-.004))
    const low=1-smoothstep(cy,-.103,-.012)
    const energy=clamp(hit.force,0,1.58)*(.36+.64*hit.square)*(1-smoothstep(age,13,duration))
    // The broad, yielding knuckle face loads before the jaw hinge. The
    // pad releases while the lifted cheek is still travelling. The return
    // is underdamped, with a slower period for the mandible.
    const press=(macro?1.32:1)*energy*(.28*preload+.72*smoothstep(age,0,1.18))*Math.exp(-.121*Math.max(0,age-1.31)**2)
    const flex=(macro?1.22:1)*energy*Math.sin(.599*age)*Math.exp(-.153*age)
    const hinge=energy*Math.sin(.469*age)*Math.exp(-.129*age)*(.51+.49*low)
    const lipLag=energy*Math.sin(.926*age)*Math.exp(-.195*age)
    const release=energy*bell(age-4.57,1.86)
    const crush=smoothstep(energy,.56,1.27)
    const jawX=cross*(.033+.009*crush)*hinge
    const jawY=(.035*under-.011)*hinge-.013*release
    const pad=.063+.014*hit.square
    const limit=(macro?.056:.046)+.011*crush
    state.pressure.set(cx,cy,press,Math.max(0,flex+.5*release))
    state.shear.set(cross,under,age,energy)
    state.peak=0
    let nearest=Infinity
    for(const v of used){
      const p=v.i*3
      const x=v.x-cx,y=v.y-cy,z=v.z-cz
      const axial=x*dx+y*dy-z*dz
      const distanceSq=x*x+y*y+z*z
      const d=Math.sqrt(Math.max(0,distanceSq-.46*axial*axial))
      const local=clamp(.5+v.x*side*6.6,0,1)
      const seat=bell(d,pad)*v.compliance
      const load=press*seat
      // Volume displaced from the contact patch forms a moving ridge,
      // strongest towards the cheekbone, then travels to the far cheek.
      const rim=press*bell(d-pad,macro?.04:.033)*v.mobileSkin
      const transit=age-d*(macro?19:29)
      const wave=transit>0?(macro?1.58:1)*energy*bell(d,.194)*Math.sin(transit*1.42)*Math.exp(-.297*transit):0
      const roll=wave*v.cheek
      const slide=flex*(.73*v.buccal+.47*v.cheek+.34*v.lip)*(1+.22*crush)
      const purse=lipLag*v.lip
      const tuck=v.fold*local*press
      const opposite=(1-local)*v.cheek*flex
      // The infraorbital rim stops the cheek from climbing through
      // the lid, especially during an uppercut.
      const lift=local*v.cheek*(.0087*press+.005*flex)*(1-.79*under)
      const opening=v.lower*v.lip*(.018*release+.005*lipLag)
      tmp.set(
        (.024*dx-.009*side)*load+.069*x*rim+jawX*v.jaw+
          cross*(.023*slide+.008*purse+.010*opposite)+.052*x*roll,
        (.015*dy+.002)*load+.052*y*rim+jawY*v.jaw+lift+
          (.012*under+.005*local)*slide+.0035*roll-opening,
        -(.012+.014*dz)*load+.009*rim+.0129*wave*v.compliance+
          .006*roll+.014*opposite-.007*tuck-.009*hinge*v.jaw-.009*purse
      )
      // Smooth saturation avoids a moving hard contour at the travel limit.
      if(tmp.y>0){
        const clearance=.0005+Math.max(0,.021-v.y)*.378
        tmp.y*=1/Math.sqrt(1+(tmp.y/clearance)**2)
      }
      const q=tmp.lengthSq()/(limit*limit)
      tmp.multiplyScalar(1/Math.sqrt(Math.sqrt(1+q*q)))
      state.peak=Math.max(state.peak,tmp.length())
      pos[p]+=tmp.x;pos[p+1]+=tmp.y;pos[p+2]+=tmp.z
      if(distanceSq<nearest){
        nearest=distanceSq
        state.point.fromArray(pos,p)
      }
    }
    shade()
  }
  // Each selection starts from the author's normals, never the last
  // opponent's cheek. Store the individual surface before any recoil.
  function rebase(authored){
    saved.set(rest)
    baseN.set(authored)
    shade()
    for(const v of used){
      const p=v.i*3
      v.x=position.array[p]
      v.y=position.array[p+1]-8.03*.159
      v.z=position.array[p+2]-.59*.159
      for(let i=p;i<p+3;i++)baseN[i]=normal.array[i]
    }
  }
  return {restore,apply,state,rebase}
}
