import {Ring,unpackPose} from './ring.mjs'
import {ramp,shoulderAt,solveArm} from './arm.mjs'

const active=f=>f.state==='fight'&&f.left>0&&f.enemy.hp>0&&f.player.hp>0&&
  f.enemy.action!=='down'&&f.player.action!=='down'
const mix=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
const center={head:[0,1.68,.025],chest:[0,1.47,-.055],hip:[0,.99,-.127]}

// Cheek-height hands are also the calibration posture. Look for a lift
// relative to the face so a camera dip alone cannot win the break.
const highCover=(p,o)=>p&&p.arms.every((a,i)=>{
  if(!a||Math.abs(a.fist[0]-p.head[0])>.265||a.fist[2]-p.chest[2]>.375)return false
  const level=a.fist[1]-p.head[1],initial=o.arms?.[i]?.fist[1]-o.head[1]
  return level>-.048||level>-.128&&level-initial>.066
})

const releaseHands=p=>p.arms.map(a=>{
  if(!a)return {}
  const peak=a.fist[2]-p.chest[2]
  return {origin:a.fist,peak,age:0,lock:peak>.33}
})
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// A tracker can swap two overlapping labels on the way out of a hold.
// Only rebase when both gloves are still at the same physical positions
// and one of them was already extended. A fresh single punch must pass.
function checkLabels(ring,sample){
  if(!ring.raw||!sample?.[0]||sample[1]!==3||sample===ring.lastMotion)return
  const [l,r]=ring.raw.arms
  if(!l||!r||distance(l.fist,r.fist)<.22)return
  const p=unpackPose(sample),[left,right]=p.arms
  if(distance(l.fist,right.fist)>.058||distance(r.fist,left.fist)>.058)return
  ring.raw=p
  ring.hands=releaseHands(p)
}

// Ignore displacement during a camera gap. Moving back to the neutral
// stance absorbs this offset rather than earning an opposite sidestep.
function displacement(c,p,key,i){
  if(!p)return 0
  const delta=p[key][i]-c.origin[key][i]
  if(!c.resumeOffset)return delta
  const old=c.resumeOffset[key][i]
  const offset=old*delta>0?Math.sign(delta)*Math.min(Math.abs(delta),Math.abs(old)):0
  c.resumeOffset[key][i]=offset
  return delta-offset
}

// Physical inputs and taped controls share one clock (60 Hz). Only the
// effective hold suppresses scoring. A clean punch can beat the entrance.
export class Clinch{
  phase='idle'
  age=0
  duration=0
  side=1
  escape=0
  reason=''
  cooldown=0
  attempts=0
  constructor(f){
    this.drill=f.opts.mode==='practice'&&f.opts.clinchDrill===1
    this.coverage=this.drill||f.opts.cobertura===1
    this.enabled=f.opts.amarre===1&&(this.drill||!f.training&&['campaign','arcade','trial'].includes(f.opts.mode))
    if(this.drill)this.lesson=f.clinchLesson??={attempts:0,holds:0,escapes:0,counters:0,
      referee:0,avoided:0,last:'',at:-Infinity}
    if(this.drill)this.attempts=this.lesson.attempts
    this.start=f.frame
    this.hands=f.stats.thrown
    this.style=(f.opts.rival*7+3)%11
  }
  get busy(){return this.phase!=='idle'}
  get locked(){return this.phase==='hold'}
  eligible(f,keys,edge,sample){
    const d=f.duel,e=f.enemy,p=f.player,now=f.frame
    if(this.drill){
      // Start each repetition from an unhurried, centred guard. Leave the
      // ordinary sparring pattern and the competitive triggers independent.
      this.offCenter=!!sample&&(Math.abs(sample[5])>130||Math.abs(sample[2])>165||sample[1]!==3)
      if(sample&&(!sample[0]||sample[1]!==3))return false
      this.lowerHands=!!(keys&128||sample&&highCover(unpackPose(sample),center))
      return !this.lowerHands&&!this.offCenter&&!this.cooldown&&now-this.start>=52&&f.left>115&&
        e.action==='idle'&&(p.action==='idle'||p.action==='guard')&&!(keys&383)
    }
    if(this.cooldown||now-this.start<125+this.style*2||f.left<114||
      f.stats.thrown-this.hands<2||!f.history.length&&f.stats.landed<3||
      e.action!=='idle'||p.action!=='idle'&&p.action!=='guard'||f.open||
      f.queue.length||d.exchange?.brace||d.exchange?.queued||edge&271||keys&112||
      !d.pose||!d.last||now-d.last.frame<15||now-d.last.frame>150)return false
    const x=sample?sample[5]*.001:0,z=sample?sample[7]*.001:center.chest[2]
    const [fx,,fz]=d.pose.chest
    if(Math.abs(fx-x)>.215||fz-z>(sample?.89:.935)||fz-z<.29)return false
    const stress=.64*d.pressure+.74*(1-e.hp/e.maxHp)+.58*(1-e.stamina/100)+
      (d.travel?.ropes?.16:0)+(fz-z<.73?.09:0)
    return stress>.59+.023*this.style
  }
  tick(f,keys,edge,sample){
    if(!this.enabled||!active(f)){this.phase='idle';return}
    if(this.cooldown)this.cooldown--
    // The glove can remain out after the separation animation ends.
    // Keep protecting only an unresolved extension from the hold.
    if(this.heldArm){
      if(!f.ring?.hands.some(h=>h.lock))this.heldArm=false
      else checkLabels(f.ring,sample)
    }
    if(!this.busy){
      if(!this.eligible(f,keys,edge,sample))return
      this.phase='reach'
      if(this.drill)this.lesson.attempts++
      this.side=((f.opts.rival+this.attempts++)%2?1:-1)
      this.hands=f.stats.thrown
      this.reason=''
      this.escape=this.age=this.guard=this.coverFrames=0
      this.resumeOffset=null
      this.lowerAfterGap=false
      this.lastSample=null
      this.duration=32+this.style%5-3*f.opts.difficulty
      this.origin=this.grip=sample?unpackPose(sample):center
      this.lead=f.duel.pose.steps?.[0]?.z<f.duel.pose.steps?.[1]?.z?-1:1
      f.emit('clinchReach','enemy',this.side)
    }else this.age++
    if(this.phase==='release'){
      if(this.age>=this.duration){
        this.phase='idle'
        if(f.enemy.action==='idle')f.enemy.duration=Math.max(f.enemy.duration,f.enemy.t+14)
      }
      return
    }
    const p=sample?unpackPose(sample):null,o=this.origin
    const fresh=sample!==this.lastSample
    this.lastSample=sample
    if(this.coverage&&fresh&&sample&&!sample[0]){
      this.resumeOffset={head:p.head.map((x,i)=>x-o.head[i]),chest:p.chest.map((x,i)=>x-o.chest[i])}
      this.guard=this.coverFrames=0
      this.lowerAfterGap=sample[1]!==3||highCover(p,o)
    }
    const lane=displacement(this,p,'head',0),shift=displacement(this,p,'chest',0)
    const sidestep=Math.abs(lane)>.145||Math.abs(shift)>.105
    const away=displacement(this,p,'chest',2)<-.072||displacement(this,p,'head',2)<-.105||
      displacement(this,p,'head',1)<-.145
    const high=highCover(p,o)
    if(this.lowerAfterGap&&fresh&&sample?.[0]&&sample[1]===3&&!high)this.lowerAfterGap=false
    const guard=high&&!this.lowerAfterGap
    if(!guard)this.coverFrames=0
    else if(fresh&&sample[0])this.coverFrames++
    this.guard=keys&128||guard?this.guard+1:0
    // Simulation ticks reuse a sampled frame until the camera updates.
    // A frozen high pose cannot become a sustained cover by itself.
    const confirmed=!this.coverage||keys&128||fresh&&this.coverFrames>=2
    this.leave=keys&64||away?'back':keys&48||sidestep?'side':
      confirmed&&this.guard>=(this.locked?8:10)?'guard':''
    if(this.leave==='side')this.escape=keys&16?-1:keys&32?1:Math.sign(Math.abs(lane)>.145?lane:shift)
    if(!this.leave)this.grip=p||center
    if(this.locked){
      f.player.stamina=Math.min(100,f.player.stamina+.29)
      f.enemy.stamina=Math.min(100,f.enemy.stamina+.33)
    }
  }
  // Maintain tracking during the hold, including the previous target.
  // An arm kept extended across a break must retract before it can hit.
  track(f,sample){
    if(!this.locked||!sample)return
    const ring=f.ring??=new Ring()
    const p=ring.raw=ring.player=unpackPose(sample)
    ring.lastMotion=sample
    ring.foe=ring.lastTarget=f.duel.foe(f,ring.foe)
    ring.shot=ring.notice=null
    ring.hands=releaseHands(p)
  }
  after(f){
    if(!this.busy)return
    if(!active(f)){this.phase='idle';return}
    if(this.phase==='release')return
    const hit=f.duel.last
    if(f.enemy.action==='stun'||hit?.frame===f.frame&&!hit.blocked&&hit.contact!=='glance'){
      this.breakAway(f,'counter')
    }else if(this.leave)this.breakAway(f,this.leave)
    else if(this.age>=this.duration){
      if(this.locked){this.breakAway(f,'referee');return}
      // Even a last-tick windup gets its normal collision and damage.
      if(f.player.action==='wind')return
      if(f.player.action==='dodge'){this.breakAway(f,'side');return}
      if(f.player.action!=='idle'&&f.player.action!=='guard'){
        // A covered or missed shot keeps the arms apart through recovery
        // but does not earn a clean counter indication.
        this.breakAway(f,'exchange');return
      }
      this.phase='hold'
      if(this.drill)this.lesson.holds++
      this.age=this.guard=this.coverFrames=0
      this.duration=48+this.style
      f.emit('clinchHold','enemy',this.side)
    }
  }
  breakAway(f,reason){
    this.heldArm=this.coverage&&this.locked&&f.ring?.hands.some(h=>h.lock)
    this.before=this.view()
    this.duration=this.locked?18:10
    this.phase='release'
    this.age=0
    this.reason=reason
    this.cooldown=this.drill?82:720+this.style*23
    if(this.drill){
      const s=this.lesson
      if(reason==='counter')s.counters++
      if(reason==='referee')s.referee++
      if(['side','back','guard'].includes(reason)){
        if(this.before.phase==='hold')s.escapes++
        else s.avoided++
      }
      this.lowerHands=reason==='guard'
      s.at=f.frame
      s.last=reason
    }
    this.hands=f.stats.thrown
    f.emit('clinchBreak','enemy',this.side)
  }
  view(sub=0){
    if(!this.busy)return null
    const {phase,side,duration,escape,reason}=this,age=this.age+sub
    let amount,brace
    if(phase==='reach'){
      amount=.34*ramp(age,0,duration)
      brace=0
    }else if(phase==='hold'){
      amount=.34+.66*ramp(age,0,9)
      brace=ramp(age,0,11)
    }else{
      amount=this.before.amount*(1-ramp(age,0,duration))
      brace=this.before.brace*(1-ramp(age,0,duration*.88))
    }
    return {phase,side,age,duration,escape,reason,amount,brace}
  }
  // Presentation only. No teleports of the captured hands or the targets
  // used by the sweep at either end of the hold.
  pose(player,foe,sub=0){
    const v=this.view(sub)
    if(!v||!player||!foe||!v.amount)return {player,foe}
    const {amount:a,brace:b,side:s}=v
    // Once Vega steps out, do not pull the opponent's whole skeleton
    // along with the escaping head. Release from the last real grip.
    const anchor=v.phase==='release'&&this.grip||player
    // The keyboard's neutral point has no breathing or sway. Keep the
    // resting shoulder on release, excluding the sidestep and the duck.
    const [x,y,z]=anchor===center&&player.exitMotion?.anchor||anchor.chest
    // Once the boots are planted, the weight moves from the outside
    // shoulder into the hips and back. Ease out from the actual load on
    // the release frame, leaving Vega's measured torso untouched.
    const clock=v.phase==='release'?this.before.age:v.age
    const press=b*ramp(clock,7,18)*(.57+.43*Math.cos((clock-19)*.154))
    // Keep the neck on the opponent's shoulder line. Copying Vega's head
    // independently from the torso used to stretch the throat on every
    // lateral lean. Only a close approach moves the whole upper body.
    const dip=.026+.014*press+Math.max(-.022,Math.min(.052,(foe.chest[1]-y)*.32))
    const chest=[x+(.094+.009*press)*s,foe.chest[1]-dip,z+.374-.016*press]
    const head=[chest[0]+(.068+.002*press)*s,chest[1]+.193-.004*press,chest[2]-.078-.008*press]
    const dx=head[0]-anchor.head[0],dy=head[1]-anchor.head[1]
    const gap=Math.sqrt(Math.max(0,.242**2-dx*dx-dy*dy))
    const space=Math.min(.14,Math.max(0,gap-(head[2]-anchor.head[2])))
    chest[2]+=space
    head[2]+=space
    const away={...foe,
      chest:blend(foe.chest,chest,a),
      head:blend(foe.head,head,a),
      hip:blend(foe.hip,[x+(.051-.006*press)*s,foe.hip[1]-.78*dip,z+.54+.76*space],a),
      yaw:mix(foe.yaw,(.187+.059*press)*s,a),fold:(foe.fold||0)+.147*a+.039*press,
      face:blend(foe.face||[0,0,0],[.14+.048*press,-.16*s,-.11*s],a)}
    const home={...player}
    away.arms=foe.arms.map((arm,i)=>{
      if(!arm)return arm
      const side=i?1:-1,over=side===s
      // The upper forearm lies across the outside of the deltoid. Its
      // knuckles settle behind the shoulder while the other arm pins
      // the near biceps. Steering the elbow stops the mitt looking like
      // a second punch aimed at the camera.
      const fist=blend(arm.fist,[x+side*(over?.284:.328),y+(over?.103:-.058),
        z+(over?-.077:.014)],a)
      const arc=Math.sin(Math.PI*a)
      fist[0]+=side*(over?.141:.097)*arc
      fist[1]+=(over?.054:-.02)*arc
      const pole=blend(arm.elbow,[x+side*.451,y+(over?.053:-.128),z+.183],a)
      return {...arm,...solveArm(shoulderAt(away,side),fist,pole,side,.94),brace:b}
    })
    if(b)home.arms=player.arms.map((arm,i)=>{
      if(!arm)return arm
      const side=i?1:-1,low=side===s
      const [px,py,pz]=player.chest
      // Tuck the lower mitt under the tying arm, clear of the rival's
      // chest. Slip inside the incoming glove on entry and release.
      const fist=blend(arm.fist,[px+side*(low?.325:.118),py+(low?-.182:.062),pz+(low?.117:.18)],b)
      if(low){
        const arc=b*(1-b)
        fist[0]-=.135*side*arc
        fist[1]-=.42*arc
        // A rear guard starts closer to Vega's own ribs than a lead.
        fist[2]+=(.12-.08*ramp(arm.fist[2]-pz,.225,.30))*arc
      }
      const pole=blend(arm.elbow,[px+side*(low?.34:.232),py-.246,pz+.068],b)
      return {...arm,...solveArm(shoulderAt(home,side),fist,pole,side,.95)}
    })
    // Step with the leading foot irrespective of which arm goes over.
    // Leave room for both boot tips when the two stances face each other.
    const lead=this.lead??(foe.steps?.[0]?.z<foe.steps?.[1]?.z?-1:1)
    if(foe.steps)away.steps=foe.steps.map(step=>{
      const front=step.side===lead
      const pace=front?ramp(a,0,.68):ramp(a,.3,1)
      const base=this.origin?.hip?this.origin:anchor
      const toe=Math.max(base.chest[2]+.422,base.hip[2]+.553)
      return {...step,x:mix(step.x,base.chest[0]+step.side*(front?.205:.17),pace),
        z:mix(step.z,front?toe:toe+.246,pace),
        lift:mix(step.lift,0,a)+.042*Math.sin(Math.PI*pace)}
    })
    return {player:home,foe:away}
  }
}
