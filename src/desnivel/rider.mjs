import {Vector3,Quaternion,Euler} from 'three'
import {clamp,elevation,center} from './race.mjs'

const V=(...x)=>new Vector3(...x)
export const lengths=[.318,.305,.411,.405]
// Intersección de dos esferas de longitudes constantes. El plano de
// flexión sigue el torso, manteniendo la rodilla por delante del pedal.
export function bend(a,b,guide,first,last){
  const dir=b.clone().sub(a),d=Math.max(.001,dir.length())
  dir.multiplyScalar(1/d)
  const l=clamp(d,Math.abs(first-last)+.0001,first+last-.0001)
  const u=(first**2-last**2+l*l)/(2*l)
  const pole=guide.addScaledVector(dir,-guide.dot(dir))
  if(pole.lengthSq()<1e-7)pole.crossVectors(dir,Math.abs(dir.y)<.9?V(0,1,0):V(1,0,0))
  return a.clone().addScaledVector(dir,u).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,first**2-u*u)))
}

// Las posiciones son locales al cuadro, antes de orientar la bici en la pista.
export function riderPose(r,whip,frame,profile){
  const {tuck,brake,shock,load,steer,crank}=r
  const flight=r.air?clamp(r.flight/5)*clamp((r.vy+12)/5):0
  const breath=.004*Math.sin(r.t*4.3)*(1-.85*flight)
  const hip=V(.089*whip,profile.height-.104*tuck-.152*shock-.061*load+.043*flight+breath,
    profile.back+.095*brake+.074*flight+.063*shock)
  const spine=new Euler(-profile.reach-.22*tuck+.17*brake+.20*flight,.35*whip,-.26*whip+.12*r.lean)
  const q=new Quaternion().setFromEuler(spine)
  const grip=new Euler(0,-steer*.27,-steer*.08,'YXZ')
  const limbs=[-1,1].map(side=>{
    const hand=V(.41*side,.03,.103).applyEuler(grip).add(V(0,1.02,-.435)).add(frame)
    const shoulder=V(.205*side,.444,0).applyQuaternion(q).add(hip)
    const pedal=V(side*.169,.35+.15*side*Math.sin(crank),.1+.15*side*Math.cos(crank)).add(frame)
    const ankle=pedal.clone().add(V(0,.088,.043))
    const socket=hip.clone().add(V(.105*side,0,0))
    return {side,shoulder,hand,pedal,ankle,socket}
  })
  // Ceder desde la cintura antes de estirar el codo al frenar o cruzar la bici.
  for(let pass=0;pass<3;pass++)for(const {hand,shoulder} of limbs){
    const d=hand.distanceTo(shoulder)
    if(d>lengths[0]+lengths[1]-.006){
      const move=hand.clone().sub(shoulder).multiplyScalar(1-(lengths[0]+lengths[1]-.006)/d)
      hip.add(move)
      for(const limb of limbs){limb.shoulder.add(move);limb.socket.add(move)}
    }
  }
  for(const limb of limbs){
    const {side,shoulder,hand,ankle,socket}=limb
    limb.elbow=bend(shoulder,hand,V(side*profile.elbow,-.55,.69-.19*flight),lengths[0],lengths[1])
    limb.knee=bend(socket,ankle,V(side*profile.knee+.10*whip,.06,-1),lengths[2],lengths[3])
  }
  return {hip,spine,limbs}
}

// Longitud de arco del recorrido. Usar siempre la misma fase al rebobinar.
const travel=new Float64Array(1321)
for(let i=1;i<travel.length;i++)travel[i]=travel[i-1]+Math.hypot(1,center(i)-center(i-1),elevation(i)-elevation(i-1))
export function wheelAngle(s){
  const m=clamp(s,0,1319),k=Math.floor(m)
  return -(travel[k]+(travel[k+1]-travel[k])*(m-k))/.37
}
