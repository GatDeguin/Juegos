import {Vector3,Quaternion,Euler} from 'three'
import {clamp,center,heading,grade,surface,half,lip,catchAt,split,fallTime,mix} from './race.mjs'
import {bend,lengths} from './rider.mjs'

const V=(...a)=>new Vector3(...a)
const turn=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
export function ease(a,b,t){
  const f=clamp((t-a)/(b-a))
  return f*f*(3-2*f)
}
const slide=(speed,t,stop)=>{
  const u=Math.min(t,stop)
  return speed*u*(1-.5*u/stop)
}
export function graze(r){
  if(!r.graze)return 0
  const f=clamp((r.t-r.graze.at)/.32)
  return r.graze.force*Math.sin(2*Math.PI*f)*(1-f)**2
}
export const fallSpeed=r=>r.fall?r.v*(1-ease(0,r.fall.kind==='block'?.33:.89,r.t-r.fall.at)):r.v

// Cotas del cruce de city.js. Una salida del puente tiene suelo debajo
// del tablero y el techo del tranvía intercepta los saltos más cortos.
function floor(s,x){
  if(s>=lip&&s<catchAt&&x>=split)return s>=755.55?42.18:39.04
  return surface(s,x)
}
function place(s,x){
  x=clamp(x,-half(s)+.58,half(s)-.58)
  return V(center(s)+x,floor(s,x),-s)
}

// Dos trayectorias a partir del mismo instante de impacto. No integran
// por fotograma, por lo que un cambio de vista no altera la trayectoria.
export function fallFrame(r){
  const {kind,side,at,height,hit}=r.fall
  const t=clamp(r.t-at,0,fallTime),block=kind==='block',wall=kind==='wall'
  const drop=kind==='drop',gap=drop||kind==='short'
  const speed=clamp(r.v/19.8),normal=clamp(Math.abs(r.vx)/7.2)
  const force=.42+.58*(wall?.55*speed+.45*normal:speed)
  const release=ease(.04,.23,t)
  const land=ease(hit-.29,hit,t),after=Math.max(0,t-hit)
  const bounce=.099*force*Math.sin(Math.PI*clamp(after/.21))*(1-clamp(after/.21))
  const facing=heading(r.s)
  const out=side*ease(.005,.79,t)
  const advance=gap?Math.min(9.5,r.v*.58):wall?Math.max(4,r.v*.49):4.7+speed*2.4
  const roof=kind==='short'&&r.s>=755.55&&r.s<catchAt
  const run=gap?Math.max(0,(roof?756.91:754.28)-r.s):Infinity
  const riderS=r.s+Math.min(run,slide(advance,t,1.08))
  const bikeS=block?r.s-.62*ease(0,.77,t):r.s+Math.min(run,slide(advance*(wall?.73:.81),t,1))
  const drift=gap?Math.min(1.2,Math.max(.3,Math.abs(r.vx)*.3)):(wall?2.37:1.57)*force
  const recoil=wall?side*(.19+.27*normal)*ease(0,.16,t)*(1-ease(.16,.7,t)):0
  const riderX=r.x+out*drift+recoil, bikeX=r.x+out*(wall?1.06:block?.66:-.49)
  const pilot=place(riderS,riderX),bike=place(bikeS,bikeX)
  if(gap&&r.s<catchAt){
    // No atravesar lateralmente el puente al caer desde el borde.
    for(const point of [pilot,bike]){
      point.x=Math.max(split+.41,point.x)
      point.y=roof?42.18:39.04
    }
    if(roof){
      const edge=3.06+(r.s-750)*.195-3.55
      bike.x=mix(r.x,Math.max(edge+.48,bikeX),release)
      pilot.x=mix(r.x,Math.max(edge+1.72,riderX),release)
    }
  }
  const roll=side*(block?1.29:1.34)*ease(block?.18:.015,hit,t)
  const kick=block?Math.sin(Math.PI*clamp(t/.63))*force:0
  const tire=turn(grade(bikeS)-kick*1.21-(gap?.87*Math.sin(Math.PI*clamp(t/hit)):0),
    -heading(bikeS)-side*(block?1.13:.78)*ease(0,.76,t),-roll+side*bounce*1.72)
  const rider=turn(gap&&riderS<catchAt?0:grade(riderS),-heading(riderS)-side*.36*ease(0,.6,t),0)
  // Conservar el neumático delantero como pivote del vuelco frontal.
  // Los demás apoyos limitan el balanceo en los adoquines y el peralte.
  const axis=V(1,0,0).applyQuaternion(tire)
  const radius=.34*Math.sqrt(Math.max(0,1-axis.y**2))+.033
  // Cada apoyo tiene una cota distinta en pendiente. Comparar ambos ejes
  // con la cota central elevaba de golpe la rueda al empezar el vuelco.
  const support=(x,y,z,clearance)=>{
    const p=V(x,y,z).applyQuaternion(tire)
    const s=bikeS-p.z
    const rise=gap?0:floor(s,bike.x+p.x-center(s))-bike.y
    return rise+clearance-p.y
  }
  const lift=Math.max(...[.61,-.65].map(z=>support(0,.37,z,radius)),
    ...[-.45,.45].map(x=>support(x,1.02,-.337,.035)))
  bike.y+=lift+bounce
  if(block)bike.z+=.49*kick
  const floorHeight=pilot.y
  const air=r.air||gap
  if(air){
    const ballistic=r.y+Math.min(r.vy,2)*t-7.3*t*t
    bike.y=Math.max(bike.y,ballistic)
    pilot.y=Math.max(pilot.y,ballistic)
  }
  if(block)pilot.y+=(.54+height*.34)*Math.max(0,4*(t/hit)*(1-t/hit))
  pilot.y+=bounce
  const grain=wall?.07:block?.16:hit
  return {t,side,block,wall,gap,force,release,land,bounce,hit,grain,bike,tire,pilot,rider,floorHeight,
    yaw:facing,spin:slide(r.v,t,block?.51:.94)/.37}
}

// Los brazos se sueltan a distinto tiempo. Tras el vuelo las manos buscan
// el piso, se flexionan los codos y las botas salen de los pedales.
export function brace(pose,fall){
  const {t,side,block,wall,land,hit}=fall
  const reach=ease(.01,hit*.78,t)
  const tuck=ease(hit-.11,hit+.07,t)
  const roll=(wall?.82:.47)*side*ease(.08,hit,t)
  const bendAt=block?.26:.19
  const hip=pose.hip
  hip.y=mix(hip.y,.22,ease(.06,hit,t))
  hip.z=mix(hip.z,.07,reach)
  hip.x=mix(hip.x,0,reach)
  const back=turn(-1.41+.28*land+.11*tuck,-side*.12,0)
    .multiply(turn(0,-roll,0))
  const spine=new Quaternion().setFromEuler(pose.spine).slerp(back,ease(0,hit*.58,t))
  pose.spine.setFromQuaternion(spine)
  for(const joint of pose.limbs){
    const {side:a,hand,ankle,socket,shoulder}=joint
    const lead=side===a
    const free=ease(lead?.045:.075,bendAt+(lead?0:.044),t)
    const foot=ease(.04,.32,t)
    socket.set(.105*a,0,0).applyQuaternion(spine).add(hip)
    shoulder.set(.205*a,.444,0).applyQuaternion(spine).add(hip)
    const target=V(a*(.19+.11*land),-.28-.14*reach,-.39-.06*(lead?1:0))
    target.add(shoulder)
    target.y=mix(Math.max(.09,target.y),.095+.09*(!lead)*tuck,land)
    hand.lerp(target,free)
    ankle.lerp(V(a*(lead?.32:.18),.13+(lead?.49:.19)*(1-land),lead?.68:.842),foot)
    for(const [from,to,len] of [[shoulder,hand,lengths[0]+lengths[1]],[socket,ankle,lengths[2]+lengths[3]]]){
      const d=from.distanceTo(to)
      if(d>len-.008)to.lerp(from,1-(len-.008)/d)
    }
    joint.elbow=bend(shoulder,hand,V(a*.85,-.44+.91*land,.75),lengths[0],lengths[1])
    joint.knee=bend(socket,ankle,V(a*(.23+.7*foot),.06-.25*land,-1),lengths[2],lengths[3])
    joint.free=free
  }
  return pose
}
