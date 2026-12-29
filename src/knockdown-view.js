import {Vector3} from 'three'
import {fallPose} from './vision/caida.mjs'
import {ramp} from './vision/arm.mjs'

const blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
const ring=([x,y,z])=>[x/1.58,1.68+(y-1.86)/1.48,(1.46-z)/1.58]

// The gloves are rendered by a separate first-person rig, in metres of the
// ring. Transfer each support point from the exact same IK pose as the body.
function floorArms(pose,stance){
  return pose.arms.map(({shoulder,elbow,fist,support},i)=>{
    const a=stance.arms[i]
    const k=pose.blend
    if(!a&&k<.2)return null
    return {
      fist:a?blend(a.fist,ring(fist),k):ring(fist),
      elbow:a?blend(a.elbow,ring(elbow),k):ring(elbow),
      socket:ring(shoulder),load:k,compression:.22*support
    }
  })
}

export function knockdown(f,stance,phase,reduced){
  if(!f?.duel||f.state!=='count'&&f.state!=='end')return null
  const home=f.down==='player',who=home?f.player:f.enemy
  if(who?.action!=='down')return null
  const pose=fallPose(f,home,phase,reduced,home?stance:f.duel.pose)
  if(!pose)return null
  const age=who.t+phase
  return {...pose,home,age,hands:home?floorArms(pose,stance):null}
}

// Keep the view on the boxer, including during a technical knockout. Avoid
// pitching all the way past the overhead lights while looking up from the mat.
export function eyesOnCanvas(c,fall,intensity){
  const {down,eye,forward,up,blend,home}=fall
  if(!home){
    // Save Vega's frame before he steps back and looks down. The gloves,
    // elbows and upper arms must retreat together, with a relaxed guard.
    if(down>0&&fall.age>5){
      const pitch=c.quaternion.clone().setFromAxisAngle(new Vector3(1,0,0),.24*down)
      fall.guard={position:c.position.clone(),quaternion:c.quaternion.clone().multiply(pitch),aspect:c.aspect}
    }
    const focus=new Vector3(...fall.chest).lerp(new Vector3(...fall.head),.37)
    const back=down*.54
    c.position.z+=back
    const front=c.getWorldDirection(new Vector3())
    const aim=focus.sub(c.position).normalize()
    c.lookAt(front.lerp(aim,.90*down).add(c.position))
    return
  }
  const k=Math.min(1,intensity)
  const position=new Vector3(...eye)
  // A small setback keeps the near glove clear as the neck flexes over
  // the planted knee, consistent with the offset used by the live POV.
  position.z+=.24*(1-down)
  position.y=Math.max(.255,position.y)
  c.position.lerp(position,blend)
  const front=c.getWorldDirection(new Vector3())
  const look=new Vector3(forward[0]*.72,forward[1]*(.32+.49*k),Math.min(-.82,forward[2]))
  c.lookAt(front.lerp(look.normalize(),blend).add(c.position))
  const tilt=Math.max(-.23,Math.min(.23,-up[0]))
  c.rotateZ(tilt*blend*k)
}

// Finish the real follow-through before moving the hands with the observer.
// This only changes the coordinate frame of the separate first-person rig.
export function guardView(c,fall){
  const guard=fall?.guard
  if(!guard)return c
  const k=ramp(fall.age,5,17)
  if(k===1)return guard
  return {aspect:c.aspect,position:c.position.clone().lerp(guard.position,k),
    quaternion:c.quaternion.clone().slerp(guard.quaternion,k)}
}

// Widen and recenter in spectator mode so a fallen boxer's head and the
// bracing glove stay clear of the edge. Leave portrait margins for the HUD.
export function atRingside(c,fall,reduced,overShoulder,travel){
  const weight=reduced?1:ramp(fall.down,0,.71)
  const mid=new Vector3(...fall.hip).lerp(new Vector3(...fall.chest),.52)
  const distance=Math.min(1.7,Math.max(1,1.25/c.aspect))
  const direction=c.getWorldDirection(new Vector3())
  const aim=direction.multiplyScalar(overShoulder?2.53:3.89).add(c.position)
  // Look down from above the nearest rope. All four sides remain whole.
  const near=Math.max(0,.54-(travel?.z||0)),left=Math.max(0,travel?.x||0)
  const spot=new Vector3(-3.38*distance,2.41+near*.47+left*.35+(distance-1)*1.86,3.39-.61*near+(distance-1)*.9)
  const center=new Vector3(.15*mid.x,.97,.61*mid.z+.39*.84)
  if(reduced)center.set(0,1,.92)
  c.position.lerp(spot,weight)
  c.lookAt(aim.lerp(center,weight))
  c.fov+=(45+Math.max(0,1.3-c.aspect)*36-c.fov)*weight
  c.updateProjectionMatrix()
}
