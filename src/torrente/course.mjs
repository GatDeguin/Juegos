import {length,river,drops,clamp,mix,smooth,rng,zone,lake,rough,rapid,width,lane,approach} from './channel.mjs'
import {buoyancy,launch,flight,burst,wetness} from './waves.mjs'
export * from './channel.mjs'
const {sin}=Math

export const gates=[],rocks=[]
const plan=[[47,0],[118,-4],[188,4],[265,-2.8],[391,4],[466,-3],[542,3],[628,-3.5],[720,4],[801,-4.6],[954,6],[1048,-7],[1149,4],[1228,-4],[1305,2.5],[1392,-3],[1463,4],[1612,-4],[1694,3],[1770,-4],[1855,4],[1954,-4],[2025,2],[2092,-2],[2225,6],[2300,-7],[2380,1]]
for(const [s,u] of plan)gates.push({s,u,w:lake(s)>.5?4.9:3.1})
// Clear at least one boat width around each intended racing line.
const random=rng(210)
for(let i=0;i<plan.length-1;i++){
 const [s,a]=plan[i],[end,b]=plan[i+1]
 if(drops.some(([lip])=>lip>s&&lip<end))continue
 for(const f of [.32,.72]){
  const d=s+(end-s)*f,safe=mix(a,b,f),r=1.13+random()*.92
  const side=f<.5?Math.sign(b-a):Math.sign(a-b)
  const u=clamp(safe+side*(3.9+random()*1.1),-lane(d),lane(d))
  if(Math.abs(u-safe)>r+1.35)rocks.push({s:d,u,r,h:r*(.56+random()*.46)})
 }
}
for(const [s,u,r,h] of [[22,-5.1,1.9,1.4],[31,5.8,2.3,1.7],[294,2.4,1.85,1.4],[364,-3,2,1.8],[838,1.1,2,1.35],[922,-4,2.2,1.4],[1510,-2.6,1.9,1.45],[1584,3,2.2,1.6],[2188,-4,2.3,1.7]])
 rocks.push({s,u,r,h})
rocks.sort((a,b)=>a.s-b.s)
export function fresh(s=0){
 const f={s,t:0,u:0,vel:0,speed:0,turn:0,air:null,y:river(s),contact:null,impact:0,crash:0,boost:0,power:0,side:-1,
  spillForce:0,haul:0,assist:0,haulWait:0,strokeTurn:0,blade:0,lean:0,
  spillAt:-10,spill:0,spillSide:0,dip:0,mist:0,wet:.16,film:0,sprayAt:-5,sprayX:0,sprayS:s,sprayForce:0,spraySide:0,pressure:0,leftWash:0,rightWash:0,landing:0,airSpeed:0,airGap:0,
  effort:1,braking:0,impactSide:0,force:0,streak:0,strokes:0,first:gates.filter(g=>g.s<s).length,next:gates.filter(g=>g.s<s).length,rock:rocks.filter(r=>r.s<s).length,hit:0,passed:0,stroke:0,chain:0,top:0,waterTop:0,done:false,zone:zone(s)}
 buoyancy(f,0,true)
 return f
}
export const score=f=>f.t+2*(f.next-f.first-f.passed)
export const speedOf=f=>Math.hypot(f.speed,f.vel,f.airSpeed)
// Seconds, measured from the first forward reach. The sound, wake, force
// and animated blade all use the same catch and release.
export const strokeDuration=.82,catchAt=.2,exitAt=.57
export const loadAt=age=>smooth(catchAt,.31,age)*(1-smooth(.46,exitAt,age))

// A violent impact can throw the rider over the free tube. Keep the event
// on the simulation clock so pauses, replays and refresh rates agree.
function unseat(f,threshold){
 if(f.force<threshold||f.air||f.spill||f.t-f.spillAt<9||f.s>length-38)return
 if(drops.some(([lip])=>lip>=f.s&&lip-f.s<32))return
 f.spillAt=f.t;f.spillSide=-f.impactSide;f.spill=1e-6
 f.spillForce=clamp((f.force-threshold)/(1-threshold))
 f.stroke=f.boost=f.blade=f.power=f.haul=f.assist=f.haulWait=0
}

// The rope and gloves are keyed by pose, not wall time. Slow the swim and
// climb on hard impacts. Waiting on the line eventually enables assistance.
function climb(f,paddle,dt,emit){
 const before=f.spill
 let rate=1/(1.18+.48*f.spillForce)
 if(before>=1.065&&before<1.79){
  f.haulWait+=dt
  f.haul=approach(f.haul,paddle?1:0,paddle?8:3.6,dt)
  f.assist=smooth(1.4,2.8,f.haulWait)
  rate=(.092+.34*f.haul+.15*f.assist*(1-f.haul))/(1+.43*f.spillForce)
 }else if(before>=1.79)rate=.56-.14*f.spillForce
 f.spill+=rate*dt
 for(const [at,cue,force] of [[.466,'splash',1.02],[1.065,'surface',.86]]){
  if(before<at&&f.spill>=at){burst(f,force,f.spillSide);emit(cue)}
 }
 if(f.spill>=2.24)f.spill=f.haul=f.assist=f.haulWait=0
 f.dip=smooth(.445,.605,f.spill)*(1-smooth(.855,1.154,f.spill))
}
export function advance(f,{turn=0,paddle=false,side=0,strength=1,brake=false},dt,emit=()=>{}){
 if(f.done)return
 f.t+=dt
 const old=f.s,flat=lake(old)
 if(f.spill){
  climb(f,paddle,dt,emit)
  turn*=smooth(1.62,2.18,f.spill)
  paddle=brake=false
 }
 for(const key of ['impact','crash','stroke'])f[key]=Math.max(0,f[key]-dt)
 f.braking=approach(f.braking,brake&&!f.air?1:0,8,dt)
 if(paddle&&!brake&&!f.air&&!f.stroke&&f.landing<.06){
  f.side=side|| (Math.abs(turn)>.25?-Math.sign(turn):-f.side)
  f.effort=clamp(strength,.6,1.24)
  f.strokeTurn=side?-f.side:0
  f.stroke=strokeDuration
 }
 const age=strokeDuration-f.stroke
 f.lean=approach(f.lean,f.stroke?1:0,f.stroke?10:3.4,dt)
 if(age>=catchAt&&age-dt<catchAt&&f.stroke){f.strokes++;emit('stroke')}
 f.blade=loadAt(age)
 f.boost=brake?0:f.blade*f.effort
 f.power=approach(f.power,f.boost,10,dt)
 // Metres per second. The rudder works against water, not gravity at the lip.
 // A good line preserves speed over time instead of kicking the raft at a gate.
 let lipFlow=0
 for(const [lip] of drops)if(old<lip)lipFlow=Math.max(lipFlow,smooth(lip-23,lip-4,old))
 const current=3.9+rough(old)*2.05+.52*sin(old*.034)-flat*.97+Math.min(3,f.chain)*.13
 // Al frenar, presentar el canto absorbe parte de la corriente rápida.
 // La salida sigue desde reposo y la aceleración se integra a 120 Hz.
 const surge=rapid(old)
 const flow=current+lipFlow*1.58+surge-f.braking*(1.95-1.27*lipFlow-.6*flat+.64*surge)
 if(f.air)f.speed*=Math.exp(-.047*dt)
 else{
  const drag=(flow-f.speed)*(.54+f.braking*.77+.032*surge)
  const drive=1.65+.17*surge+f.boost*.81
  f.speed+=clamp(drag+f.boost*(2.55+.12*surge),-3.5-1.85*f.braking,drive)*dt
  if(f.spill)f.speed=approach(f.speed,Math.min(f.speed,1.45),3.1*(1-smooth(1.12,2,f.spill)),dt)
 }
 f.s=Math.min(length,old+dt*f.speed)
 f.turn=approach(f.turn,clamp(turn,-1,1),10,dt)
 // A deflected tube slides away from the bank as the rider pulls back in.
 const release=f.spill?smooth(.46,1.06,f.spill)*(1-smooth(1.48,2.18,f.spill)):0
 const inward=-Math.sign(f.u)*smooth(.1,.46,Math.abs(f.u)/width(f.s))*release*4.3
 const drift=inward+rough(old)*.41*(sin(old*.062)+.66*sin(old*.171))
 const steer=f.turn*(2.54+.21*Math.min(13,f.speed))+f.strokeTurn*f.boost*1.14
 f.vel=approach(f.vel,steer+drift,f.air?.34:5.9,dt)
 f.u+=dt*f.vel
 const edge=Math.min(23,width(f.s)-1.55)
 if(Math.abs(f.u)>edge){
  f.u=Math.sign(f.u)*edge
  if(!f.spill&&!f.crash&&width(f.s)<25){
   f.force=.24+.68*clamp(Math.abs(f.vel)/3.95);f.impactSide=Math.sign(f.u)
   f.speed*=1-.42*f.force;f.crash=1.15;f.hit++;f.chain=0
   burst(f,f.force*.73,f.impactSide);unseat(f,.745);emit('bank')
  }
  f.vel=-Math.sign(f.u)*1.48
 }
 let tookOff=false
 if(!f.air)for(const [lip,height] of drops){
  if(old<lip&&f.s>=lip){
   launch(f,lip,height)
   tookOff=true
   emit('jump',height)
   break
  }
 }
 if(f.air){
  if(flight(f,tookOff?(f.s-f.air.lip)/f.speed:dt))emit('land')
 }else{
  f.y=river(f.s)
  buoyancy(f,dt)
 }
 f.top=Math.max(f.top,speedOf(f))
 if(!f.air)f.waterTop=Math.max(f.waterTop,f.speed)
 const r=rocks[f.rock]
 if(r&&f.s>=r.s-r.r-1.6){
  const clearance=r.r+.89
  if(f.airGap<r.h+.12&&((r.s-f.s)*.8)**2+(f.u-r.u)**2<clearance**2){
   let dir=f.u>=r.u?1:-1
   if(Math.abs(r.u+dir*clearance)>width(r.s)-1.55)dir=-dir
   f.contact={r,dir,clearance,start:f.s,offset:f.u}
   // Resolve the approaching component along the rock face. Glances
   // preserve more downstream speed than head-on collisions.
   const dz=(r.s-f.s)*.8,dx=r.u-f.u
   const normalSpeed=(dz*f.speed*.8+dx*f.vel)/Math.max(.1,Math.hypot(dx,dz))
   f.force=.22+.78*clamp(normalSpeed/5.47);f.impactSide=-dir
   f.vel=dir*(1.17+2.35*f.force);f.speed*=1-.59*f.force;f.impact=.29+.36*f.force;f.crash=.83;f.hit++;f.rock++;f.chain=0;burst(f,f.force*.82,f.impactSide);unseat(f,.82);emit('rock')
  }else if(f.s>r.s+r.r+1)f.rock++
 }
 // A glancing hit pushes the tube around the same side of the stone until
 // the stern clears it. Opposite steering cannot pull the eye inside the rock.
 if(f.contact){
  const {r,dir,clearance,start,offset}=f.contact,d=f.s-r.s
  if(d>clearance)f.contact=null
  else{
   const spread=clearance*Math.sqrt(Math.max(0,1-(Math.max(0,d)/clearance)**2))
   const target=r.u+dir*spread
   const limit=mix(offset,target,smooth(start,Math.max(start+.25,r.s-1.08),f.s))
   if((f.u-limit)*dir<0){f.u=limit;f.vel=dir*Math.max(0,f.vel*dir)}
  }
 }
 wetness(f,dt)
 const gate=gates[f.next]
 if(gate&&f.s>=gate.s){
  f.next++
  if(Math.abs(f.u-gate.u)<gate.w){
   f.passed++;f.chain++;f.streak=Math.max(f.chain,f.streak);emit('gate',f.chain)
  }else{f.chain=0;emit('miss')}
 }
 const z=zone(f.s)
 if(z!==f.zone){f.zone=z;emit('zone',z)}
 if(f.s>=length){f.done=true;emit('finish')}
}
