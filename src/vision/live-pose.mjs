import {shoulderAt,solveArm,ramp} from './arm.mjs'
import {contact} from './ring.mjs'

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(p,d,k)=>[p[0]+d[0]*k,p[1]+d[1]*k,p[2]+d[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const length=v=>Math.sqrt(dot(v,v))

// Live display only. Never substitute an estimated point for a camera sample
// in the collision sweep, the score, the exercise detector or the replay.
function follow(p,old,before,dt,horizon,cap){
 if(!p||!old||!before)return p
 const v=sub(p,old),u=sub(old,before),n=length(v),m=length(u)
 if(n<.0017||m<.001||n>.19)return p
 const same=ramp(dot(v,u)/(n*m),.1,.83)
 const moving=ramp(n/dt,.00006,.00033)
 // Deceleration, a change of direction or one large landmark jump must
 // shorten the step. In particular, stop leading a fist before it reverses.
 const coherent=same*moving*Math.min(1,m*2/n,n*2/m)
 const lead=Math.min(horizon/dt,cap/n)*coherent
 return lead>0?plus(p,v,lead):p
}

// A tracked stance is an observation, not a rigid constraint on the boxer.
// Give the chin, ribs and forearm their own impulse responses. This function
// runs only for drawing, so it cannot move the target of the incoming sweep.
export function receivePose(p,hit,age){
 if(!hit||age<=0||age>=19||!p)return p
 const [x,y,z]=hit.reaction||[-.22*hit.side,0,-.96]
 const force=Math.min(1.33,Math.max(0,hit.force||0))
 const energy=force*(hit.contact==='glance'?.24:hit.blocked?.16:1)
 const fade=1-ramp(age,11,19)
 const pulse=(delay,peak)=>{
   const u=Math.max(0,age-delay)/peak
   return u*Math.exp(1-u)*fade
 }
 const head=energy*pulse(0,3.1),trunk=energy*pulse(.68,5.1)
 const high=hit.high
 const center=high?p.head:p.chest
 const armOfForce=Math.max(-1,Math.min(1,((hit.point?.[0]??center[0])-center[0])/(high?.114:.193)))
 const spin=x*.86-z*armOfForce*.46
 const line=high?head:.30*trunk
 const body={...p,received:true,
  chest:plus(p.chest,[.033*x,high?-.008:-.036,high?.034*z:.047*z],trunk),
  hip:plus(p.hip,[.007*x,-.006,.012*z],energy*pulse(1.7,5.4)),
  head:plus(plus(p.head,[.088*x,.044*y+(high?.006:0),.057*z],line),
    [.022*x,high?-.008:-.052,high?.026*z:.005],trunk),
  face:plus(p.face||[0,0,0],[high?-.188-.159*y:.146,spin*.343,-x*.136],high?head:trunk),
  fold:(p.fold||0)+(high?-.047:.154)*trunk,
  yaw:p.yaw+spin*(high?.096:.151)*trunk}
 body.arms=p.arms.map((a,i)=>{
  if(!a)return a
  const side=i?1:-1
  const guard=hit.blocked&&i===(hit.guardArm??(hit.side<0?0:1))
  const load=guard?force*pulse(0,2.25)*(hit.deflect?.32:1):0
  const point=load?plus(a.fist,[.037*x,.027*y,.032*z],load):a.fist
  const pole=plus(a.elbow,[.024*x,-.012,.023*z],trunk+.51*load)
  const solved=solveArm(shoulderAt(body,side),point,pole,side,1)
  return {...a,...solved,compression:Math.max(a.compression||0,load*.59)}
 })
 return body
}

// The hit tick can interrupt the wind-up well before its scheduled end.
// Ease the attacking shoulder through the rest of that rotation while the
// pad travels a fraction of the target's recoil, then unload the knuckles.
export function followThrough(foe,raw,p,hit,age){
 const from=hit?.arrival
 if(!from||age<=0||age>=6)return foe
 const k=ramp(age,0,4.45)
 const i=hit.side<0?0:1
 const guard=hit.blocked?hit.guardArm:null
 const target=v=>guard!=null?v.arms[guard]?.fist:hit.high?v.head:v.chest
 const start=target(raw),end=target(p)
 const base=foe.arms[i],arms=foe.arms.slice()
 const gain=(hit.contact==='glance'||hit.deflect?.18:.93)*(1-ramp(age,1.5,5.75))
 if(start&&end)arms[i]={...base,fist:plus(base.fist,sub(end,start),gain)}
 const lerp=(a,b)=>plus(a,sub(b,a),k)
 return {...foe,arms,head:lerp(from.head,foe.head),chest:lerp(from.chest,foe.chest),
  yaw:from.yaw+(foe.yaw-from.yaw)*k}
}

export class LivePose {
 reset(){
  this.ring=null
  this.current=this.previous=this.before=null
  this.time=-Infinity
  this.support=[null,null]
 }
 sample(ring,stamp,now){
  if(!ring?.raw||!ring.player||!Number.isFinite(stamp)){this.reset();return null}
  if(this.ring!==ring){this.reset();this.ring=ring}
  if(stamp!==this.time){
   this.dt=stamp-this.time
   this.time=stamp
   if(this.dt<9||this.dt>98||ring.lastMotion?.[0]===0)this.current=this.previous=null
   this.before=this.previous
   this.previous=this.current
   this.current=ring.raw
  }
  const p=ring.player,a=this.previous,b=this.before
  const age=now-stamp
  if(!b||age<=0||age>=200||this.current!==ring.raw){this.support.fill(null);return null}
  // Use only the fraction of the next step already elapsed. Bound the
  // prediction to a few centimetres and fade it away on a stalled feed.
  const dt=this.dt,h=Math.min(age*.91,65)*(1-ramp(age,122,200))
  const move=(v,old,prior,cap)=>follow(v,old,prior,dt,h,cap)
  const held=ring.hands.some(hand=>hand.touch||hand.lock)||p.arms.some(arm=>!arm||arm.compression>0)
  const body=held?p:{...p,head:move(p.head,a.head,b.head,.018),
    chest:move(p.chest,a.chest,b.chest,.016),hip:move(p.hip,a.hip,b.hip,.012)}
  const arms=p.arms.map((arm,i)=>{
   const last=a.arms[i],prev=b.arms[i],hand=ring.hands[i]
   if(!arm||!last||!prev||hand.touch||arm.compression>0||hand.lock){
    this.support[i]=arm&&hand.touch&&ring.foe&&!ring.foe.bag?{arm,now}:null
    return arm
   }
   const side=i?1:-1,support=this.support[i]
   let tip=move(arm.fist,last.fist,prev.fist,.049)
   let pole=move(arm.elbow,last.elbow,prev.elbow,.032)
   // Fade only the excess jump caused by leaving a sliding contact.
   // Use display time even on repeated samples. A new extension cancels
   // the blend, and a new impact always owns its first displayed frame.
   const elapsed=support?now-support.now:Infinity
   if(support&&support.weight==null){
    const excess=length(sub(support.arm.fist,arm.fist))-length(sub(last.fist,arm.fist))
    support.weight=ramp(excess,.018,.095)
   }
   const release=support?.weight&&elapsed>=0&&elapsed<54&&arm.fist[2]<=last.fist[2]+.01
   if(release){
    const w=support.weight*(1-elapsed/54)**2
    tip=plus(tip,sub(support.arm.fist,tip),w)
    pole=plus(pole,sub(support.arm.elbow,pole),w)
   }else this.support[i]=null
   if(tip===arm.fist&&pole===arm.elbow&&body.chest===p.chest)return arm
   if(tip!==arm.fist&&ring.foe){
    let hit=contact(arm.fist,tip,ring.foe,ring.foe,true)
    if(hit&&release){
     // Return round a raised forearm, never through it. Project on the
     // supporting plane and check again in case a second guard intervenes.
     tip=plus(tip,hit.normal,.001-dot(sub(tip,hit.center),hit.normal))
     hit=contact(arm.fist,tip,ring.foe,ring.foe,true)
    }
    if(hit)tip=plus(arm.fist,sub(tip,arm.fist),Math.max(0,hit.t-.15))
   }
   const result=solveArm(shoulderAt(body,side),tip,pole,side,1)
   return {...arm,...result}
  })
  if(arms[0]&&arms[1]){
   const span=length(sub(arms[0].fist,arms[1].fist))
   if(span<.184&&span<length(sub(p.arms[0].fist,p.arms[1].fist)))return null
  }
  return {...body,arms}
 }
}
