import * as T from 'three'
import {floor,clamp,smooth,mix} from './surf.mjs'

const V=(...xyz)=>new T.Vector3(...xyz)
// Separate the body frame from the moving deck. The stance at release is
// preserved, so an off-balance turn and a hard landing start differently.
export function tumble(s,root,hip,face){
 const {age:t,impact,origin,landing,lip,wash=0}=s
 const a=t/impact,entry=clamp(a),drag=1-Math.exp(-4.8*Math.max(0,t-impact))
 const curl=smooth(.08,.89,a),rise=smooth(1.17,2.5,t)
 const current=wash*smooth(.61,1.28,t)
 const left=(lip?.74:landing?.43:.64)+.095*current
 const reach=(lip?.49:landing?.77:.52)
 const x=hip.x-left*(.76*entry+.24*curl+.36*drag)+.14*rise
 const z=hip.z-reach*(.72*entry+.28*curl+.38*drag)+.16*rise
 const surface=floor(x)
 // Gravity accelerates the pelvis into the face. Water damps that same
 // downward velocity, then buoyancy raises the swimmer below the board.
 const drop=hip.y-surface+.025
 const progress=entry*(.13+.87*entry)
 const y=hip.y-progress*drop-1.87*drop*drag/(impact*4.8)+.43*rise
 const centre=V(x,y,z)
 const roll=(lip?.87:landing?.43:.69)*smooth(0,1.33,a)-.24*rise
 const pitch=-(landing?1.22:.98)*smooth(.02,1.22,a)-.49*drag+.57*rise
 root.rotation.set(pitch-.089*current*drag,.24*curl+(.21+.28*current)*drag,roll+.18*current*drag,'YXZ')
 root.position.copy(centre).sub(hip.clone().applyQuaternion(root.quaternion))
 root.updateMatrixWorld(true)
 const head=root.localToWorld(face.clone())
 return {root,head,centre,release:smooth(.02,.59,a),brace:smooth(.07,.81,a),rise,drag,t}
}

// Lift one heel, draw up the other knee, then extend the legs in the wash.
export function kick(fall,leg,i,socket,board){
 const {release,drag,t}=fall
 const flex=smooth(.14,.5,t)*(1-drag)
 const loose=i?release:smooth(.11,.47,t)
 const heel=leg.foot
 const offset=V(0,.067,.049)
 const ankle=heel.localToWorld(offset.clone())
 const beat=Math.sin(7*t+i*Math.PI)*drag
 const target=socket.clone().add(V((i?.11:-.07)+.05*beat,-.61-.13*drag+.16*flex+.04*beat,
   (i?.32:-.14)+beat*.23+.06*flex))
 ankle.lerp(target,loose)
 // Sliding soles clear the raised rail before the lower leg can sink.
 // Work in the moving board frame, then solve the knee from this ankle.
 if(t<.63){
   const p=ankle.applyMatrix4(fall.toDeck)
   const lift=smooth(0,.09,t)
   p.x-=(i?.38:.26)*smooth(.01,.28,t)*(1-smooth(.32,.63,t))
   const edge=smooth(.54,.32,Math.abs(p.x))*smooth(1.18,.9,Math.abs(p.z))
   const support=(i?.132:.124)+.072*lift
   p.y+=Math.max(0,support-p.y)*edge*(1-smooth(.47,.63,t))
   ankle.applyMatrix4(fall.toDeck.clone().invert())
 }else{
   // During the flutter kick the sole can approach the underside again.
   const p=ankle.applyMatrix4(fall.toDeck)
   const hull=smooth(.68,.31,Math.abs(p.x))*smooth(1.29,.91,Math.abs(p.z))
   p.y-=Math.max(0,p.y+.24)*hull*smooth(.63,.85,t)
   ankle.applyMatrix4(fall.toDeck.clone().invert())
 }
 const rest=board.quaternion.clone().multiply(leg.plant)
 rest.slerp(new T.Quaternion().setFromEuler(new T.Euler(-.74*drag-.43*flex,i?-.8:-.65,.23*beat)),loose)
 heel.quaternion.copy(board.quaternion).invert().multiply(rest)
 heel.position.copy(board.worldToLocal(ankle.clone().sub(offset.applyQuaternion(rest))))
 heel.updateMatrixWorld()
 return ankle
}

// A protective reach precedes the head. The elbows soften as the arms sweep
// back. In first person place the cuffs below the eye, clear of the near plane.
export function brace(fall,pov,i,portrait,shoulder,palm,hand){
 const {root,head,brace,drag,t,rise}=fall,sign=i?1:-1
 const sweep=drag*(.5+.5*Math.sin(4.7*t+sign*.47))
 const extend=brace*(i?smooth(.03,.31,t):1)
 const target=V(),rot=new T.Quaternion()
 if(pov){
   target.copy(head).add(V(sign*(.323-.163*portrait+(.135-.092*portrait)*sweep)-(.105+.063*portrait)*brace,
     -.32+.31*drag+.25*rise-.085*sweep-.05*i,-.51-.078*drag+.076*sweep+.049*i))
   root.worldToLocal(target)
   rot.copy(root.quaternion).invert().multiply(new T.Quaternion().setFromEuler(
     new T.Euler(-.52+.98*drag+.24*rise,.21-sign*.23,sign*(.66+.54*sweep))))
 }else{
   const start=root.localToWorld(shoulder.clone())
   target.copy(start).add(V(.24*sign-.16,.49*drag-.37+.17*rise,-.48+.31*sweep))
   target.sub(start).setLength(.58-.095*sweep).add(start)
   root.worldToLocal(target)
   const dir=target.clone().sub(shoulder).normalize()
   rot.setFromUnitVectors(V(0,0,-1),dir).multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),sign*.64))
 }
 palm.lerp(target,extend)
 hand.group.quaternion.slerp(rot,extend)
 hand.flex(.32+.21*sweep,.68-.33*sweep,0,sign+5*t)
}

export function followFall(camera,s,pose,pov,reduced,portrait){
 const {head,centre,drag,rise,t}=pose
 const a=t/s.impact,move=smooth(0,.63,a),ease=smooth(0,1.17,a)
 const roll=reduced?0:1
 const from=camera.quaternion.clone()
 if(pov){
   const eye=head.clone().add(V(.022,.073,.045))
   camera.position.lerp(eye,move)
   camera.lookAt(eye.x-.41,eye.y-(.22+.58*roll)*(1-drag)+.31*drag+.51*rise,eye.z-1.22)
   camera.rotateZ(roll*(.28*ease-.41*drag+.091*rise))
   camera.fov=mix(camera.fov,86+18*portrait,ease)
 }else{
   // Hold above the impact until the wake blooms, then follow the swimmer.
   const dive=smooth(s.impact+.21,s.impact+.74,t)
   const outside=centre.x-1.19-.52*ease+.19*portrait
   // Stay inside the barrel, on the open side of the descending curtain.
   const x=s.lip?mix(Math.max(-.47,centre.x-.33),outside,smooth(s.impact+.39,s.impact+1.24,t)):outside
   const y=mix(floor(centre.x)+.89+.19*ease,Math.min(-.78,centre.y-.14)-.16*rise,dive)
   camera.position.lerp(V(x,y,2.42+1.16*portrait+.19*drag-(s.lip?.32:0)*(1-dive)),move)
   camera.lookAt(centre.x-.08+.29*portrait,mix(centre.y+.18,floor(centre.x)+.13,drag*(1-.68*dive)),centre.z-.18)
   camera.fov=mix(camera.fov,52+21*portrait,ease)
   camera.rotateZ(.047*roll*Math.sin(4.7*t))
 }
 camera.quaternion.slerpQuaternions(from,camera.quaternion.clone(),move)
}
