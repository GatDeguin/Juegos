// One deterministic fight clock for perception, balance and the visible guard.
// All distances in the collision model are metres. +Z points away from Vega.
import {FacialDamage} from './facial-damage.mjs'
import {BodyExchange} from './body-exchange.mjs'
import {RingTravel} from './ring-travel.mjs'
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const blend=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k)
const curve=x=>clamp(x)**2*(3-2*clamp(x))
const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const state=()=>({x:0,v:0})
function spring(s,goal,k,damping){
  s.v+=(k*(goal-s.x)-damping*s.v)/60
  s.x+=s.v/60
}
const channels=['headX','headY','headZ','yaw','pitch','roll','ribs','fold','root','back','left','right']
export class Duel{
  constructor(f){
    // Saved matches predate this observer. Preserve their original decisions.
    this.awayDamage=new FacialDamage()
    this.homeDamage=new FacialDamage()
    this.bodyPlay=f.opts.cuerpo===1&&f.opts.mode!=='tutorial'
    this.corners=f.opts.esquina===1
    this.style=(f.opts.rival*7+1)%3
    this.id=f.opts.rival
    this.level=clamp(.1+this.id*.032+.16*f.opts.difficulty)
    this.lead=this.id===6?1:-1
    this.delay=Math.round(17-this.level*9)
    this.bias=0;this.pattern=0;this.pressure=0;this.exposure=0;this.observed=[]
    this.load=Object.fromEntries(channels.map(k=>[k,state()]))
    this.stepX=state();this.stepZ=state();this.slip=state();this.reset(f);this.foe(f,null)
  }
  receiveHome(hit,head){
    this.homeHit=hit
    this.travel?.press(hit,true)
    if(!hit.high||hit.blocked)return
    const [x,y,z]=head||[0,1.68,0]
    // The near fighter faces the opposite way in the ring.
    const offset=[x-hit.point[0],hit.point[1]-y,z-hit.point[2]]
    this.homeDamage.add({...hit,offset})
  }
  reset(f){
    this.travel=this.bodyPlay?new RingTravel():null
    this.exchange=this.bodyPlay?new BodyExchange():null
    this.next=f.frame+22;this.targetX=this.targetZ=this.evade=0
    this.vision=[];this.read=null;this.lastRead=-1;this.committedUntil=0
    this.sequence=0;this.prefer=0;this.rememberUntil=0;this.patternSide=0
    this.guardUntil=this.escapeUntil=0
    this.stepX=state();this.stepZ=state();this.slip=state()
    this.captureFrame=null;this.captureTime=-Infinity;this.motion=null
    this.nextAccent=0
    this.last=null;this.homeHit=null;this.observed.length=0;this.bias=0;this.pattern=0;this.pressure=0
    this.steps=[-1,1].map(side=>({side,x:.158*side,z:.88-side*this.lead*.134,lift:0}))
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
    const u=++move.t/10
    move.foot.x=move.x+move.dx*curve(u)
    move.foot.z=move.z+move.dz*curve(u)
    move.foot.lift=.043*Math.sin(Math.PI*u)
    if(u>=1){move.foot.lift=0;this.swingFoot=null}
  }
  get adaptive(){return this.readsEnabled}
  see(f,hit,blocked){
    if(!this.adaptive)return
    this.observed.push({at:f.frame+this.delay,side:f.player.side,level:hit?.miss?0:f.player.high?1:-1,
      force:hit?.power||1,blocked})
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
    const result=chains[index]
    this.previousMove=result[0]
    // Several later opponents have no single-shot entries in their
    // playbook. They must still be able to break off an expensive series.
    const budget=1+Math.floor(Math.max(0,f.enemy.stamina-22)/17)
    return result.slice(0,budget)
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
    const e=f.enemy,free=e.action==='idle'||e.action==='recover'&&e.t>9
    this.bias*=.9984;this.pattern*=.998;this.pressure*=.986
    while(this.observed.length&&this.observed[0].at<=f.frame){
      const read=this.observed.shift()
      this.exchange?.observe(read)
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
    if(f.frame>=this.escapeUntil)this.evade=0
    const closing=e.action==='wind'||e.action==='hit'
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
    if(!sample||!Number.isFinite(time))return sample
    if(sample===this.captureFrame)return this.motion
    const ms=time-this.captureTime
    this.captureTime=time;this.captureFrame=sample
    this.motion=sample
    if(sample[0]&&Number.isFinite(ms)&&ms>sample[0]+2){
      this.motion=sample.slice()
      this.motion[0]=ms>220?0:Math.round(ms)
    }
    return this.motion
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
    return this.adaptive&&!f.open&&!f.player.special&&f.enemy.action==='idle'&&
      (f.player.high&&Math.abs(this.slip.x)>.059||this.stepZ.x>.069)
  }
  receive(f,hit,blocked,counter){
    const p=f.player,r=this.load,side=p.side,high=p.high
    const type=p.special?1024:p.technique
    const dir=hit?.direction||(type===4096?[-side*.35,-.48,.804]:type===8192?[-side*.53,.54,.653]:
      [type===512?-side*.77:-side*.16,type===1024?.81:high?.08:-.11,type?.63:.98])
    const center=(high?this.pose?.head:this.pose?.chest)||[0,high?1.68:1.47,.83]
    const point=hit?.point||(blocked&&this.pose?plus(this.pose.arms[side<0?0:1].fist,0,0,-.082):
      plus(center,side*(type===512||type===8192?.095:.051),high?(type===1024?-.096:type===4096?-.009:-.058):-.119,
        !high&&this.exchange?-.143:-.09))
    const dx=clamp((point[0]-center[0])/.112,-1,1)
    const square=hit?.normal?clamp(-dot(dir,hit.normal)):.94
    const speed=hit?.speed||(p.special?6.9:p.strong?5.3:3.75)
    const surface=r.back.v+(high?r.headZ.v:0)
    const closing=clamp(speed*square-dir[2]*surface,0,12)
    const impulse=(.91+.18*counter)*(3.09+3.3*(hit?.transfer||0))*(.27*speed+.73*closing)
    const force=clamp(impulse/14,.08,1.68)
    const k=force*(blocked?.22:1),yaw=clamp(dx*dir[2]+dir[0],-1,1)
    const past=clamp(1-f.enemy.stamina/100)
    const push=(name,value)=>{r[name].v+=value*k}
    if(!blocked&&hit){
      const corrected=hit.power*(1-clamp(surface*.11,-.14,.19))
      // Keep perceived damage, stagger and the sound on the same impulse.
      hit.power=clamp(f.opts.respuesta===1?.57*corrected+.43*force:corrected,.21,1.55)
    }
    if(blocked){
      const edge=hit?.guardArm??(side<0?0:1)
      r[edge?'right':'left'].v+=force*2.43
    }
    if(high){
      push('headX',dir[0]*2.4+.57*yaw)
      push('headY',dir[1]*2.03+.18)
      push('headZ',dir[2]*2.19)
      push('yaw',15.8*yaw);push('roll',-4.9*dir[0]-2.2*yaw)
      push('pitch',-6.4*dir[2]-11*dir[1])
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
    if(!blocked&&this.adaptive){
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
    const attitude=facing?[facing[0],facing[1]-.22*this.pose.yaw-.71*center[0],facing[2]]:null
    this.last={frame:f.frame,point,side,force,high,blocked,square,impulse,attitude,
      offset,direction:dir.slice(),normal:hit?.normal?.slice(),technique:type,cinema}
    if(this.exchange&&!high&&!blocked)this.last.bodyYaw=this.pose?.yaw||0
    this.exchange?.absorb(this,f,this.last)
    this.travel?.press(this.last)
    this.awayDamage.add(this.last)
    return this.last
  }
  foe(f,prev){
    const e=f.enemy,t=f.frame/60,r=this.load
    const wind=e.action==='wind',feint=e.action==='feint',hit=e.action==='hit'
    const open=f.open>0||e.action==='stun'||e.stamina<12
    const fatigue=.68*(1-e.stamina/100)+.32*(1-e.hp/e.maxHp)
    const phase=e.t/Math.max(1,e.duration),load=(wind||feint)?Math.sin(Math.PI*phase):0
    const throwPhase=wind?curve(1-(e.duration-e.t)/14):hit?1:e.action==='recover'?1-curve(e.t/14):0
    const weight=.012*Math.sin(t*4.1+this.id)*(.6+fatigue)
    const x=this.stepX.x+r.root.x,z=.832+this.stepZ.x+r.back.x
    this.footwork(x,z+.052)
    const brace=this.exchange?.pose(f.frame)
    const tuck=brace?.tuck||0,bend=tuck*(brace?.side||0)
    const yaw=(brace?.turn||0)-.32*this.lead-e.side*(throwPhase*.63-load*.26)+r.ribs.x+.06*Math.sin(t*3.4)
    const crouch=.023*load+.034*fatigue+.053*throwPhase*(!e.high)+Math.max(0,r.fold.x)*.26
    const y=1.47+weight-crouch-.043*tuck
    const chest=[x+this.slip.x*.52-e.side*.038*throwPhase+.035*bend,y,z-.084*throwPhase-.045*r.fold.x-.024*tuck]
    const head=plus(chest,this.slip.x*.65+r.headX.x+.013*Math.sin(t*3.6)-e.side*.044*throwPhase,
      .204+r.headY.x-.013*load-.018*tuck,-.046+r.headZ.x-.019*throwPhase-.075*r.fold.x-.018*tuck)
    const arms=[-1,1].map((side,i)=>{
      const active=side===e.side&&(wind||feint)
      const low=!e.high&&!active
      const guard=f.frame<this.guardUntil
      const reach=side===this.lead?.042:0
      const recoil=r[i?'right':'left'].x
      let ideal=plus(chest,side*((open?.21:guard?.085:.115)+(active?.07*load:0)),
        (low?(side===this.lead?-.076:-.035):.136)+(active?.026*load:0)-(open?.116:0)+.009*Math.cos(t*4+side)-recoil*.52,
        -.171-reach+(active?.107*load:0)+recoil+side*.07*yaw)
      let elbow=plus(chest,side*(.207+.047*load*active),-.151-.056*low,-.067)
      if(brace&&!brace.releasing){
        const near=side===brace.side
        const drop=near?.248*tuck:.134*brace.sag
        ideal=plus(chest,side*(.096+(near?.044:.078)*tuck),.145-drop,
          -.196+.047*tuck*(near?1:.45)+side*.048*yaw)
        elbow=plus(chest,side*(.194-(near?.052:.015)*tuck),-.153-drop*.56,-.09-.02*tuck)
      }
      const fist=prev?blend(prev.arms[i].fist,ideal,.38):ideal
      const compression=clamp(recoil*13)
      return {fist,compression,elbow,brace:brace&&side===brace.side?tuck:0}
    })
    return this.pose={head,chest,steps:this.steps,hip:[x-.014*bend,1+weight-crouch*.56-.017*tuck,z+.052],arms,yaw,
      face:[r.pitch.x+.074*tuck,r.yaw.x,r.roll.x-.055*bend],fold:r.fold.x+.096*tuck}
  }
}
