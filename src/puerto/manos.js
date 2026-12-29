import * as T from 'three'
import {geom} from '../dardos/assets.js'

// A hand, rather than an armature detached from its rest mesh. Source and
// license are shared with La Última Ronda (docs/licencias/ultima-ronda.txt).
let kit
const vector=a=>new T.Vector3(...a)
const up=new T.Vector3(),across=new T.Vector3(),back=new T.Vector3(),basis=new T.Matrix4()
// Per digit limit at pad-to-palm contact on the skinned atlas.
const stops=[0,1,.826,.894,.735,.665]
function clenched(h,orient,par,grip){
  // The shared grip pinches a dart. Close the phalanges around the heel
  // of the palm first, then lay the thumb across the index and middle.
  // Solve once in the hand basis and retain each joint's authored twist.
  const pose=grip.map(q=>q.clone()),world=grip.map(()=>orient.clone())
  const delta=new T.Quaternion(),rest=new T.Vector3(),direction=new T.Vector3()
  const curl=(first,tip,proximal,middle,distal)=>{
    const goals=[proximal,middle,distal]
    for(let j=0;j<3;j++){
      const i=first+j,p=world[par[i]]
      const q=world[i].multiplyQuaternions(p,grip[i]).normalize()
      if(j<2)rest.subVectors(h[i+1],h[i])
      else rest.fromArray(tip)
      rest.normalize().applyQuaternion(q)
      direction.fromArray(goals[j]).normalize()
      q.premultiply(delta.setFromUnitVectors(rest,direction))
      pose[i].copy(p).invert().multiply(q).normalize()
    }
  }
  // Tip axes are from the distal skin vertices of the hand in bind pose.
  curl(9, [25,-192,200],[-.04,.17,1],[-.08,-1,.27],[-.10,-.56,-1])
  curl(13,[-20,-199,180],[0,.075,1],[.02,-1,.13],[.09,-.42,-1])
  curl(17,[-50,-249,143],[0,.02,1],[.02,-1,.06],[.11,-.35,-1])
  curl(21,[-27,-198,81],[-.06,-.04,1],[.10,-1,.06],[.16,-.39,-1])
  curl(5, [63,-180,236],[.38,.31,1],[-.38,.88,.786],[-1,.34,-.11])
  return pose
}
function prepare(){
  const {data,part,hand,skin,normal,f,p,rest,open,grip}=PULSO_HAND
  const B=Uint8Array.from(atob(data),s=>s.charCodeAt(0)).buffer
  const mesh=geom({B},part),pos=mesh.attributes.position
  const h=hand.H.map(vector),w=h[4],ray=vector(f).normalize()
  const palm=vector(p).normalize()
  const side=new T.Vector3().crossVectors(ray,palm).normalize()
  palm.crossVectors(side,ray)
  const align=new T.Matrix4().makeBasis(side,ray,palm).invert()
  const orient=new T.Quaternion().setFromRotationMatrix(align)
  const indices=[],ix=mesh.index.array,at=new T.Vector3()
  const elbow=h[2].clone().sub(w).normalize()
  const keep=i=>at.fromBufferAttribute(pos,i).sub(w).dot(elbow)<.046
  for(let j=0;j<ix.length;j+=3){
    if(keep(ix[j])||keep(ix[j+1])||keep(ix[j+2]))indices.push(ix[j],ix[j+1],ix[j+2])
  }
  mesh.setIndex(indices)
  const load=(b,rgb)=>{
    const tex=new T.TextureLoader().load('data:image/webp;base64,'+b)
    // The first draw can precede image decoding. Supply a neutral normal
    // and the median of the hand atlas without changing shader variants.
    const pixel=new T.DataTexture(Uint8Array.of(...rgb,255),1,1)
    pixel.needsUpdate=true
    tex.anisotropy=4
    return {tex,pixel}
  }
  const map=load(skin,[203,145,112]),normalMap=load(normal,[128,128,255])
  map.pixel.colorSpace=map.tex.colorSpace=T.SRGBColorSpace
  const weights=pose=>hand.names.map(k=>new T.Quaternion(...(pose[k]||[])))
  const hold=weights(grip)
  return {mesh,h,w,orient,par:hand.par,map,normalMap,
    rest:weights(rest),open:weights(open),grip:hold,fist:clenched(h,orient,hand.par,hold)}
}

export function bareHand(parent,s,size=.89){
  if(typeof PULSO_HAND==='undefined')return null
  const {mesh,h,w,orient,par,map,normalMap,rest,open,grip,fist}=kit??=prepare()
  const actor=new T.Group(),flipped=new T.Group()
  actor.add(flipped);parent.add(actor)
  flipped.scale.set(s<0?size:-size,size,size)
  const material=new T.MeshStandardMaterial({color:0xc2a592,map:map.pixel,normalMap:normalMap.pixel,
    normalScale:new T.Vector2(1.05,1.05),roughness:.57})
  const skin=new T.SkinnedMesh(mesh,material)
  skin.name=s<0?'Mano derecha':'Mano izquierda'
  skin.frustumCulled=false;skin.castShadow=skin.receiveShadow=true
  const bones=h.map(()=>new T.Bone())
  for(let i=0;i<bones.length;i++){
    const joint=bones[i],p=par[i]
    if(i<=4){
      joint.quaternion.copy(orient)
      joint.position.subVectors(h[i],w).applyQuaternion(orient)
      flipped.add(joint)
    }else{
      bones[p].add(joint)
      joint.position.subVectors(h[i],h[p])
    }
  }
  flipped.add(skin)
  skin.bind(new T.Skeleton(bones,h.map(pt=>new T.Matrix4().makeTranslation(-pt.x,-pt.y,-pt.z))),new T.Matrix4())
  function aim(goal,direction,palm,curl,spread=0,point=0,close=0){
    if(map.tex.image)material.map=map.tex
    if(normalMap.tex.image)material.normalMap=normalMap.tex
    actor.position.copy(goal)
    up.copy(direction).normalize()
    back.copy(palm).addScaledVector(up,-palm.dot(up)).normalize()
    across.crossVectors(up,back).normalize()
    actor.quaternion.setFromRotationMatrix(basis.makeBasis(across,up,back))
    const thumb=T.MathUtils.smoothstep(close,.51,1)
    for(let i=5;i<bones.length;i++){
      const target=i>=9&&i<=11?point:0
      bones[i].quaternion.copy(rest[i]).slerp(grip[i],curl).slerp(open[i],Math.max(spread,target))
      if(close)bones[i].quaternion.slerp(fist[i],stops[i>>2]*(i<8?thumb:close))
    }
  }
  return {actor,aim,material}
}
