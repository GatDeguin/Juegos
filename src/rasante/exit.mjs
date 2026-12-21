import {blend,clamp,dt,grade,lerp,incidence} from './flight.mjs'

// Negative time is an unscored run-in. At zero both position and velocity
// match the first 120 Hz glide tick, so existing ghosts keep their split times.
export const runIn=162,free=.55,ledgeY=-.25
const pitch=Math.atan(grade(0)),vz=5*Math.cos(pitch),vy=5*Math.sin(pitch)
const pushY=-vy*free-4.905*free**2
const edge=vz*free
export function exitFrame(first,tick,idle=0){
 const t=clamp(tick,-runIn,0)*dt,u=clamp((t+free+.46)/.46)
 const s=t<-free?-edge-.46*vz*.5*(1-u*u):t*vz
 const crouch=blend(t,-1.35,-.89)*(1-blend(t,-.89,-free))
 const lift=lerp(ledgeY+1.027,pushY,blend(t,-.86,-free))
 const y=t<-free?lift-.201*crouch+(t+free)*(vy+9.81*free)*blend(t,-.69,-free):vy*t-4.905*t*t
 const down=vy-9.81*t
 return {...first,t,s,y,speed:t<-free?vz*u:Math.hypot(down,vz),idle,breath:Math.sin(2.7*idle)}
}
export function launchPose(f){
 if(f.s>21||f.t>1.96||f.pass||f.reset)return null
 const t=f.t,crouch=blend(t,-1.35,-.9)*(1-blend(t,-.9,-free))
 const open=blend(t,-.44,.88),rotate=blend(t,-.71,.59)
 const pitch=lerp(1.43-.42*crouch-.31*blend(t,-.95,-.58),f.pitch+incidence(f.tuck),rotate)
 return {t,pitch,open,crouch,planted:1-blend(t,-free,.18),blend:1-blend(t,-.26,1.93),
  breath:(f.breath||0)*(1-blend(t,-1.35,-1)),push:blend(t,-.93,-free)}
}
