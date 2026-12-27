// Metres, seconds, +X up the face, travel along -Z. Camera state never enters here.
import {pressureHistory,swell} from './swell.mjs'
export const dt=1/60
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,k)=>a+(b-a)*k
export function smooth(a,b,x){const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
export const tube=t=>Math.max(...[9,22,35].map(m=>smooth(3.45,1.38,Math.abs(m-t))))
export const ramp=t=>Math.max(...[15,28,41].map(m=>smooth(2.3,.36,Math.abs(m-t))))
export const toe=1.1
export const floor=x=>.067*Math.max(0,x+1.75)**2
export function shape(t,z=0){
  // The pocket peels away down the line. Each set has its own length and pitch.
  const swell=Math.sin(.41*t+.53*z)
  const curl=tube(t+z*.044)*smooth(-4.32-.82*swell,-.50,z)
  // Uneven sets steepen and recede along the peeling crest. The analytical
  // face below the lip remains the same surface the fingers test against.
  const set=curl*Math.sin(.95*t+.81*z+.61*Math.sin(1.34*t))
  const rise=1+.10*swell+.055*Math.sin(.98*z-1.8*t)+.072*set
  const throwWidth=2.15+.092*Math.sin(t*.73+z*.52)-.113*set
  const kick=ramp(t-z*.11)
  const radius=.60+.087*Math.sin(t*1.46+z*.36)
  return {curl,radius,kick,rise,throwWidth,h:floor(toe),base:1.23+.075*Math.sin(t*2+z*.58)}
}
// Arc parameter runs from the sloped face to the vertical wall, then back over the rider.
// The renderer samples the same forty upper-wall stations on every row.
// Keep the analytic path for arbitrary positions (contact and bisection).
function basis(u){
  const q=u-1,a=q*2.74
  const lip=smooth(.43,1,q)
  return {q,lip,arc:.54*lip,cx:Math.cos(a)-1,sy:Math.sin(a),lift:2.72*q-.64*q**4,fall:q**5}
}
const stations=Array.from({length:81},(_,i)=>basis(i/40))
export function section(w,u,station=-1){
  const {curl:c,radius:r,h,base,kick}=w
  if(u<=1)return [toe+r*(1+kick*.35)*(1-(1-u)**2),mix(h,base,u)-kick*.25*u]
  const {q,lip,arc,cx,sy,lift,fall}=stations[station]??basis(u)
  // A steepening shoulder, a forward-pitching lip, then a falling sheet of water.
  const shoulder=.77*q*q-(1-kick)*((1.25+.36*w.rise)*lip*lip-.87*q*q*(1-lip))
  const x=toe+r*(1+kick*.35)+mix(shoulder,w.throwWidth*cx,c)-arc*(w.cross??Math.sin(Math.PI*c))
  const open=mix(lift*w.rise,-.64*q,kick)
  const crest=1.32*w.rise*sy-(1.61+.18*w.rise)*fall
  const y=base-.25*kick+mix(open,crest,c)+4.47*c*(1-c)*q*q
  return [x,y]
}
export function wallAt(w,y){
  if(y<=w.h)return Math.sqrt(Math.max(0,y)/.067)-1.75
  const crest=w.base-.25*w.kick
  if(y<crest)return section(w,(y-w.h)/(crest-w.h))[0]
  // Find the first crossing on the rising face, including partial curls.
  let lo=1,hi=1.5
  if(section(w,hi)[1]<y){
    if(section(w,2)[1]<y)return toe+w.radius+3
    lo=hi;hi=2
  }
  for(let n=0;n<17;n++){
    const mid=(lo+hi)/2
    if(section(w,mid)[1]<y)lo=mid
    else hi=mid
  }
  return section(w,(lo+hi)/2)[0]
}
export function create(){
  return {tick:0,t:0,x:-.24,dx:0,speed:8.4,d:0,turn:0,low:0,reach:0,air:0,up:0,peak:0,
    charged:false,released:-5,failed:'',done:false,score:0,chain:1,best:0,inside:0,touch:false,
    label:'',until:0,carve:0,lastSide:0,landed:0,jumps:0,pumps:0,bank:0,trim:0,pressure:0,rollLag:0,graze:0,handY:0,near:0,
    grip:0,grabTicks:0,held:false,grabs:0,wake:[],distances:[],rails:[],pulses:[],
    heading:0,compress:0,lean:0,shift:0,swing:0,load:0,heave:0,bounce:0,vertical:0,lensWet:0,runoff:0,
    cuts:0,cutStart:-1,cutX:0,cutLock:0,cutPower:0,
    set:1,tubes:0,drags:0,lines:0,streak:0,longest:0,goals:0,splash:0}
}
export function contact(s){
  const z=-.505,w=shape(s.t,z),y=floor(s.x)+1.13-.26*s.low+s.air+s.handY*.14*s.reach
  const wall=wallAt(w,y)
  const maxX=s.x+.39+.55*s.reach+.11*Math.max(0,s.turn)
  return {wall,y,z,gap:wall-maxX,x:Math.min(wall,maxX)}
}
function award(s,label,points){
  s.score+=points*s.chain;s.chain=Math.min(5,s.chain+1)
  s.label=label;s.until=s.t+1.35
}
export function step(s,input={},brush=contact){
  if(s.done||s.failed)return
  // Share immutable samples across replay frames. Six metres of foam outlive the turn.
  if(s.tick%4===0)s.wake=[[s.d,s.x,s.lean,Math.max(0,1-s.air*5),s.splash],...s.wake.slice(0,15)]
  // Exact launch positions of airborne droplets, including during a replay seek.
  const {t:time,x,dx,d,heading,air,up,released,bank,compress,load,lean,low,splash}=s
  s.rails=[{t:time,x,dx,d,heading,air,up,released,bank,compress,load,lean,low,splash,
    brush:s.touch?brush(s):null},...s.rails.slice(0,21)]
  s.distances=[s.d,...s.distances.slice(0,27)]
  s.t=++s.tick*dt
  const t=s.t,c=tube(t)
  // Each of three sections rewards a complete line. Reset once after the landing window.
  const set=Math.min(3,1+Math.floor((t-4)/13))
  if(set>s.set){s.set=set;s.goals=0;s.streak=0}
  s.splash=Math.max(0,s.splash-dt*2.4)
  s.turn=mix(s.turn,clamp(input.turn||0,-1,1),.16)
  s.low=mix(s.low,clamp(input.low||0),.2)
  // A full key press or reacquired wrist cannot teleport the hand into the wall.
  const reachTarget=clamp(input.reach||0)
  const wallReach=s.air>0||s.up>0?0:reachTarget
  s.reach+=clamp((wallReach-s.reach)*.28,-.054,.047)
  s.handY=mix(s.handY,clamp(input.handY||0,-1,1),.2)
  if(s.low>.72&&s.air===0&&t-s.released>.48)s.charged=true
  if(s.charged&&s.low<.32){
    s.charged=false;s.released=t;s.launch=null
    if(ramp(t)>.45&&s.x>-.22){
      s.launch={d:s.d,x:s.x,dx:s.dx,speed:s.speed}
      s.up=5.4;s.jumps++;s.peak=0;s.held=false;s.grabTicks=0
    }else{s.speed+=1.5;s.pumps++}
  }
  const previousAir=s.air,descent=s.up
  if(s.up||s.air){
    s.up-=10*dt;s.air+=s.up*dt;s.peak=Math.max(s.peak,s.air)
    // Bring the hand back before impact, even when the key or pose is still held.
    const targetGrip=reachTarget>.50&&s.air>.09&&s.up>-2.55?1:0
    s.grip+=clamp(targetGrip-s.grip,-.077,.073)
    s.grabTicks=s.grip>.999?s.grabTicks+1:0
    if(s.grabTicks>=9)s.held=true
    if(s.air<=0){
      s.up=s.air=s.grip=0
      if(s.low<.36||Math.abs(s.turn)>.75)s.failed='Recepción dura'
      else {
        s.landed++;s.splash=1;s.goals|=4
        if(s.goals===7){s.lines++;award(s,'Línea perfecta',1000)}
        else award(s,'Recepción limpia',500)
        if(s.held){
          s.score+=350*s.chain;s.grabs++
          s.label=s.goals===7?'Grab · Línea perfecta':'Grab · Recepción limpia'
        }
      }
    }
  }
  // A damped knee spring receives the CHANGE of vertical velocity of the deck.
  // Integrate at 60 Hz so the landing and a paused replay share exactly the same pose.
  const vertical=s.air-previousAir
  s.bounce=.645*(s.bounce-vertical+s.vertical)-.153*s.heave
  s.heave=clamp(s.heave+s.bounce,-.112,.112)
  s.vertical=vertical
  const squall=s.wind?.01+.19*(.5+.5*Math.sin(2.2*t+.31*Math.cos(.46*t))):0
  const target=s.turn*1.7-.155*s.x-squall
  s.dx=mix(s.dx,target,s.air?.014:.087)
  s.x+=s.dx*dt
  if(s.x>1.05){s.x=1.05;s.dx=Math.min(0,s.dx)}
  if(s.x< -2.78)s.failed='Perdiste la ola'
  s.speed=mix(s.speed,8.95+1.7*s.low-.86*s.x-1.08*Math.abs(s.dx),.027)
  s.d+=s.speed*dt
  s.bank=mix(s.bank,.134*Math.max(0,s.x+1.75)-.32*s.turn,.15)
  if(Math.abs(s.dx)>.46){
    const side=Math.sign(s.dx)
    if(s.lastSide!==side){s.lastSide=side;s.carve=0}
    s.carve+=Math.abs(s.dx)*dt
    if(s.carve>=.79){s.carve=-10;award(s,'Giro',180)}
  }
  // A cutback requires actual rail travel, a change of edge and recovery.
  // One award per open face. No farming by wiggling at the boundary.
  s.cutPower=Math.max(0,s.cutPower-1.8*dt)
  if(s.cutStart>=0){
    if(s.air||c>.18||t-s.cutStart>1.52||s.failed)s.cutStart=-1
    else if(s.turn>.58&&s.dx>.4&&s.cutX-s.x>.42){
      s.cuts++;s.cutStart=-1;s.cutLock=s.set;s.cutPower=1
      s.speed+=.84
      award(s,'Cutback',260)
    }
  }else if(s.turn<-.78&&s.dx<-.65&&!s.air&&s.x>-.94&&c<.08&&s.set>s.cutLock){
    s.cutStart=t;s.cutX=s.x
  }
  if(s.cutPower)s.bank-=.078*s.cutPower
  // Follow-through at a fixed rate independent of camera or render FPS.
  const flight=smooth(.04,1.12,s.air)
  s.compress=mix(s.compress,Math.max(s.low,flight*.91),.15)
  s.heading=mix(s.heading,s.dx,.158)
  // A small swell reaches the nose before the rider's weight shifts.
  // Integrate at the physics rate so replay and slow motion have the same lag.
  const lift=swell(s.x,s.d+.85,t)*19.5
  s.trim=mix(s.trim,lift*(1-flight),.115)
  s.pressure=mix(s.pressure,s.trim,.146)
  s.rollLag=mix(s.rollLag,s.lean,.059)
  s.lean=mix(s.lean,s.turn,.117)
  s.shift=mix(s.shift,s.lean,.105)
  s.swing=mix(s.swing,s.reach,.139)
  s.load=mix(s.load,s.splash,.23)
  const inLine=s.x>-.82
  if(c>.8&&inLine&&s.low<.47)s.failed='Te alcanzó el labio'
  const hit=contact(s)
  s.touch=s.reach>.48&&hit.gap<=0&&s.air===0&&!s.failed
  if(s.touch)s.graze+=dt
  s.lensWet=clamp(s.lensWet+(s.touch?.088:-.023))
  s.runoff=s.lensWet||s.splash||Math.abs(s.lean)>.27?s.runoff+dt:0
  s.near=hit.gap
  const inside=c>.63&&inLine&&s.low>.45&&!s.failed
  s.streak=inside&&s.touch?s.streak+1:0
  s.longest=Math.max(s.longest,s.streak)
  if(s.streak>=60&&!(s.goals&2)){s.drags++;s.goals|=2;s.score+=180*s.chain}
  if(inside){
    s.inside+=dt;s.best=Math.max(s.best,s.inside)
    if(s.inside>=3-1e-8&&!(s.goals&1)){s.tubes++;s.goals|=1;s.score+=120*s.chain}
    s.score+=dt*(130+140*s.touch)*s.chain
  }else if(s.inside){
    if(c<.65&&!s.failed&&s.inside>.64)award(s,'Tubo · '+s.inside.toFixed(1).replace('.',',')+' s',220)
    s.inside=0
  }
  if(s.failed){s.chain=1;s.touch=false}
  if(s.tick>=2700&&!s.failed)s.done=true
  if(previousAir>0&&!s.air){
    // The entry impulse lasts just one impact. Carry its position and
    // velocity for the droplets even after the board has moved away.
    const {t,d,x,dx,heading,lean,bank,compress,load,speed}=s
    s.slam={t,d,x,dx,heading,lean,bank,compress,load,speed,air:0,up:0,released:s.released,
      descent:Math.max(0,-descent+10*dt)}
  }else if(s.slam&&s.t-s.slam.t>.76)s.slam=null
  s.pulses=pressureHistory(s.pulses,s)
}
