import {lakeLevel,frame,dt,clamp,approach} from './flight.mjs'
import {newCanopy,steer,underCanopy} from './parachute.mjs'
export const target={x:-119,s:4265,radius:7,height:11.6}
export const foot=1.13
export const levelAt=(x,s)=>lakeLevel()+(Math.hypot(x-target.x,s-target.s)<40?target.height:0)
export function launchCanopy(f){
 if(f.opened||f.done||f.rescued)return false
 f.opened=frame(f)
 f.canopy={...newCanopy(),landing:true}
 return true
}
export function landingFrame(f){
 const a=frame(f)
 if(f.opened){a.approach=f.opened;a.steering={...f.canopy}}
 return a
}
export function approachStep(f,u,auto=false,ground=levelAt){
 if(f.done)return
 f.t=++f.ticks*dt
 if(!f.opened){
  f.roll=approach(f.roll,clamp(u.turn,-1,1)*.6,4.3,dt)
  f.vx=approach(f.vx,Math.sin(f.roll)*12,3.6,dt)
  f.x+=f.vx*dt;f.y-=9.82*dt;f.s+=dt*Math.sqrt(44**2-9.82**2-f.vx**2)
  f.yaw=Math.atan2(f.vx,42.9)
  if(auto&&f.t>=1.1)launchCanopy(f)
  if(f.t>=2.7){f.rescued=true;f.done=true}
 }else{
  const c=f.canopy
  const steerTo=clamp((target.x-f.x)*.033-c.heading*.81,-.45,.45)
  steer(c,clamp(u.turn+(auto?steerTo:0),-1,1),u.brake||0)
  const a=underCanopy(f.opened,c.ticks*dt,c)
  for(const k of ['x','y','s','speed','roll','yaw','tuck','pitch'])f[k]=a[k]
  if(c.ticks>=2880){f.done=true;f.rescued=true}
 }
 f.fastest=Math.max(f.fastest,f.speed)
 f.gap=Math.max(0,f.y-ground(f.x,f.s)-foot)
 if(f.opened&&f.gap<.001){
  f.done=true
  const dx=f.x-target.x,ds=f.s-target.s
  f.landing={dx,ds,distance:Math.hypot(dx,ds),dry:ground(f.x,f.s)>lakeLevel()+.1}
 }
 if(f.gap<f.best){f.best=f.gap;f.bestAt=f.ticks}
}
