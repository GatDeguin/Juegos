import {HeavyBag} from './heavy-bag.mjs'
import {Ring,packPose,unpackPose} from './ring.mjs'
import {Mitts} from './manoplas.mjs'
import {DoubleEnd} from './pera-loca.mjs'

// Numbers denote lead and rear punches. A minus sign changes height.
// Movements are timed separately, so a slip can never double as a strike.
const sequences={
  pads:    [[1,2,'g'],[1,-2,3,'g'],[1,2,-3,6,'g']],
  double:  [[1,'d','g'],[2,'d','g'],[1,'d','g',2,'d','g']],
  shadow:  [[1,2,'g','l','c'],[1,-2,'g','r','c'],[1,2,3,'g','l','c',-2,5,'g']],
  feet:    [['g','l','c','r','c'],['r','l','c','b','c'],['l','b','r','c','l','r','c']],
  combos:  [[1,2,'g'],[1,-2,3,'g'],[1,2,-3,4,'g']],
  distance:[[1,'d','g'],[-2,'d','g'],[2,'d','g',-1,'d','g']],
  rounds:  [[1,2],[1,-2,1,2],[1,2,-1,-2]]
}
export const stations=Object.keys(sequences)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const guard=pose=>pose.arms.every(a=>a&&a.fist[1]>=pose.head[1]-.232&&
  Math.abs(a.fist[0]-pose.head[0])<.31&&a.fist[2]-pose.chest[2]<.40)
const empty=()=>({hits:0,tries:0,aim:0,tempo:0,breaks:0})
const tag={l:-1,r:1,b:0,c:0}
const duration=30*60,rest=6*60
function punch(n,southpaw,simple){
  if(typeof n!=='number')return null
  const id=Math.abs(n),high=n>0
  const side=((id-1)%2?1:-1)*(southpaw?-1:1)
  const technique=simple?0:[0,512,1024][(id-1)>>1]
  return {side,high,technique,digit:simple?2-id%2:id,
    bits:technique|((high?1:4)<<(side>0?1:0))}
}
// A virtual gate for shadowboxing, with no stopping plane, sound of
// leather or visible contact point. A reach still has to cross the gate.
class Air {
  step(){}
  shape(){
    const at=(x,y)=>[x,y,.701]
    return {bag:true,bottom:at(0,1),top:at(0,1.9),pads:[
      [at(-.39,1.635),at(.39,1.635),.125,'head'],
      [at(-.39,1.23),at(.39,1.23),.125,'body']]}
  }
  support(arm){return arm}
}

// The tape stencils and the IK targets share their exact landing points.
// The avatar faces -Z in the scene. Its boot array is ordered screen R,L.
export function bootsAt(side,back,southpaw){
  const x=.246*side,z=-.197*Number(back)+.082*Math.abs(side),yaw=-side*.31
  return [1,-1].map(s=>{
    const stance=s*(southpaw?1:-1)
    return {x:x+.151*s*Math.cos(yaw)+.135*stance*Math.sin(yaw),
      z:z-.084+.135*stance*Math.cos(yaw)-.151*s*Math.sin(yaw),
      yaw,lift:0,pitch:0}
  })
}

function newCircuit(kind,southpaw,simple){
  const air=kind==='shadow'||kind==='feet'
  return {kind,southpaw,simple,air,equipment:kind==='pads'?new Mitts():
    kind==='double'?new DoubleEnd():air?new Air():null,
    sets:sequences[kind],totalMarks:sequences[kind].flat().length,level:0,index:0,goal:null,info:'',infoEnd:0,
    wins:0,errors:0,tempo:0,beats:0,defended:0,failed:0,steps:0,stops:0,
    stage:[empty(),empty(),empty()],lastPunch:-1,delay:0,completed:false,
    energy:100,breakTime:0,clock:duration,resting:false,
    success:0,attempts:0,ready:0,rebound:null,stepPlan:null,boot:null}
}

export class GymCircuit extends HeavyBag{
  constructor(kind,kg=40,southpaw=false,simple=false){
    super(false,kg)
    if(!stations.includes(kind))throw Error('Unknown gym exercise')
    const c=this.circuit=newCircuit(kind,southpaw,simple)
    this.setGoal()
    c.equipment?.step(0,c.goal)
    this.customSupport=!!c.equipment
    this.marked=kind==='combos'||kind==='distance'||kind==='rounds'
    this.limit=kind==='rounds'?3*duration+2*rest:Infinity
  }
  get goal(){
    const g=this.circuit.goal
    return !g?-1:(g.high?0:2)+(g.side>0?1:0)
  }
  setGoal(){
    const c=this.circuit
    c.action=c.sets[c.level][c.index]
    c.goal=punch(c.action,c.southpaw,c.simple)
    c.hold=0;c.ready=this.frame
    c.beat=[54,47,42][c.level]
    // Work with the first swing. Faster pad combinations are possible
    // with a coach than with a freely suspended 25 kg bag.
    if(c.kind==='combos')c.beat=[74,71,68][c.level]
    if(c.kind==='rounds')c.beat=[65,56,48][c.level]
    c.due=c.lastPunch<0?0:c.lastPunch+c.beat
    c.cued=false
  }
  shape(){return this.circuit.equipment?.shape()||super.shape()}
  squeeze(side){return this.circuit.equipment?.squeeze?.(side)??super.squeeze(side)}
  support(arm,glove,touch,age){
    const eq=this.circuit.equipment
    return eq?eq.support(arm,glove,touch,age):super.support(arm,glove,touch,age)
  }
  info(message,frames=53){const c=this.circuit;c.info=message;c.infoEnd=this.frame+frames}
  sound(f,name,power=.52,side=0,high=true){
    f.events.push({kind:'gym',sound:name,power,side,high,frame:f.frame,who:'player'})
  }
  fault(note){
    const c=this.circuit
    this.chain=0;c.errors++;c.stage[c.level].breaks++
    this.info(note)
  }
  next(f){
    const c=this.circuit
    if(++c.index===c.sets[c.level].length){
      c.index=0
      if(c.kind!=='rounds'){
        c.wins++
        if(c.level===2){this.finish(f);return}
        c.level++
        this.info('next')
        c.lastPunch=-1
        this.sound(f,'cue',.87,1)
      }
    }
    this.setGoal()
  }
  finish(f){
    const c=this.circuit
    c.completed=true;c.goal=null;c.action='end'
    f.player.points=this.score
    f.end('draw','TIME')
  }
  move(f,keys,pose){
    const c=this.circuit
    // Webcam motion stays relative to the calibrated midline. The torso
    // indicates a lane; neither ankle position nor leg force is inferred.
    const x=pose?.chest[0]??0
    const side=pose?(Math.abs(x)>(c.lane===Math.sign(x)?.071:.098)?Math.sign(x):0):keys&16?-1:keys&32?1:0
    const back=pose?pose.chest[2]<-.108||pose.head[1]<1.54:!!(keys&64)
    const covered=pose?guard(pose):!!(keys&128)
    const head=pose?pose.head[0]:side*.221
    const out=!!(side||back||Math.abs(head)>.139)
    const centered=!out&&(!pose||Math.abs(x)<.083&&Math.abs(head)<.12)
    const stable=pose?pose.arms.every(Boolean):true
    c.moving={side,back,covered,centered,out,head,stable}
    this.footwork(f,side,back)
  }
  footwork(f,side,back){
    const c=this.circuit,b=back?1:0
    // Plant the outside boot before moving the trailing one. Re-plan from
    // current world coordinates when the player reverses the step early.
    if(!c.boot){c.boot=bootsAt(side,b,c.southpaw);c.lane=side;c.back=b}
    if(c.lane!==side||c.back!==b){
      const first=side!==c.lane?Math.sign(side-c.lane):(c.southpaw?1:-1)*(b? -1:1)
      c.stepPlan={start:this.frame,first,from:c.boot.map(foot=>({...foot})),to:bootsAt(side,b,c.southpaw)}
      c.lane=side;c.back=b
    }
    const p=c.stepPlan
    if(!p)return
    const age=this.frame-p.start
    for(let i=0;i<2;i++){
      const lead=(i?-1:1)===p.first
      const u=clamp((age-(lead?0:7))/10),k=smooth(u)
      const foot=c.boot[i],a=p.from[i],d=p.to[i]
      for(const j of ['x','z','yaw'])foot[j]=a[j]+(d[j]-a[j])*k
      foot.lift=a.lift*(1-k)+.061*Math.sin(u*Math.PI)
      foot.pitch=a.pitch*(1-k)+.117*Math.sin(u*2*Math.PI)
      if(age===(lead?10:17))this.sound(f,'step',lead?.68:.43,i?-1:1)
    }
    if(age>=17)c.stepPlan=null
  }
  virtual(press){
    const c=this.circuit,p=unpackPose(super.controls(press&~256)),m=c.moving
    const x=m.side*(c.air?.246:.213),z=m.back?-.19:.082*Math.abs(m.side)*(c.air?1:0)
    c.shiftX=(c.shiftX||0)*.77+.23*x;c.shiftZ=(c.shiftZ||0)*.77+.23*z
    c.guard=(c.guard||0)*.71+.29*Number(m.covered)
    const dx=c.shiftX,dz=c.shiftZ,dy=-Math.abs(dx)*.168-.32*Math.max(0,-dz)
    const shift=(q,amount=1)=>{q[0]+=dx*amount;q[1]+=dy;q[2]+=dz}
    shift(p.head,1.05);shift(p.chest);shift(p.hip,.93)
    p.yaw-=dx*.91
    p.arms.forEach((a,i)=>{
      shift(a.fist);shift(a.elbow)
      const g=this.punches[i]?0:c.guard
      a.fist[0]+=g*(i?-.046:.046);a.fist[1]+=.108*g;a.fist[2]+=.034*g
      a.elbow[1]+=.046*g
    })
    return packPose(p,1000/60)
  }
  advanceClock(f){
    const c=this.circuit
    if(!c.equipment)this.simulate()
    this.frame++
    if(this.started)this.elapsed++
    c.equipment?.step(this.frame,c.goal)
    this.power*=.968
    if(this.frame-this.lastSuccess>150)this.chain=0
    if(c.kind!=='rounds'||!this.started)return
    c.energy=clamp(c.energy+(c.resting?.185:this.frame-c.lastTry>12?(c.moving?.covered?.37:.32):.061),0,100)
    f.player.stamina=c.energy
    f.left=Math.max(0,this.limit-this.elapsed)
    if(c.resting){
      if(--c.breakTime<=0){
        c.level++;c.index=0;c.lastPunch=-1;c.resting=false
        c.clock=duration;c.info='';this.setGoal()
        f.emit('bell','player',c.level+1)
      }
    }else if(!--c.clock){
      c.wins++
      if(c.level===2){this.finish(f);return}
      c.goal=null;c.action='rest';c.resting=true;c.breakTime=rest
      this.info('breathe',rest)
      f.emit('bell','player')
    }
  }
  rebound(f){
    const c=this.circuit,r=c.rebound,m=c.moving
    if(!r)return
    const age=this.frame-r.start,eq=c.equipment
    if(c.kind==='double'){
      if(eq.eta>0)r.span=age+eq.eta
      if(!eq.threat&&age<99)return
      this.sound(f,'tension',.77,r.side)
    }else{
      // A heavy bag twists on impact. Watch the height that was hit,
      // not just its centre, on the first returning arc.
      const z=this.point(r.height)[2]-this.anchor[2]
      r.peak=Math.max(r.peak,z)
      if((age<28||z>Math.max(.012,.22*r.peak))&&age<105)return
    }
    // The torso chooses a lane for the boots; it does not stand in for
    // the head. A lateral lean must clear the actual return line. The
    // key and pad paths already move the virtual head by 22.1 cm.
    const pos=eq?.threat?.center[0]??eq?.center[0]??this.point(r.height)[0]
    const free=m.back||Math.abs(m.head-pos)>.156
    c.rebound=null
    if(m.out&&free&&m.stable){
      c.defended++;f.stats.dodges++;this.reward(16)
      this.info('clear')
    }else{
      c.failed++;this.fault('caught')
      f.stats.received++
    }
    // After a miss, repeat the entire exchange with the same hand.
    if(!m.out||!free||!m.stable){
      c.retry=c.index-1
    }
    this.next(f)
  }
  position(f){
    const c=this.circuit,m=c.moving,a=c.action
    if(c.goal||c.resting||c.completed)return
    if(a==='d'){this.rebound(f);return}
    const onMark=a==='g'||a==='c'?m.centered:a==='b'?m.back&&!m.side:m.side===tag[a]&&!m.back
    if(!m.stable||!m.covered||!onMark){
      c.hold=0
      if(this.frame-c.ready>38&&this.frame>=c.infoEnd){
        if(!m.stable)this.info('hands',20)
        else if(!m.covered)this.info('guard',16)
        else if(a==='g'&&!m.centered)this.info('center',16)
        else if((a==='l'||a==='r')&&m.side===-tag[a])this.info('otherSide',16)
      }
      return
    }
    // Hold the pose through the weight transfer. A single noisy frame
    // cannot count a landing, and holding a key cannot clear two marks.
    if(++c.hold<(a==='g'?13:18))return
    this.started=true;c.steps++;c.lastPunch=-1
    if(c.retry!=null||c.index<c.sets[c.level].length-1)this.sound(f,'cue',.47,m.side)
    if(c.retry!=null){
      c.index=c.retry;c.retry=null;this.info('retry');this.setGoal()
      return
    }
    this.reward(a==='g'?5:10)
    this.info(a==='g'?'covered':'planted',31)
    this.next(f)
  }
  reward(value){
    this.chain++;this.best=Math.max(this.best,this.chain)
    this.lastSuccess=this.frame;this.score+=value+Math.min(7,this.chain-1)
  }
  scoreHit(f,hit){
    const c=this.circuit,g=c.goal,level=c.stage[c.level],eq=c.equipment
    c.attempts++;level.tries++
    const fatigue=c.energy<12
    if(c.kind==='rounds'){
      c.energy=Math.max(0,c.energy-(hit.miss?7:8+3*(hit.power||.5)))
      c.lastTry=this.frame
    }
    const timed=c.due>0
    const late=timed&&this.frame>c.due+18,early=timed&&this.frame<c.due-17
    const error=hit.miss?'miss':!g?c.action==='d'?'wait':'guard':
      c.kind==='double'&&!eq.danger?'edge':c.kind==='pads'&&this.impact.mitt!==g.side?'pad':
      hit.side!==g.side?'hand':hit.high!==g.high?g.high?'high':'low':
      !c.simple&&g.technique!==hit.technique?'shape':
      c.kind==='combos'&&!hit.onTarget?'ring':fatigue?'tired':''
    if(error){
      this.fault(error)
      // A second contact changes the physical return. Never score a
      // phantom dodge against the previous, invalidated trajectory.
      if(c.rebound&&c.kind==='double'&&!hit.miss){
        if(eq.danger)c.rebound={start:this.frame,span:eq.eta,side:hit.side,exit:-Math.sign(eq.arrival.center[0])}
        else{c.rebound=null;c.index--;this.setGoal()}
      }
      return false
    }
    if(timed)c.beats++
    const rhythmic=timed&&!late&&!early
    if(rhythmic){c.tempo++;level.tempo++}
    const accurate=hit.onTarget??true
    if(accurate)level.aim++
    c.success++;level.hits++
    c.lastPunch=this.frame
    this.reward((accurate?11:7)+(rhythmic?7:0))
    this.info(early?'fast':late?'slow':rhythmic?'beat':c.air?'form':'clean')
    if(c.kind==='distance'||c.kind==='double'){
      c.rebound={start:this.frame,span:eq?.eta||65,side:hit.side,height:this.impact.height,peak:0,
        exit:eq?-Math.sign(eq.arrival.center[0]):0}
    }
    this.next(f)
    return true
  }
  attempt(f,a,sample){
    const c=this.circuit,eq=c.equipment
    if(!sample)a.technique=this.punches[a.side>0?1:0]?.technique??a.technique
    if(c.resting||c.completed||c.kind==='feet')return
    this.started=true;f.stats.thrown++;f.player.side=a.side
    f.player.technique=a.technique
    f.emit('swing','player')
    let hit={...a,frame:this.frame}
    if(!a.miss){
      if(eq){
        if(!c.air){
          this.impact=eq.press(a,this.frame)
          this.mark(a.side,a.point[0],a.point[1]-1.42)
          this.power=Math.round(100*this.impact.power/1.55)
          this.peak=Math.max(this.peak,this.power)
          const hand=f.ring.hands[a.side>0?1:0]
          if(hand.touch)hand.touch.bagContact=this.impact
        }
        hit.high=a.zone==='head'
        this.contactCounts[(hit.high?0:2)+(a.side>0?1:0)]++
        if(hit.high)this.high++
        else this.low++
      }else{
        hit=this.hit(a)
        const hand=f.ring.hands[a.side>0?1:0]
        if(hand.touch)hand.touch.bagContact=this.impact
      }
      if(!c.air)f.emit('land','player',this.power,this.impact)
      f.stats.landed++;f.player.high=hit.high
    }
    this.last=hit
    hit.correct=this.scoreHit(f,hit)
    if(!a.miss&&this.impact)this.impact.correct=hit.correct
    f.ring.notice={...hit,frame:f.frame}
    f.player.points=this.score
  }
  tick(f,press,sample,keys=press){
    const c=this.circuit
    if(!f.ring||this.camera!==!!sample){
      f.ring=new Ring()
      this.punches=[null,null];this.camera=!!sample
      c.hold=0
    }
    if(c.completed)return
    if(sample)c.usedCamera=true
    this.advanceClock(f)
    if(c.completed)return
    this.move(f,keys,sample&&unpackPose(sample))
    const input=c.resting||c.kind==='feet'?0:press
    const {attacks}=f.ring.update(f,sample||this.virtual(input))
    if(c.resting)return
    if(c.goal&&c.due>0&&!c.cued&&this.frame>=c.due-10){
      c.cued=true
      this.sound(f,'cue',.38,c.goal.side,c.goal.high)
    }
    for(const hit of attacks)this.attempt(f,hit,sample)
    this.position(f)
    f.player.points=this.score
  }
}
