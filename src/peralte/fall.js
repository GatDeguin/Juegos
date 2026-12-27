import {physics} from './ragdoll.js'
import {pushEnd,pushForce} from './stance.js'
// Datos inmutables por golpe. Tanto la cámara como la repetición reconstruyen
// cada fase desde el tiempo de carrera, incluso si hubo pausa a mitad del golpe.
export const remount=3.42,duration=remount+pushEnd
// La misma detección alimenta el audio en vivo y al reproducir a ½×.
export function impacts(f,from,to,emit){
  const rig=physics(f)
  if(from<.75)rig.sample(to)
  for(const [i,contact] of rig.contacts.entries()){
    if(from+1e-8<contact.t&&to+1e-8>=contact.t)emit(i?'palm':'land',contact)
  }
}
const clamp=t=>Math.min(1,Math.max(0,t))
function ease(a,b,t){
  const x=clamp((t-a)/(b-a))
  return x*x*(3-2*x)
}
// La tabla termina de rodar al final del arrastre. El piloto gana esos
// metros al acercarse a ella. Sólo vuelve a impulsarse tras montar.
function approach(f,t){
  const reach=1-Math.exp(-2.35*Math.max(0,t-.11))
  return (.9+f.speed*.103)*reach+.38
}
function catchUp(f,t){
  return approach(f,1.48)*ease(1.48,2.88,t)
}
export function boardGap(f,t){
  return .49-1.46*(1-clamp(t/.11))+approach(f,Math.min(t,1.48))-catchUp(f,t)
}
export function trip(r,kind,side,speed,emit){
  r.fall={kind,side,t:r.t,x:r.x,speed,tuck:r.tuck}
  r.pressure=r.brake=0
  r.falls++;r.chain=0
  r.safeUntil=r.t+duration+1.45
  emit('fall')
}

export function sliding(r,dt,emit){
  const f=r.fall,t=r.t-f.t
  impacts(f,t,t+dt,emit)
  const age=t+dt
  const lateral=f.side*(f.kind==='edge'?1.12:.86)
  const nextX=f.x*(1-.38*ease(0,.98,age))-lateral*ease(1.48,3.16,age)
  r.vx=(nextX-r.x)/dt;r.x=nextX
  r.edge=false
  r.launch=age>=remount?Math.min(pushEnd,age-remount):pushEnd
  if(age<remount)r.v=f.speed*Math.exp(-age*1.97)+(catchUp(f,age)-catchUp(f,t))/dt
  else r.v+=(2.6+7.5*pushForce(r.launch))*dt
  r.shake=0
  r.tuck=f.tuck*(1-ease(0,.28,age))+.65*ease(2.21,3.06,age)*(1-ease(3.13,duration,age))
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
  const t=Math.max(0,r.t-start),skid=kind==='edge'
  const rig=physics(r.fall),bones=rig.sample(t)
  const hit=rig.contacts[0]?.t??Infinity
  const after=Math.max(0,t-hit),recoil=Math.sin(35*after)*Math.exp(-after*10)
  const rise=ease(1.36,2.12,t),stand=ease(2.78,remount,t)
  const up=rise*.52+stand*.48,drop=ease(.02,.51-.11*r.fall.tuck,t)*(1-up)
  const brace=ease(.012,.234,t)*(1-rise)
  const twist=Math.atan2(bones.shoulder1.y-bones['shoulder-1'].y,.376)
  const bank=stable?0:(twist*.39-side*((skid?.23:.115)*drop+.056*recoil))*(1-up)
  const pitch=stable?0:-.309*ease(.03,.24,t)+.245*ease(.28,.56,t)+.064*up+.064*recoil-.129*ease(1.01,1.45,t)*(1-up)-.352*rise*(1-stand)
  const mount=1-ease(remount,remount+.42,t)
  return {t,side,skid,drop,brace,bank,pitch,rise,stand,mount,recoil,bones,loose:t>=.11&&t<remount}
}
