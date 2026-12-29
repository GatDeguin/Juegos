// One deterministic fight clock for perception, balance and the visible guard.
// All distances in the collision model are metres. +Z points away from Vega.
import {FacialDamage} from './facial-damage.mjs'
import {BodyExchange} from './body-exchange.mjs'
import {consumePose,unpackPose} from './ring.mjs'
import {RingTravel} from './ring-travel.mjs'
import {Clinch} from './clinch.mjs'
import {Feint} from './feint.mjs'
import {buttonContact} from './strike-contact.mjs'
import {standingGuard} from './standing-guard.mjs'
import {sightCue} from './boxing-sight.mjs'
import {cartel,titleCard} from './cartel.mjs'
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const blend=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k)
const curve=x=>clamp(x)**2*(3-2*clamp(x))
const sameLane=(a,b)=>a&&a.type===b.type&&a.side===b.side&&Math.abs(a.x-b.x)<.095&&Math.abs(a.y-b.y)<.094
const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const state=()=>({x:0,v:0})
function spring(s,goal,k,damping){
  s.v+=(k*(goal-s.x)-damping*s.v)/60
  s.x+=s.v/60
}
// Use the same resting face landmarks as the skin deformation. The centre
// of rotation is below and behind the head, not at the contact point. Work
// with the impulse transmitted through the glove, not its sliding velocity.
function headImpulse(hit,push){
  const [x,y,z]=hit.offset,[dx,dy,dz]=hit.reaction
  const arm=clamp(x/.112,-1,1),front=clamp(-z/.112,.12,1)
  const height=clamp((y+.132)/.132,.12,1.54)
  const zone=hit.facialZone
  if(!hit.blocked)hit.region=zone<2?'forehead':zone<4?'cheek':zone===4?'nose':'jaw'
  const jaw=hit.region==='jaw'
  const turn=clamp(arm*dz+(front+.28)*dx,-1,1)
  const tilt=clamp(arm*dy-height*dx,-1,1)
  const lift=(jaw?1.38:1)*front*dy
  const pitch=clamp(height*dz+lift,-1.25,1.62)
  // An intervening glove and sliding contact pass less torque to the neck.
  // The linear response and the wrist's path are still resolved by the sweep.
  const load=hit.blocked?.42:hit.contact==='glance'?.22+.45*hit.square:1
  push('pitch',-load*11.8*pitch)
  push('yaw',load*(jaw?17.4:14.5)*turn)
  push('roll',load*(6.2*tilt-1.85*turn))
}
const channels=['headX','headY','headZ','yaw','pitch','roll','ribs','fold','root','back','left','right']
export class Duel{
  static titleRival(opts,foe){
    const card=titleCard(opts)
    if(!card)return foe
    const {hp,pace,force,chains}=card
    return {...foe,hp,pace,force,chains}
  }
  constructor(f){
    // Saved matches predate this observer. Preserve their original decisions.
    this.awayDamage=new FacialDamage()
    this.homeDamage=new FacialDamage()
    // A fast practice reset or a new round must not re-arm a flash.
    this.sight=null
    this.contactMode=f.opts.contacto===1
    this.bodyPlay=f.opts.cuerpo===1&&f.opts.mode!=='tutorial'
    this.corners=f.opts.esquina===1
    // An existing recording keeps the stance and PRNG decisions it was
    // made with. No additional random samples are drawn for new cards.
    this.title=titleCard(f.opts)
    this.card=this.title||(f.opts.cartel===1?cartel[f.opts.rival]:null)
    this.style=this.card?.style??(f.opts.rival*7+1)%3
    this.id=f.opts.rival
    this.level=clamp(.1+this.id*.032+.16*f.opts.difficulty)
    this.lead=this.card?.lead??(this.id===6?1:-1)
    this.delay=Math.round(17-this.level*9)
    if(this.title)this.delay=13-this.title.rank-f.opts.difficulty
    this.bias=0;this.pattern=0;this.pressure=0;this.exposure=0;this.observed=[]
    this.load=Object.fromEntries(channels.map(k=>[k,state()]))
    this.stepX=state();this.stepZ=state();this.slip=state();this.reset(f);this.foe(f,null)
  }
  receiveHome(hit,head,move){
    if(this.contactMode){
      if(!hit.contact)Object.assign(hit,buttonContact(hit.high,hit.blocked,hit.force*14/2.81))
      hit.impulse??=hit.transferSpeed===undefined?hit.force*14:hit.transferSpeed*2.81
      if(this.title&&hit.transferSpeed!==undefined)hit.impulse*=Math.sqrt(this.title.kg/99)
    }
    const cue=sightCue(hit,head,move,this.sight)
    if(cue)this.sight=hit.pov=cue
    this.homeHit=hit
    this.travel?.press(hit,true)
    if(!hit.high||hit.blocked)return
    const [x,y,z]=head||[0,1.68,0]
    // The near fighter faces the opposite way in the ring.
    const offset=[x-hit.point[0],hit.point[1]-y,z-hit.point[2]]
    this.homeDamage.add({...hit,offset})
  }
  reset(f){
    if(this.title){
      this.knees=state()
      this.lowReads=0
      this.lowUntil=0
      this.series=null
    }
    this.clinch=f.opts?.amarre===1?new Clinch(f):null
    this.feint=f.opts?.amague===1?new Feint():null
    this.visualSlip=null
    this.returnCover=null
    this.counterLevel=0
    this.counterRun=0
    this.travel=this.bodyPlay?new RingTravel():null
    this.exchange=this.bodyPlay?new BodyExchange():null
    this.next=f.frame+22;this.targetX=this.targetZ=this.evade=0
    this.vision=[];this.read=null;this.lastRead=-1;this.committedUntil=0
    this.sequence=0;this.prefer=0;this.rememberUntil=0;this.patternSide=0
    this.guardUntil=this.escapeUntil=0
    this.stepX=state();this.stepZ=state();this.slip=state()
    this.guardHits=[null,null]
    this.captureFrame=null;this.captureTime=-Infinity;this.motion=null
    this.nextAccent=0
    this.last=null;this.homeHit=null;this.observed.length=0;this.bias=0;this.pattern=0;this.pressure=0
    // After a count the stance is already planted. Start the next step
    // from those two marks, without replaying a lifted foot from the KO.
    const stood=f.state==='count'&&f.down==='enemy'&&this.pose?.steps&&standingGuard(f,this.pose)
    this.steps=stood?stood.steps.map(step=>({...step})):
      [-1,1].map(side=>({side,x:.158*side,z:.88-side*this.lead*.134,lift:0}))
    this.afterRise=stood?{frame:f.frame,pose:stood}:null
    this.swingFoot=null
    for(const key of channels)this.load[key]=state()
  }
  footwork(x,z){
    // Commit one foot at a time. The lead foot opens a lane and the other
    // catches up, including a short recovery step after a heavy counter.
    if(!this.swingFoot){
      let score=.052
      for(const foot of this.steps){
        const dx=x+.158*foot.side-foot.x,dz=z-.134*foot.side*this.lead-foot.z
        const cost=Math.hypot(dx,dz)+.24*(foot.side*dx-foot.side*this.lead*dz)
        if(cost>score){
          score=cost
          this.swingFoot={foot,x:foot.x,z:foot.z,dx,dz,t:0}
        }
      }
    }
    const move=this.swingFoot
    if(!move)return
    const u=++move.t/(this.title?10-.5*this.title.rank:10)
    move.foot.x=move.x+move.dx*curve(u)
    move.foot.z=move.z+move.dz*curve(u)
    move.foot.lift=.043*Math.sin(Math.PI*u)
    if(u>=1){move.foot.lift=0;this.swingFoot=null}
  }
  get adaptive(){return this.readsEnabled}
  see(f,hit,blocked){
    if(!this.adaptive)return
    const read={at:f.frame+this.delay,side:f.player.side,level:hit?.miss?0:f.player.high?1:-1,
      force:hit?.power||1,blocked,counter:!!f.open&&!blocked&&!hit?.miss&&hit?.contact!=='glance'}
    // A high straight can land on a taller fighter's chest. Remember
    // where the glove actually arrived, only after a measured collision.
    if(this.title&&f.opts.cadencia===1&&hit?.center&&!f.lost&&f.ring?.player?.arms.every(Boolean))
      read.mark={frame:f.frame,x:hit.center[0],y:hit.center[1],type:hit.technique,side:read.side,
        pocket:blend(f.ring.player.hip,f.ring.player.chest,.44)}
    this.observed.push(read)
  }
  readSeries(mark,difficulty){
    const last=this.series,time=last&&mark.frame-last.frame
    // An interruption buys a free beat. A seasoned rival can recognise
    // the old tempo if the same line then recurs exactly a beat later.
    const skipped=difficulty&&last?.run>=7-2*difficulty&&Math.abs(time-2*last.beat)<9
    const dt=skipped?time*.5:time
    const same=last&&dt>=22&&dt<=91&&last.type===mark.type&&Math.abs(last.y-mark.y)<.109
    const timed=same&&(!last.beat||Math.abs(last.beat-dt)<=11)
    mark.beat=!same?0:timed&&last.beat?last.beat*.6+dt*.4:dt
    mark.run=timed?Math.min(8,last.run+1):same?2:1
    mark.switches=same&&(skipped?last.switches:mark.side!==last.side)
    // Only the final two experts can follow two separate lanes. Require
    // three complete pairs on the same sides, arcs, heights and tempo.
    if(difficulty===2&&this.title.rank>=3&&last&&time>=22&&time<=91&&
      mark.side!==last.side&&Math.abs(mark.y-last.y)>.165){
      const samePair=sameLane(last.opposite,mark)&&Math.abs(time-last.interval)<=9
      mark.opposite={x:last.x,y:last.y,side:last.side,type:last.type}
      mark.interval=samePair?last.interval*.65+time*.35:time
      mark.links=samePair?Math.min(10,last.links+1):2
    }else if(last?.links>=6&&sameLane(last,mark)&&Math.abs(time-2*last.interval)<=9){
      // A missed beat is not another observation. Resume only after a
      // measured contact confirms the same hand on its familiar line.
      mark.opposite=last.opposite
      mark.interval=last.interval
      mark.links=last.links
    }
    this.series=mark
  }
  repetition(f){
    const s=this.series
    if(!s||!f.ring||f.lost||this.clinch?.busy)return null
    if(s.links>=6)return f.frame<=s.frame+s.interval+10?s:null
    return s.run>=4-f.opts.difficulty&&f.frame<=s.frame+s.beat+14?s:null
  }
  anticipate(f){
    // Expert opponents commit to a level from past counters only. Always
    // leave a fast reply, the other level and a tired rival unprotected.
    const e=f.enemy
    this.returnCover=null
    if(f.opts.lectura!==1||!this.adaptive||this.counterRun<2||e.stamina<24||f.open<16)return
    const delay=10+this.style*2+(e.stamina<49?3:0)
    if(f.open<=delay+3)return
    this.returnCover={high:this.counterLevel>0,at:f.frame+delay}
  }
  returning(f){
    return f.open&&this.returnCover&&f.enemy.stamina>=12&&!this.clinch?.busy&&
      (f.enemy.action==='hit'||f.enemy.action==='recover')?this.returnCover:null
  }
  guard(f){
    return f.rand()<clamp(.55+this.bias*(.23+.25*this.level),.16,.9)
  }
  choose(f,chains,moves){
    // Prefer the exposed level. Slow down tired fighters and avoid the
    // same opening twice, without giving them access to queued input.
    const weights=chains.map(chain=>{
      const m=moves[chain[0]],zone=m.high?1:-1
      let w=1+.85*zone*this.exposure
      if(this.card){
        if(m.id===this.card.signature)w*=1.66
        if((this.id===1||this.id===8)&&chain[1]===m.id)w*=2.15
        if(this.id===17&&chain.length>=3&&f.enemy.stamina>=58)w*=1.45
      }
      if(m.id===this.previousMove)w*=.45
      if(this.corners&&this.read){
        // A long jab can close distance. Inside, favor the uncovered side.
        const inside=this.read.forward>.043
        const hook=m.id===2||m.id===5
        if(inside&&hook)w*=1.48
        if(this.travel?.ropes){
          if(chain.length>1)w*=.42
          if(inside?hook:m.id===0||m.id===3)w*=1.84
        }
        if(!inside&&!hook&&chain.length===1)w*=1.29
        if(this.prefer===m.side&&this.rememberUntil>f.frame)w*=1.73
        if(m.side===this.read.exposed&&this.read.exposed)w*=1.38
        if(this.style===2&&chain.length>1)w*=1.36
        if(this.style===0&&this.pressure>.48&&chain.length===1)w*=1.48
      }
      if(chain.length>1)w*=f.enemy.stamina<36?.09:1+.25*this.level
      if(m.id===0||m.id===3)w*=1+this.pressure*.34+(this.stepZ.x>0?.36:0)
      if(m.id===2||m.id===5)w*=1+Math.abs(this.pattern)*.47
      return Math.max(.055,w)
    })
    let draw=f.rand()*weights.reduce((a,b)=>a+b,0)
    let index=0
    while(index<weights.length-1&&(draw-=weights[index])>0)index++
    const opening=this.title&&this.openingRound!==f.round
    if(opening)this.openingRound=f.round
    let result=opening?this.title.chains[0]:chains[index]
    if(!opening&&this.repetition(f)){
      const inside=result.findIndex(id=>!moves[id].high)
      if(inside>0)result=result.slice(inside)
    }
    this.previousMove=result[0]
    // Several later opponents have no single-shot entries in their
    // playbook. They must still be able to break off an expensive series.
    const budget=1+Math.floor(Math.max(0,f.enemy.stamina-22)/17)
    return result.slice(0,budget)
  }
  // Hand speed and the notice period are separate clocks. With tracked
  // hands a clash can occur on the first swept frame, before full extension.
  wind(f,minimum,frames){
    const {rank,flight}=this.title
    const hook=f.move.id===2||f.move.id===5
    f.enemy.flight=flight+(hook?4:0)
    const margin=f.ring?f.enemy.flight-1:0
    return Math.max(minimum+4-rank,frames)+margin
  }
  recovery(f){
    const base=f.move.recover
    if(!this.title)return base
    if(!f.queue.length)return base+(this.id===17?12:0)
    const rhythm=[.88,.78,.69,.59,.49][this.title.rank]
    // The last hand is deliberately late. The previous one is still a
    // valid counter opportunity, but the long reset follows the last.
    return Math.max(16,Math.round(base*rhythm))+(this.id===17&&f.queue.length===1?11:0)
  }
  observe(f){
    // Copy only visible positions, sampled every four simulation ticks.
    if(f.frame>=this.lastRead+4){
      const seen=f.ring?.player
      const [a,b]=seen?.arms||[]
      const front=seen?.head
      const level=arm=>arm?clamp((arm.fist[1]-seen.chest[1])*5,-1,1):0
      const l=level(a),r=level(b)
      this.vision.push({at:f.frame+this.delay,lane:front?.[0]||0,
        forward:front?.[2]||0,shield:a&&b?(l+r)*.5:f.player.action==='guard'?.86:0,
        exposed:a&&b&&Math.abs(l-r)>.6?(l>r?1:-1):0})
      this.lastRead=f.frame
    }
    while(this.vision.length&&this.vision[0].at<=f.frame)this.read=this.vision.shift()
  }
  tick(f){
    this.readsEnabled=f.opts.mode!=='tutorial'&&!(f.training&&f.opts.fixedMove>=0)
    if(this.corners&&this.adaptive)this.observe(f)
    const e=f.enemy,free=!this.clinch?.busy&&(e.action==='idle'||e.action==='recover'&&e.t>9)
    this.bias*=.9984;this.pattern*=.998;this.pressure*=.986
    while(this.observed.length&&this.observed[0].at<=f.frame){
      const read=this.observed.shift()
      this.exchange?.observe(read)
      if(read.mark)this.readSeries(read.mark,f.opts.difficulty)
      if(this.title&&f.opts.difficulty&&read.level){
        // Read the repeated level after the perception delay, even if the
        // player alternates hands. A switch upstairs beats this low cover.
        this.lowReads=read.level<0?Math.min(4,this.lowReads+1):0
        if(this.lowReads>=2)this.lowUntil=f.frame+53+3*this.title.rank
        else if(!this.lowReads)this.lowUntil=0
      }
      if(f.opts.lectura===1&&read.counter){
        this.counterRun=read.level===this.counterLevel?Math.min(4,this.counterRun+1):1
        this.counterLevel=read.level
      }
      if(read.level)this.bias=.61*this.bias+.39*read.level
      if(this.corners){
        const continuing=read.side===this.patternSide&&f.frame<this.rememberUntil
        this.sequence=continuing?Math.min(4,this.sequence+1):1
        this.patternSide=read.side;this.rememberUntil=f.frame+95
        this.prefer=read.blocked||!read.level?-read.side:0
      }
      this.pattern=.56*this.pattern+.44*read.side
      this.pressure=clamp(this.pressure+.36*read.force,0,1.6)
      this.next=Math.min(f.frame,this.next)
      if(read.blocked&&e.action==='idle'&&e.stamina>35)e.duration=Math.min(e.duration,e.t+11)
    }
    this.exchange?.tick(this,f)
    this.travel?.tick(this,f)
    if(e.action==='idle'&&!f.open&&e.stamina<24&&this.repetition(f)){
      // Spend the next beat covering and breathing instead of launching
      // an exhausted attack. No regeneration bonus or forced block.
      e.duration=Math.max(e.duration,Math.min(110,e.t+Math.ceil((24-e.stamina)/.34)))
    }
    if(!this.adaptive)this.evade=this.targetX=this.targetZ=0
    else if(f.frame>=this.next&&free&&!f.open){
      const seen=f.ring?.player
      const gloves=this.corners?null:seen?.arms.filter(Boolean)
      const shield=gloves?.length?gloves.reduce((n,a)=>n+clamp((a.fist[1]-seen.chest[1])*5,-1,1),0)/gloves.length:
        f.player.action==='guard'?.86:0
      this.exposure=.44*this.exposure-.56*(this.corners?(this.read?.shield??0):shield)
      const lane=this.corners?(this.read?.lane||0):seen?.head[0]||0
      const corner=this.pattern>.26?-1:this.pattern<-.26?1:f.rand()<.5?-1:1
      const read=Math.abs(this.bias)+Math.abs(this.pattern)*.42
      const escape=this.pressure>.53&&f.rand()<.21+this.level*.37+read*.21
      this.targetX=clamp(lane*.56+corner*(escape?.134:.035+.061*f.rand()),-.207,.207)
      this.targetZ=escape||e.stamina<30?.081:-.035+.042*f.rand()
      this.escapeUntil=escape?f.frame+17:0
      this.evade=escape?corner*.093:0
      if(read>.42&&f.rand()<.38+.5*this.level){
        e.high=this.bias>0;this.guardUntil=f.frame+26
      }
      this.next=f.frame+26+Math.round(f.rand()*24)
      if(this.corners&&this.read&&f.frame>=this.committedUntil){
        const repetition=this.sequence>=2&&f.frame<this.rememberUntil
        const retreat=e.stamina<28||this.pressure>.89||this.read.forward>.128
        if(retreat||repetition){
          // The current step must finish before another change of lane.
          const way=repetition?-this.patternSide:corner
          this.targetX=clamp(this.stepX.x*.44+.12*way+.35*lane,-.215,.215)
          this.targetZ=retreat?.09:.015
          this.escapeUntil=f.frame+17
          this.evade=way*(this.style===0?.104:.071)
          this.committedUntil=f.frame+19
        }else if(this.style===2&&e.stamina>55){
          this.targetZ=clamp(this.read.forward*.44-.043,-.068,.027)
        }
      }
      this.exchange?.steer(this,f)
    }
    this.feint?.react(f)
    if(f.frame>=this.escapeUntil)this.evade=0
    const closing=e.action==='wind'||e.action==='hit'
    if(this.title){
      // A taller fighter lowers his centre to work inside, settles over
      // the front leg to punch, then takes a moment to recover his height.
      const level=this.clinch?.busy?.79:f.open||e.action==='stun'?.67:closing?.53:f.ring?.29:0
      spring(this.knees,level*(this.title.stature-1),158,21)
    }
    spring(this.slip,free&&!f.open?this.evade:0,276,27)
    spring(this.stepX,this.targetX,46,12.7)
    spring(this.stepZ,closing?-.048:f.open?-.025:this.targetZ,63,15)
    for(const key of channels){
      const soft=['root','fold','back','ribs'].includes(key)
      spring(this.load[key],0,soft?96:key==='pitch'?232:315,soft?14:22)
    }
  }
  // During a speed ramp, more than one pose can arrive between ticks.
  // Measure between consumed captures, preserving identity for repeated
  // samples and keeping the corrected interval on the existing replay tape.
  capture(sample,time){
    return consumePose(this,sample,time)
  }
  // The bell precedes the first collision update by one tick. Rejoin the
  // current guard at the end of a tracked count without creating a live
  // ring, advancing a punch or retaining the camera sample.
  watchRise(f,sample){
    this.riseView=null
    if(!sample||f.state!=='count'||!this.knockStance||f.rise<=.88)return
    const pose=unpackPose(sample),weight=curve((f.rise-.88)/.105)
    this.riseView={pose,weight,head:blend(this.knockStance.head,pose.head,weight)}
  }
  // Both mitts share the same contact clock. Pressure returns to zero
  // before the slower elbow spring has finished settling.
  gloveLoad(hit,age){
    if(age<0||age>=7)return 0
    const brush=hit.contact==='glance'
    const amount=brush?.18+.38*hit.square:hit.blocked?.78:1
    const time=age*(brush?1.7:hit.blocked?1.16:1)
    return clamp(hit.force*amount*(.34+.66*curve(time/1.05))*(1-curve((time-1.15)/5.3)))
  }
  // Work in fractional 60 Hz ticks. Re-evaluate the rate immediately after
  // contact, even if a display interval straddles two simulation steps.
  present(f,phase,budget,tick,enabled){
    while(budget>0){
      const hit=this.last,age=hit?f.frame-hit.frame:Infinity
      const ramp=enabled&&hit?.cinema&&age>=0&&age<10?
        hit.cinema*(1-curve((age-2)/8)):0
      // Hold a clean heavy connection long enough to read the compression
      // and the first rebound. Keep real camera samples flowing in live play.
      const rate=Math.max(f.ring ? .48 : .115,1-(.76+.128*curve((ramp-.79)/.18))*ramp)
      const cost=(1-phase)/rate
      if(budget+1e-9<cost)return phase+budget*rate
      budget-=cost;phase=0
      if(!tick())break
    }
    return phase
  }
  avoids(f){
    return this.adaptive&&!this.clinch?.busy&&!f.open&&!f.player.special&&f.enemy.action==='idle'&&
      (f.player.high&&Math.abs(this.slip.x)>.059||this.stepZ.x>.069)
  }
  receive(f,hit,blocked,counter){
    const p=f.player,r=this.load,side=p.side,high=p.high
    const type=p.special?1024:p.technique
    const direction=hit?.direction||(type===4096?[-side*.35,-.48,.804]:type===8192?[-side*.53,.54,.653]:
      [type===512?-side*.77:-side*.16,type===1024?.81:high?.08:-.11,type?.63:.98])
    const measured=this.contactMode&&hit?.contact
    const dir=measured?hit.reaction:direction
    const center=(high?this.pose?.head:this.pose?.chest)||[0,high?1.68:1.47,.83]
    const point=hit?.point||(blocked&&this.pose?plus(this.pose.arms[side<0?0:1].fist,0,0,-.082):
      plus(center,side*(type===512||type===8192?.095:.051),high?(type===1024?-.096:type===4096?-.009:-.058):-.119,
        !high&&this.exchange?-.143:-.09))
    const dx=clamp((point[0]-center[0])/.112,-1,1)
    const square=measured?hit.square:hit?.normal?clamp(-dot(dir,hit.normal)):.94
    const speed=hit?.speed||(p.special?6.9:p.strong?5.3:3.75)
    const surface=r.back.v+(high?r.headZ.v:0)
    const closing=clamp(speed*square-dir[2]*surface,0,12)
    // The sweep already includes the target's velocity. Subtracting the
    // recoil spring again would make the same contact depend on tick rate.
    const transferSpeed=measured?hit.transferSpeed:.27*speed+.73*closing
    const impulse=(.91+.18*counter)*(3.09+3.3*(hit?.transfer||0))*transferSpeed
    const force=clamp(impulse/14,measured?.01:.08,1.68)
    const inertia=this.title?Math.sqrt(102/this.title.kg):1
    const k=force*(blocked?.22:1)*inertia,yaw=clamp(dx*dir[2]+dir[0],-1,1)
    const past=clamp(1-f.enemy.stamina/100)
    const push=(name,value)=>{r[name].v+=value*k}
    if(!blocked&&hit){
      const corrected=measured?hit.power:hit.power*(1-clamp(surface*.11,-.14,.19))
      // Keep perceived damage, stagger and the sound on the same impulse.
      hit.power=clamp(f.opts.respuesta===1?.57*corrected+.43*force:corrected,measured?.04:.21,1.55)
    }
    if(blocked){
      const edge=hit?.guardArm??(side<0?0:1)
      r[edge?'right':'left'].v+=force*2.43
    }
    if(high){
      push('headX',dir[0]*2.4+.57*yaw)
      push('headY',dir[1]*2.03+.18)
      push('headZ',dir[2]*2.19)
      if(!this.contactMode){
        push('yaw',15.8*yaw);push('roll',-4.9*dir[0]-2.2*yaw)
        push('pitch',-6.4*dir[2]-11*dir[1])
      }
      push('ribs',2.3*yaw)
    }else if(this.exchange&&!blocked){
      // Contact pulls one shoulder inward first. The head lags behind the
      // chest, while an oblique punch turns the spine over the planted hip.
      const flank=Math.abs(dx)>.17?Math.sign(dx):side
      const drive=.42+.58*square
      push('fold',(4.45+past*1.19)*drive)
      push('ribs',(3.1*yaw+1.86*dx)*drive)
      push('headY',-1.02*drive);push('headX',-.63*dx)
      push('pitch',3.29*drive);push('roll',-1.63*flank*drive)
      push('back',.42*dir[2]*drive)
      f.enemy.stamina=Math.max(0,f.enemy.stamina-(8+5*force)*k*drive)
    }else{
      push('fold',4.15);push('ribs',4.1*yaw)
      push('headY',-1.4);push('headX',-.92*dx);push('pitch',2.46)
      f.enemy.stamina=Math.max(0,f.enemy.stamina-7*k)
    }
    push('root',dir[0]*1.2+.33*yaw)
    push('back',dir[2]*(.94+past*.69))
    if(!blocked&&this.adaptive&&measured!=='glance'){
      if(counter||force>1.14||!high&&f.enemy.stamina<31)f.queue=[]
      if(force>.8)this.targetZ=.046
    }
    // Preserve the incoming vector and the local contact BEFORE the recoil.
    // They are presentation data only. Do not move the collision volumes.
    // Keyboard straights land higher than hooks. When a punch is tracked
    // its measured contact wins, including glancing shots. Keep simulation
    // torque above independent of the presentation target for old tapes.
    if(high&&!blocked&&!hit&&!type){
      point[0]=center[0]+side*(p.strong?.051:.017)
      point[1]=center[1]+(p.strong?.019:-.029)
    }
    const offset=point.map((v,i)=>v-center[i])
    const clean=high&&!blocked&&square>=.61&&f.opts.mode!=='tutorial'
    const accent=clean&&f.frame>=this.nextAccent&&
      (force>=1.00||counter&&force>=.81||p.special&&force>=.8)
    const cinema=accent?clamp(.77+.38*(force-.88)+(counter ? .09 : 0),.72,1):0
    if(accent)this.nextAccent=f.frame+132
    const facing=this.pose?.face
    const attitude=facing?[facing[0],facing[1]+.22*this.pose.yaw-.71*center[0],facing[2]]:null
    this.last={frame:f.frame,point,side,force,high,blocked,square,impulse,attitude,
      offset,direction:direction.slice(),normal:hit?.normal?.slice(),technique:type,cinema}
    if(this.contactMode){
      this.last.reaction=dir.slice()
      if(blocked){
        this.last.guardArm=hit?.guardArm??(side<0?0:1)
        this.last.region=hit?.zone==='arm'?'forearm':'guard'
        this.guardHits[this.last.guardArm]=this.last
      }
      if(measured){
        const {contact,zone,slip,normalSpeed,tangentSpeed,deflect}=hit
        Object.assign(this.last,{contact,zone,slip,normalSpeed,tangentSpeed,deflect})
      }else Object.assign(this.last,buttonContact(high,blocked,speed,square))
    }
    // This rotation maps contact offsets back to the chest in ring space.
    if(this.exchange&&!high&&!blocked)this.last.bodyYaw=-(this.pose?.yaw||0)
    this.exchange?.absorb(this,f,this.last)
    this.travel?.press(this.last)
    this.awayDamage.add(this.last)
    if(this.contactMode&&high)headImpulse(this.last,push)
    return this.last
  }
  foe(f,prev){
    const e=f.enemy,t=f.frame/60,r=this.load
    const wind=e.action==='wind',feint=e.action==='feint',hit=e.action==='hit'
    const returning=this.returning(f)
    const closing=returning&&f.frame>=returning.at-6
    const open=f.open>0&&!closing||e.action==='stun'||e.stamina<12
    const fatigue=.68*(1-e.stamina/100)+.32*(1-e.hp/e.maxHp)
    const phase=e.t/Math.max(1,e.duration),load=(wind||feint)?Math.sin(Math.PI*phase):0
    const throwPhase=wind?curve(1-(e.duration-e.t)/(e.flight??14)):hit?1:e.action==='recover'?1-curve(e.t/14):0
    const weight=.012*Math.sin(t*4.1+this.id)*(.6+fatigue)
    // Only a tracked fighter needs a physical working distance. Step into
    // range with BOTH feet, without enlarging the target or stretching
    // Vega's arm. Keep an intentional retreat, shorter than a full retreat
    // against controls with a preset reach. Preserve previous replay tapes.
    const live=f.opts.distancia===1&&!!f.ring
    const series=live&&this.repetition(f)
    const pair=series?.links>=6&&series.opposite
    const ahead=series?series.frame+(pair?series.interval:series.beat)-f.frame:Infinity
    // A single prepared glove can still rise part-way when tired. Keep
    // the opposite target, earned counter window and stun unprotected.
    const effort=pair&&!f.open&&e.action!=='stun'?curve(e.stamina/9):open?0:1
    const guardLine=series?effort*curve(((pair?16:19)-ahead)/11)*curve(((pair?10:14)+ahead)/9):0
    const coverHand=pair&&((wind||feint)&&pair.side===e.side?-pair.side:pair.side)
    const tall=this.title?this.title.stature-1:0,lower=this.knees?.x??0
    const inside=live?.081-.021*throwPhase+.46*Math.max(0,this.stepZ.x)+.13*tall:0
    const x=this.stepX.x+r.root.x,z=.832+this.stepZ.x+r.back.x-inside
    this.footwork(x,z+.052)
    const brace=this.exchange?.pose(f.frame)
    const tuck=brace?.tuck||0,bend=tuck*(brace?.side||0)
    const card=this.card,stature=card?.stature??1
    const rise=.852*(stature-1)/1.48-(card?.dip||0)
    const yaw=(brace?.turn||0)-(card?.turn??.32)*this.lead-e.side*(throwPhase*.63-load*.26)+r.ribs.x+.06*Math.sin(t*3.4)
    const crouch=.023*load+.034*fatigue+.053*throwPhase*(!e.high)+Math.max(0,r.fold.x)*.26
    const y=1.47+weight-crouch-.043*tuck+rise+.47*tall-lower
    const chest=[x+this.slip.x*.52-e.side*.038*throwPhase+.035*bend,y,z-.084*throwPhase-.045*r.fold.x-.024*tuck]
    const head=plus(chest,this.slip.x*.65+r.headX.x+.013*Math.sin(t*3.6)-e.side*.044*throwPhase,
      .204+r.headY.x-.013*load-.018*tuck+.204*tall,-.046+r.headZ.x-.019*throwPhase-.075*r.fold.x-.018*tuck-.18*lower)
    const arms=[-1,1].map((side,i)=>{
      const active=side===e.side&&(wind||feint)
      const low=!(closing?returning.high:e.high)&&!active
      const guard=closing||f.frame<this.guardUntil
      const reach=side===this.lead?.042:0
      const recoil=r[i?'right':'left'].x
      const contact=this.guardHits[i]
      let ideal=plus(chest,side*((open?.21:guard?.085:.115)+(active?.07*load:0)),
        (low?(side===this.lead?-.076:-.035):.136)+(active?.026*load:0)-(open?.116:0)+.009*Math.cos(t*4+side)-(contact?0:recoil*.52),
        -.171-reach+(active?.107*load:0)+(contact?0:recoil)+side*.07*yaw)
      let elbow=plus(chest,side*(.207+.047*load*active),-.151-.056*low,-.067)
      if(card&&!brace&&!open&&!active&&!guard&&!contact){
        const lead=side===this.lead
        const shift=lead?card.guard:card.guard*.24
        // Alter the resting pose, never the aim of a committed punch or
        // the glove that is already in contact with the other boxer.
        ideal=plus(ideal,side*card.width,shift,lead?-card.reach:0)
        elbow=plus(elbow,side*.67*card.width,.58*shift,lead?-.54*card.reach:0)
      }
      if(brace&&!brace.releasing){
        const near=side===brace.side
        const drop=near?.248*tuck:.134*brace.sag
        ideal=plus(chest,side*(.096+(near?.044:.078)*tuck),.145-drop,
          -.196+.047*tuck*(near?1:.45)+side*.048*yaw)
        elbow=plus(chest,side*(.194-(near?.052:.015)*tuck),-.153-drop*.56,-.09-.02*tuck)
      }
      if(live&&!brace&&!open&&!active&&!contact&&e.stamina>=20&&this.lowUntil>f.frame){
        const shield=curve((this.lowUntil-f.frame)/9)
        ideal=blend(ideal,plus(chest,side*.092,-.125-.33*tall,-.232),shield)
        elbow=blend(elbow,plus(chest,side*.136,-.291-.39*tall,-.144),shield)
      }
      if(live&&!brace){
        // Bring the guard in with the boxer. An active cover still closes
        // the centre. A solid catch takes a moment to settle back over the
        // same opening, with the forearm moving along with the glove.
        const age=contact?f.frame-contact.frame:100
        const absorbed=contact&&!active&&!guard&&age<44?
          curve((age-3)/7)*(1-curve((age-24)/20))*clamp(contact.force*1.36):0
        const lateral=(guard?0:.021+.087*tall)+.094*absorbed
        const level=(contact?.high?-.046:.031)*absorbed
        ideal=plus(ideal,side*lateral,level,.026+.011*throwPhase)
        elbow=plus(elbow,side*.37*lateral,.57*level,.009)
      }
      // Commit the free hand to the expected line, before the next
      // punch. Opening, changing levels or delaying still beats it.
      if(guardLine&&(!pair||side===coverHand)&&!active&&(!brace||brace.releasing)&&(!contact||f.frame-contact.frame>17)){
        const lane=pair?pair.x:(series.switches?-1:1)*series.x
        const dx=clamp(lane-chest[0],-.17,.17)
        const dy=clamp((pair||series).y-chest[1],-.275,.196)
        const front=side*dx>0||wind||feint
        const mark=front?dx:side*.116
        ideal=blend(ideal,plus(chest,mark,dy,-.257),guardLine)
        elbow=blend(elbow,plus(chest,side*.143+.26*mark,-.18+.57*dy,-.112),guardLine)
      }
      if(contact){
        // The struck end yields first. A high catch can lift the mitt,
        // while a blow on the forearm loads the elbow nearer the ribs.
        const [dx,dy,dz]=contact.reaction
        const forearm=contact.region==='forearm'
        const wrist=recoil*(forearm?.42:1),joint=recoil*(forearm?.83:.28)
        ideal=plus(ideal,dx*wrist,dy*wrist,dz*wrist)
        elbow=plus(elbow,dx*joint,dy*joint,dz*joint)
      }
      const fist=prev?blend(prev.arms[i].fist,ideal,.38):ideal
      const compression=contact?this.gloveLoad(contact,f.frame-contact.frame)*(contact.zone==='arm'?.09:1):clamp(recoil*13)
      return {fist,compression,elbow,brace:brace&&side===brace.side?tuck:0}
    })
    return this.pose={head,chest,steps:this.steps,stature,build:this.title?.build,hip:[x-.014*bend,1+weight-crouch*.56-.017*tuck+rise-.72*lower,z+.052],arms,yaw,
      face:[r.pitch.x+.074*tuck,r.yaw.x,r.roll.x-.055*bend],fold:r.fold.x+.096*tuck}
  }
}
