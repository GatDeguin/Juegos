import * as T from 'three'
import {clamp,smooth} from './mountain.js'

// First-person joints are solved in the same frame as the real board.
// The stance and boots stay on the deck. The short end of each sleeve
// continues below the lower crop, even when the board crosses the lens.
export function chestRig(a){
 const up=new T.Vector3(0,1,0),m=new T.Matrix4()
 const point=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(m)
 const segment=(obj,from,to)=>{
  const axis=to.clone().sub(from)
  obj.position.copy(from)
  obj.scale.y=axis.length()
  obj.quaternion.setFromUnitVectors(up,axis.normalize())
 }
 // The hidden head and shoulders still cast shadows on the track.
 const hidden=new T.ShaderMaterial({
  colorWrite:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(2.,2.,2.,1.);}',
  fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
 })
 const back=[]
 const hide=obj=>{if(obj.isMesh)back.push([obj,obj.material])}
 a.body.traverse(hide)
 for(const {arm} of a.arms)arm.traverse(hide)
 let inside=false
 function toggle(value){
  if(value===inside)return
  inside=value
  for(const [mesh,mat] of back)mesh.material=value?hidden:mat
 }
 function fit(camera,s,side,lag,stable,across){
  a.root.updateMatrix()
  camera.updateMatrix()
  m.copy(a.root.matrix).invert().multiply(camera.matrix)
  const base=a.deck.parent.matrix
  const lift=clamp(s.air*.86),impact=s.land*4*(1-s.land)
  const tight=clamp(camera.aspect*.76,.47,1)
  for(const {k,boot,upper,lower} of a.legs){
   const ankle=boot.position.clone().add(new T.Vector3(0,.137,0)).applyMatrix4(base)
   const hip=point((k*.116-across*.36)*tight,-.736,.018)
   const knee=hip.clone().lerp(ankle,.51)
   const axis=ankle.clone().sub(hip)
   const bend=Math.sqrt(Math.max(.008,.449**2-axis.lengthSq()*.25))
   axis.normalize()
   const dir=new T.Vector3(side,.13,k*side*.52).applyQuaternion(a.deck.parent.quaternion)
   knee.addScaledVector(dir.addScaledVector(axis,-axis.dot(dir)).normalize(),bend)
   segment(upper,hip,knee);segment(lower,knee,ankle)
  }
  const reach=new T.Vector3(side*.128,.036,0).applyMatrix4(base)
  for(const {k,fore,hand} of a.arms){
   const active=k===side,grab=active?smooth(s.grip):0
   const out=clamp(.19+.51*s.lean*k+.31*s.brake+.23*s.tuck+(.5-.5*across*k)*.365+lift*(active?.28:.54))
   const load=stable?0:.052*lag*k-.044*impact+.032*s.bump
   const elbow=point(k*(.73-.14*out)*tight,-.619+load,-.102)
   const wrist=point(k*(.76-.201*out)*tight,-.565+.336*out+load,-.382-.238*out)
   if(grab){
    const hold=reach.clone().lerp(elbow,.14/Math.max(.16,reach.distanceTo(elbow)))
    wrist.lerp(hold,grab)
   }
   segment(fore,elbow,wrist)
   hand.position.copy(wrist)
   const direction=point(k*(.70-.221*out)*tight,-.545+.325*out+load,-.622-.19*out).sub(wrist).normalize()
   if(grab)direction.lerp(reach.clone().sub(wrist).normalize(),grab).normalize()
   hand.quaternion.setFromUnitVectors(up,direction)
   hand.rotateY(k*.47-side*.32)
  }
 }
 return {toggle,fit}
}
