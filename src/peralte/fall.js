// Datos inmutables por golpe. Tanto la cámara como la repetición reconstruyen
// cada fase desde el tiempo de carrera, incluso si hubo pausa a mitad del golpe.
export const duration=2.42
export const landing=kind=>kind==='cone'?.46:.38
const clamp=t=>Math.min(1,Math.max(0,t))
function ease(a,b,t){
  const x=clamp((t-a)/(b-a))
  return x*x*(3-2*x)
}
export function trip(r,kind,side,speed,emit){
  r.fall={kind,side,t:r.t,x:r.x,speed,tuck:r.tuck}
  r.falls++;r.chain=0
  r.safeUntil=r.t+duration+1.45
  emit('fall')
}

export function sliding(r,dt,emit){
  const f=r.fall,t=r.t-f.t,hit=landing(f.kind)
  if(t<hit&&t+dt>=hit)emit('land')
  const age=t+dt
  const nextX=f.x*(1-.38*ease(0,.98,age)-.57*ease(1.48,2.28,age))
  r.vx=(nextX-r.x)/dt;r.x=nextX
  r.edge=false
  r.v=f.speed*Math.exp(-age*1.97)+6*ease(1.68,duration,age)
  r.shake=0
  r.tuck=f.tuck*(1-ease(0,.28,age))+.65*ease(1.55,1.85,age)*(1-ease(1.85,duration,age))
  r.brake=0;r.slide=0
  const damp=Math.exp(-dt*9)
  for(const k of ['roll','turn','steer','load'])r[k]*=damp
  if(age>=duration){
    r.fall=null;r.vx=0
    emit('recover')
  }
}
export function fallPose(r,stable){
  if(!r.fall)return null
  const {t:start,side,kind}=r.fall
  const t=Math.max(0,r.t-start),hit=landing(kind),skid=kind==='edge'
  const down=clamp(t/hit),after=Math.max(0,t-hit)
  const up=ease(1.66,duration,t),touch=down*down
  const drop=touch*(1-up)
  const recoil=Math.sin(32*after)*Math.exp(-after*8)
  const brace=ease(.015,hit-.04,t)*(1-ease(1.72,2.32,t))
  const tilt=ease(.04,hit+.08,t)*(1-ease(1.21,2.35,t))
  const bank=stable?0:-side*((skid?.78:.54)*tilt+.065*recoil)
  const pitch=stable?0:-.31*ease(0,.26,t)+.39*ease(.23,hit+.18,t)-.08*up+.07*recoil
  const blink=ease(1.32,1.58,t)*(1-ease(1.66,1.93,t))
  return {t,side,skid,drop,brace,bank,pitch,blink,recoil,loose:t>=.11&&t<1.62}
}
