import {dt,clamp,blend,approach,deployment,lerp,valley} from './flight.mjs'

// The clock and ghost stop at the line. The player keeps flying under silk.
export const inflation=1.1,gliding=7
export const finalTick=Math.round((inflation+gliding)/dt)
export function newCanopy(){
 return {ticks:0,x:0,s:0,drop:0,heading:0,bank:0,brake:0}
}
export function steer(c,turn,brake=0){
 if(c.ticks>=(c.landing?2880:finalTick))return
 const t=++c.ticks*dt
 const authority=blend(t,.22,inflation)
 c.bank=approach(c.bank,.31*authority*clamp(turn,-1,1),3.4,dt)
 // Coordinated turn. A loaded inside brake also increases the sink rate.
 // Pull both toggles to trade speed for a shallower glide. Ignore the
 // pull-cord gesture while the cells are still inflating.
 c.brake=approach(c.brake,clamp(brake)*blend(t,inflation,inflation+.5),3.55,dt)
 const speed=10-3.65*c.brake
 c.heading=clamp(c.heading+9.81*Math.tan(c.bank)/speed*dt,-.8,.8)
 c.x+=speed*Math.sin(c.heading)*dt
 c.s+=(speed*Math.cos(c.heading)-10)*dt
 c.drop+=((3.85-1.09*c.brake)/Math.cos(c.bank)-3.85)*dt
}
export function underCanopy(origin,t,c){
 const f=deployment(origin,t)
 if(!c)return f
 f.yaw+=c.heading;f.roll+=c.bank
 f.speed-=3.65*c.brake;f.pitch-=.085*c.brake
 f.y-=c.drop;f.s+=c.s
 const [a,b]=valley(f.s)
 // Keep the open wing clear of the narrowing rock near the waterfall.
 const width=4.95
 f.x=lerp(f.x,clamp(f.x+c.x,a+width,b-width),blend(t,.05,.38))
 return f
}
export function sailSample(states,index){
 const i=Math.floor(index),a=states[i],b=states[i+1]
 if(!b||index===i)return a
 return Object.fromEntries(Object.keys(a).map(k=>[k,lerp(a[k],b[k],index-i)]))
}
