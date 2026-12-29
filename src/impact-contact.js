import * as T from 'three'
import {padEdge} from './props.js'
import {packets,support} from './puerto/support.mjs'
import {ramp,shoulderAt,solveArm} from './vision/arm.mjs'
import {ringWorld} from './vision/ring.mjs'

// The support planes give the line of approach. A mouth, a cheek pushed
// in by the blow or the hollow under the ribs is not convex. Project the
// two actual surfaces along that line to include the depth of the hollow.
// Scratch space lives for one insert. Only the leading 6 cm need sampling.
const width=96
const leatherBounds=new WeakMap()
function padSlot(part,x,y,z,t,best){
  const attr=part.geometry.attributes.position,p=attr.array
  let saved=leatherBounds.get(attr)
  if(!saved||saved.version!==attr.version){
    saved={version:attr.version,box:packets(p)}
    leatherBounds.set(attr,saved)
  }
  return support(p,p.length,saved.box,x,y,z,t,best)
}
function surfaceGap(shot,parts,skin,axis,tip,plane,register){
  const scratch=shot.patch??={
    height:new Float32Array(width*width),
    projected:new Float32Array(shot.surface.length)
  }
  const {height,projected}=scratch
  height.fill(-Infinity)
  const u=new T.Vector3(0,1,0)
  if(Math.abs(axis.y)>.9)u.set(1,0,0)
  u.cross(axis).normalize()
  const v=axis.clone().cross(u),t=new T.Vector3()
  const origin=t.clone().setFromMatrixPosition(parts[0].matrixWorld)
  origin.addScaledVector(axis,tip.dot(axis)-origin.dot(axis))
  let best=Infinity,triangle=-1,s=0,t0=0
  function project(mesh,leather){
    const {geometry:g}=mesh,idx=g.index.array
    const pos=leather?g.attributes.position.array:shot.vertices
    for(let i=0;i<pos.length;i+=3){
      if(!leather&&!Number.isFinite(pos[i])){
        projected[i+2]=Infinity
        continue
      }
      t.fromArray(pos,i)
      if(leather)t.applyMatrix4(mesh.matrixWorld)
      t.sub(origin)
      const z=projected[i+2]=t.dot(axis)
      if(leather?z<-.075:z>plane+.075)continue
      projected[i]=width/2+240*t.dot(u)
      projected[i+1]=width/2+240*t.dot(v)
    }
    for(let j=0;j<idx.length;j+=3){
      const i=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
      const z=projected[i+2],zb=projected[b+2],zc=projected[c+2]
      if(leather?Math.min(z,zb,zc)<-.075:Math.max(z,zb,zc)>plane+.075)continue
      const x=projected[i],y=projected[i+1]
      const a=projected[b]-x,h=projected[b+1]-y,k=projected[c]-x,l=projected[c+1]-y
      const det=a*l-k*h
      if(Math.abs(det)<1e-8)continue
      const x0=Math.max(0,Math.ceil(x+Math.min(0,a,k))),x1=Math.min(width-1,x+Math.max(0,a,k))
      const y0=Math.max(0,Math.ceil(y+Math.min(0,h,l))),y1=Math.min(width-1,y+Math.max(0,h,l))
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const p=((col-x)*l-(row-y)*k)/det,q=(a*(row-y)-h*(col-x))/det
        if(p<0||q<0||p+q>1)continue
        const depth=z+p*(zb-z)+q*(zc-z),at=row*width+col
        if(leather)height[at]=Math.max(height[at],depth)
        else if(depth-height[at]<best){
          best=depth-height[at]
          if(register){triangle=j;s=p;t0=q}
        }
      }
    }
  }
  for(const part of parts)project(part,true)
  project(skin,false)
  if(register&&triangle>=0){
    // The swept volume is useful for scoring but does not know where a
    // twisted rib cage first meets the knuckles. Preserve the barycentric
    // address on the skin before recoil changes the supporting triangle.
    const {index,attributes:{position}}=skin.geometry
    const patch=shot.touch=new T.Vector3().fromBufferAttribute(position,index.getX(triangle))
    patch.multiplyScalar(1-s-t0)
      .addScaledVector(t.fromBufferAttribute(position,index.getX(triangle+1)),s)
      .addScaledVector(t.fromBufferAttribute(position,index.getX(triangle+2)),t0)
    if(shot.study?.kind==='bone'){
      shot.costal=true
      // A central or low contact catches abdominal tissue. Don't send
      // a cortical cue through a rib above the glove's loaded surface.
      if(Math.abs(patch.x)<.119||patch.y<.589)shot.study.kind='tissue'
    }
  }
  return Number.isFinite(best)?Math.min(best,plane+.055):plane
}

// The physics sweep records the first contact of the reference volumes.
// In the macro insert the shaped mitt and the moving cheek or ribs can
// already be centimetres apart. Find their support planes in world space.
// This is strictly a presentation constraint on the archived strike.
export function pressContact(shot,player,home,away){
  const {hit}=shot,age=Math.max(0,shot.age)
  if(age>=(shot.tracked?3.49:5.8))return player
  const pressure=.0011+.0024*ramp(age,0,.39)
  const k=hit.side<0?0:1,arm=player.arms[k]
  if(!arm)return player
  const skin=away.body,geo=skin.geometry
  const {position,skinIndex,skinWeight}=geo.attributes
  const mark=new T.Vector3(...ringWorld(hit.point))
  const v=new T.Vector3(),tip=new T.Vector3()
  const points=shot.surface??=new Float32Array(position.count*3)
  const vertices=shot.vertices??=new Float32Array(points.length)
  vertices.fill(Infinity)
  let count=0
  skin.updateWorldMatrix(true,true)
  // Most of the head shares a single bone. Apply its composed transform
  // once per pose, retaining the same morphs as the rendered face. The
  // jaw/neck border and the flexing torso still use all skin weights.
  const skull=shot.skull??=new T.Matrix4()
  if(hit.high)skull.multiplyMatrices(skin.matrixWorld,skin.bindMatrixInverse)
    .multiply(skin.skeleton.bones[5].matrixWorld).multiply(skin.skeleton.boneInverses[5]).multiply(skin.bindMatrix)
  for(let i=0;i<position.count;i++){
    const index=skinIndex.getX(i)
    if(hit.high?index!==5:index>=5)continue
    if(hit.high&&skinWeight.getX(i)===1)T.Mesh.prototype.getVertexPosition.call(skin,i,v).applyMatrix4(skull)
    else skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld)
    if(v.distanceToSquared(mark)>.34**2)continue
    v.toArray(points,count);count+=3
    v.toArray(vertices,3*i)
  }
  if(!count)return player
  const boxes=shot.bounds=packets(points,count,shot.bounds)
  const axis=mark.clone().sub(v.set(...ringWorld(arm.fist))).normalize()
  // A keyed fist follows the knockdown farther than its initial mark.
  // Seed the search with the moving head or with the front of the ribs,
  // otherwise the direction can reverse while the leather is loaded.
  if(!shot.tracked){
    if(hit.high)axis.copy(away.focusPoint).sub(v).normalize()
    else axis.set(-.3*hit.side,.16,-1).normalize()
  }
  if(axis.lengthSq()<.99)return player
  const forward=axis.clone(),dx=axis.clone().cross(Math.abs(axis.y)<.85?v.set(0,1,0):v.set(1,0,0)).normalize()
  const dy=forward.clone().cross(dx)
  const step=(parts,register=false)=>{
    // The gap is continuous even as the leading leather or skin vertex
    // changes. Follow its slope over a narrowing cone, never the vector
    // to one winning vertex. This prevents jumps on the cheek or seams.
    const gap=(x,y)=>{
      axis.copy(forward).addScaledVector(dx,x).addScaledVector(dy,y).normalize()
      padEdge(parts,axis,1,tip,padSlot)
      const j=support(points,count,boxes,-axis.x,-axis.y,-axis.z)
      const low=points[j]*axis.x+points[j+1]*axis.y+points[j+2]*axis.z
      return low-tip.dot(axis)
    }
    let x=0,y=0
    for(let r=.46;r>.021;r*=.5){
      const center=gap(x,y)
      const shift=(a,b)=>r*T.MathUtils.clamp((b-a)/Math.max(.036*r,2*(2*center-a-b)),-1,1)
      const sx=shift(gap(x-r,y),gap(x+r,y))
      const sy=shift(gap(x,y-r),gap(x,y+r))
      x+=sx;y+=sy
    }
    const plane=gap(x,y)
    return surfaceGap(shot,parts,skin,axis,tip,plane,register)
  }
  if(!shot.tracked){
    const fitted={...arm,fist:arm.fist.slice()}
    const falloff=1-ramp(age,4.1,5.8)
    for(let pass=0;pass<2;pass++){
      const gap=step(home.padSurface(hit.side,fitted,player))
      // Stop chasing a separating face on recovery. Continue to exclude
      // the leather from tissue until the padding has actually cleared.
      const extend=.061*(1-ramp(age,1.9,2.9))
      const delta=T.MathUtils.clamp(gap+pressure,-.16,extend)*falloff
      if(Math.abs(delta)<.00012)break
      fitted.fist[0]+=axis.x*delta/1.58
      fitted.fist[1]+=axis.y*delta/1.48
      fitted.fist[2]-=axis.z*delta/1.58
    }
    const arms=player.arms.slice()
    arms[k]=fitted
    return {...player,arms}
  }
  // The shutter stops with the cushion still under compression. Release
  // after the hold, before the tracked guard starts to come back up.
  const weight=1-ramp(age,1.94,3.49)
  const shoulder=shoulderAt(player,hit.side)
  const target=arm.fist.slice()
  const fitted={...arm}
  const baseline=step(home.padSurface(hit.side,arm))
  // Follow through under load. Re-evaluate after solving the elbow,
  // because pronation changes which part of the leather leads.
  const seat=Math.max(-.047,Math.min(.145,baseline+pressure))*weight
  let delta=seat
  for(let pass=0;pass<2;pass++){
    target[0]+=axis.x*delta/1.58
    target[1]+=axis.y*delta/1.48
    target[2]-=axis.z*delta/1.58
    Object.assign(fitted,solveArm(shoulder,target,arm.elbow,hit.side,1))
    if(pass===0){
      delta=step(home.padSurface(hit.side,fitted),!hit.high&&!shot.touch)-(baseline-seat)
      delta=T.MathUtils.clamp(delta,-.016,.016)*weight
    }
  }
  // An almost straight arm still receives a pole correction from IK,
  // even at zero displacement. Release that rotation with the pressure,
  // including any radial clamp, so the next free pose is continuous.
  if(weight<1)for(let j=0;j<3;j++){
    fitted.elbow[j]=T.MathUtils.lerp(arm.elbow[j],fitted.elbow[j],weight)
    fitted.fist[j]=T.MathUtils.lerp(target[j],fitted.fist[j],weight)
  }
  const arms=player.arms.slice()
  arms[k]=fitted
  return {...player,arms}
}
