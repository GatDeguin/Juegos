import {solveArm,shoulderAt} from './vision/arm.mjs'
import {receivePose,followThrough} from './vision/live-pose.mjs'
import {boxer} from './boxer.js'
import {pressContact} from './impact-contact.js'
import {blendPose,trackedApproach} from './vision/impact-replay.mjs'
import {portraitPose} from './boxer-presentation.js'
import {matContacts} from './puerto/lona.js'
import {standingGuard} from './vision/standing-guard.mjs'
const clamp=x=>Math.min(1,Math.max(0,x))
const curve=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
function travel(e,enemy){
  if(e.action==='wind')return curve(1-(e.duration-e.t)/(enemy?(e.flight??14):e.duration))
  if(e.action==='hit')return 1
  if(e.action==='recover')return 1-curve(e.t/(enemy?12:10))
  return 0
}
function classic(f,away,phase,reduced,blending=false){
  const t=f.frame/60,hit=f.duel.last
  const age=hit?f.frame-hit.frame+phase:100
  const finish=f.state==='count'&&f.down==='enemy'&&hit&&!hit.blocked&&age<12
  const e=finish&&f.duel.knockGiver||f.player
  const w=finish?1-curve((age-2)/10):e.action==='feint'?.327*Math.sin(Math.PI*clamp((e.t+phase)/e.duration))**2:
    e.action==='recover'&&age<15?1-curve((e.t+phase)/10):travel(e,false)
  const cover=e.action==='guard',dodging=e.action==='dodge'
  // Stay off the line while the telegraphed punch is still approaching.
  // Preserve the phase actually reached at contact, including a late tap.
  const last=f.state==='fight'&&!f.ring&&f.duel.visualSlip
  const elapsed=e.t+phase,ageSlip=f.frame-(last?.frame??-100)+phase
  const incoming=dodging&&f.enemy?.action==='wind'&&f.move?.dodge===(e.side===0?64:e.side<0?16:32)
  const hold=incoming&&e.t+f.enemy.duration-f.enemy.t<29
  const now=dodging?curve(elapsed/6)*(hold?1:1-curve((elapsed-19)/10)):0
  let slipX=e.side*now,slipDown=e.side===0?now:0
  const steps=last?.turns||[]
  const latest=steps.at(-1)?.frame??last?.frame
  const counter=e.action==='wind'||e.action==='feint'
  if(last&&ageSlip>=0&&f.frame-latest<30&&
    (dodging||counter||cover||e.action==='idle')&&!(hit?.frame>latest)){
    // Reconstruct successive weight transfers without a render-time cache.
    // A direction may change again before the previous foot has settled.
    const next=dodging&&f.frame-e.t>latest?{frame:f.frame-e.t,side:e.side}:null
    let start=last.frame-(last.t??6),side=last.side,span=6
    slipX=slipDown=0
    for(let i=0;i<=steps.length+(next?1:0);i++){
      const turn=steps[i]||(i===steps.length?next:null)
      const until=turn?.frame??f.frame+phase
      const dt=until-start,k=curve(dt/span)
      let settle=!turn&&hold?1:1-curve((dt-19)/10)
      if(!i)settle=Math.max(settle,1-curve((until-last.frame-4)/8))
      const out=!turn&&counter?e.action==='wind'?1-w:1-curve(elapsed/6):1
      slipX=((1-k)*slipX+k*side)*settle*out
      slipDown=((1-k)*slipDown+(side?0:k))*settle*out
      if(!turn)break
      side=turn.side;start=until
      span=6*Math.max(1,Math.hypot(side-slipX,(side?0:1)-slipDown))
    }
  }
  const sideSlip=Math.sign(slipX),slip=Math.abs(slipX)+slipDown
  // A catch needs only the near forearm. Do not move either glove before
  // the button goes down. The free hand can rise over several frames.
  const impact=f.state==='fight'&&!f.ring&&f.duel.homeHit
  const since=impact?.blocked?f.frame-impact.frame:-1
  const caught=since>=0&&since<17&&(f.enemy.action==='hit'||f.enemy.action==='recover')
  const holding=cover&&f.enemy?.action==='wind'
  const brace=caught?impact:holding?f.enemy:null
  const absorb=caught?1-curve((since+phase-1)/5):0
  const drop=e.action==='idle'&&impact?.blocked&&since>=e.t&&!(last?.frame>=impact.frame)&&
    f.enemy.action==='recover'&&!(hit?.frame>=impact.frame)?1-curve((elapsed+1)/4):0
  const lift=cover?curve((elapsed+1)/(holding||caught?3:4)):
    e.action==='idle'||counter?Math.max(drop,absorb)*(1-w):0
  let guardMotion=null
  if(brace){
    const {side,high}=brace
    const pad=high?[side*.11,1.641,.152]:[side*.128,1.49,.13]
    const amount=caught?absorb*(1-w)*(1-slip):curve((elapsed+1)/2)*curve((12-f.enemy.duration+f.enemy.t+phase)/6)
    guardMotion={side,high,pad,amount,age:caught?since+phase:-1}
  }
  const read=e.action==='wind'&&!e.special&&f.duel.returning?.(f)
  const left=e.duration-e.t
  const catchUp=read&&read.high===e.high&&f.frame>=read.at-6&&f.frame+left>=read.at&&
    !(e.high&&f.duel.exchange?.open(f))?curve((6-left+phase)/4):0
  // A tap delivered inside a hold is spent on the escape. It must move
  // Vega without granting a free dodge, or applying the motion a second
  // time to a player whose head is already being tracked.
  const tie=f.duel.clinch
  const out=f.state==='fight'&&tie?.phase==='release'&&tie.before.phase==='hold'&&!f.ring
  const loadOut=out?Math.sin(Math.PI*clamp((tie.age+phase)/tie.duration))**2*(1-w):0
  const peel=loadOut&&tie.reason==='side'?tie.escape*loadOut:0
  const back=loadOut&&tie.reason==='back'?loadOut:0
  const duck=.28*slipDown+.035*Math.abs(peel)+.112*back
  const roll=.318*slipX+.143*peel
  const dip=duck+(!e.high?.067*w:0)
  const hurt=e.action==='stun'?Math.sin(Math.PI*e.t/e.duration):0
  const lean=.078*w-.086*hurt-.071*back-.034*Math.abs(peel)
  // Cambios de peso breves y separados del ciclo respiratorio. En el
  // modo de seguimiento las manos y la cabeza provienen de la medición.
  const lead=f.opts.southpaw?1:-1
  const busy=Math.max(w,slip,hurt,lift)
  const calm=f.state==='fight'&&!reduced?1-busy:0
  const tired=clamp(1-e.stamina/100)
  const breath=Math.sin(t*2.68+.34*Math.sin(t*1.05))
  const step=Math.sin(t*4.82+.56*Math.sin(3.48*t))
  const probe=curve((Math.cos(t*2.73+.45*Math.sin(5.2*t))-.44)/.56)
  const sway=calm*(.013*step+.008*Math.sin(t*3.26-.19))
  const load=calm*(.011*breath-.014*probe-.031*tired)
  const recoil=curve(w/.64)
  const angle=lead*(.211+.024*step*calm)
  const rotation=angle*(1-w)*(1-.76*slip)+e.side*(e.side===lead?.385:.545)*w+.19*peel
  const head=[roll+.041*e.side*w+sway,1.664+.006*Math.sin(t*3.4)-dip+load,lean+.025+.017*probe*calm]
  const restX=.68*sway,restY=1.464+.72*load,restZ=-.055+.011*probe*calm
  const chest=[roll*.64+restX,restY-dip,lean+restZ]
  const arms=[-1,1].map(side=>{
    const k=side===e.side?w:0
    const tuck=sideSlip&&side!==sideSlip?Math.abs(slipX):0
    const forward=side===lead
    const protect=side!==e.side?recoil:0
    const loose=1-Math.max(slip,lift)
    const height=forward?-.007:.037
    const rhythm=forward?.023*step-.022*probe:.011*Math.sin(2.42*t-.47)
    const start=[roll*.93+sway+side*(.089+(1-lift)*(.069-.062*tuck+.009*protect)),
      1.566-dip+.113*lift-.155*tuck+loose*(height*(1-curve(k/.57))+(forward?.008:.033)*protect)+calm*(rhythm-.048*tired),
      lean+.18-.095*slip+loose*((forward?.063:-.027)-.044*protect)+.035*probe*calm]
    const catchArm=guardMotion?.side===side?guardMotion.amount:0
    if(catchArm)for(let j=0;j<3;j++)start[j]+=catchArm*(guardMotion.pad[j]-start[j])
    const goal=e.high?away.head:away.chest
    const arc=Math.sin(k*Math.PI)
    const stop=hit
    const upper=e.technique===1024||e.special
    const over=e.technique===4096,shovel=e.technique===8192
    const aimHeight=e.high?(upper?.096:over?.009:e.technique===512?.058:e.strong?-.019:.029):.098
    const target=stop?.side===side&&age<14?[stop.point[0],stop.point[1],stop.point[2]-.078]:
      [goal[0]+side*(shovel?.095:.049),goal[1]-aimHeight,goal[2]-.191]
    if(catchUp&&side===e.side){
      // The returning guard now sits between the punch and the face.
      // Match Duel.receive's two glove offsets at the instant of contact.
      const guard=away.arms[side>0?1:0].fist
      for(let j=0;j<3;j++)target[j]+=(guard[j]-(j===2?.16:0)-target[j])*catchUp
    }
    // Carry the pad a short way through contact instead of leaving the
    // punching glove behind in midair as the cheek starts to move.
    if(stop?.side===side&&stop.weight&&age<10){
      const drive=stop.weight*.071*curve((age+.2)/2.8)*(1-curve((age-4)/6))
      for(let j=0;j<3;j++)target[j]+=drive*stop.direction[j]
      target[1]-=.038*stop.weight*curve(age/5)
    }
    if(stop?.side===side&&stop.high&&!stop.blocked&&stop.direction&&age<8){
      const drive=.052*curve((age+.39)/2.48)*(1-curve((age-3)/5))*Math.min(stop.force,1.3)
      for(let j=0;j<3;j++)target[j]+=drive*stop.direction[j]
    }
    const fist=mix(start,target,k)
    if(stop?.cinema&&age>=0&&age<11&&stop.side!==side){
      const clear=curve(age/3)*(1-curve((age-4)/7))
      fist[0]+=side*.038*clear
      fist[1]-=.027*clear
    }
    fist[0]+=side*arc*(e.technique===512?.235:over?.124:shovel?.164:.025)
    fist[1]+=arc*(upper?-.22:over?.183:shovel?-.162:-.018)
    const elbow=mix([roll*.62+side*.22,1.238-dip-.074*tuck,.051-.047*slip],[side*.155,target[1]-.085,.305],k)
    if(catchArm&&!guardMotion.high){
      elbow[0]-=side*.038*catchArm
      elbow[1]-=.042*catchArm
      elbow[2]-=.019*catchArm
    }
    if(over||shovel){
      elbow[0]+=side*arc*(over?.106:.073)
      elbow[1]+=arc*(over?.188:-.083)
    }
    return {fist,elbow,compression:stop?.side===side&&age<8?stop.force*Math.exp(-age*.39):0}
  })
  const release=f.duel.feint?.release
  if(!blending&&release&&f.state==='fight'&&f.frame-release.at<4){
    // Return from the actual short extension, including the lifted elbow.
    // Only the displayed pose blends. Defence and contact remain immediate.
    const prev={...e,side:release.side,action:'feint',high:true,technique:0,
      strong:false,special:false,t:release.t,duration:11}
    const start=classic({...f,player:prev},away,0,reduced,true)
    const k=curve((f.frame-release.at+phase)/4)
    for(const [i,arm] of arms.entries()){
      arm.fist=mix(start.arms[i].fist,arm.fist,k)
      arm.elbow=mix(start.arms[i].elbow,arm.elbow,k)
    }
    for(let i=0;i<3;i++)for(const v of [head,chest]){
      const source=v===head?start.head:start.chest
      v[i]=source[i]+k*(v[i]-source[i])
    }
  }
  return {head,chest,hip:[roll*.23+.36*sway,.99-dip*.47+.41*load,-.127-.028*back],yaw:rotation,arms,
    slipMotion:slip?{side:sideSlip,amount:slip,x:slipX,duck:slipDown}:null,guardMotion,
    exitMotion:out?{peel,back,anchor:[restX,restY,restZ]}:null,
    face:[.063-.42*hurt,e.side*.34*hurt-rotation*.18,.013*step*calm],stance:-lead}
}
function extend(f,p,other){
  const actor=f.player,slip=f.duel.visualSlip,block=f.duel.homeHit
  const age=f.frame-(f.duel.last?.frame??-100)
  const answer=actor.action==='wind'&&actor.duration-actor.t<f.open
  const rocked=f.enemy.action==='stun'&&age>=0&&age<4
  // After a block the gloves start in contact. Withdraw along the same
  // outside path, starting at the pad, only if a counter is under way.
  const following=block?.blocked&&block.frame>(slip?.frame??-1)&&(answer||rocked)&&
    f.frame>block.frame&&f.frame-block.frame<f.move.recover/2+4
  const whiff=following?f.frame-block.frame:slip?f.frame-slip.frame:-1
  // Five ticks of follow-through, then recovery. Allow the last possible
  // counter to finish its three-tick handoff into the struck pose.
  const returning=f.state==='fight'&&whiff>=0&&whiff<=f.move.recover+8
  // On a counter the simulation switches to the side that was struck.
  // Finish withdrawing the original hand, even if those sides differ.
  const stagger=returning&&rocked
  const knock=f.state==='count'&&f.down==='player'&&!f.duel.knockStance&&f.duel.knockGiver
  const e=stagger?f.move:knock||f.enemy,k=stagger?1:travel(e,true)
  const reply=returning&&e.action==='recover'&&answer
  if(!k&&!reply)return p
  const i=e.side>0?1:0,m=f.move,hook=m.id===2||m.id===5
  // Fix the line of attack in advance. Moving off that line must leave
  // the punch in the air instead of towing the fist along with the head.
  const a=p.arms[i],covered=(!returning||following)&&other.guardMotion
  let target=[e.side*.048,e.high?1.633:1.371,e.high?.197:.142]
  if(covered){
    // Oblique contact: the low catch stays at the ribs. Retain the 170 mm
    // pad spacing even if the player taps guard for the impact tick only.
    const {side,high,pad,amount,age}=covered
    const x=high?.052:.045,y=high?.036:.1
    const seat=[pad[0]-side*x,pad[1]-y,pad[2]+Math.sqrt(.17**2-x*x-y*y)]
    target=age<0?mix(target,seat,amount):seat
  }
  const arcs=Math.sin(k*Math.PI)
  const arm={...a,fist:mix(a.fist,target,k)}
  arm.fist[0]+=e.side*arcs*(hook?.248:.028)
  arm.fist[1]+=arcs*(m.id===4?.174:.023)
  arm.flare=hook?2.8*arcs:0
  if(covered&&covered.age>=0){
    const out=curve((covered.age-1)/12)
    arm.fist=following?target:mix(target,a.fist,out)
    arm.flare=hook?.44*Math.sin(Math.PI*out):0
  }
  // The mitt lands early against a high guard. In empty space a straight
  // continues past that plane with the elbow still unfolding. Ease the
  // last part only when Vega has actually cleared the punch line.
  if(!covered&&!hook&&m.id!==4){
    const clearance=e.high?Math.hypot(other.head[0],other.head[1]-1.664):Math.abs(other.chest[0])
    const free=curve((clearance-.085)/.126)*curve((k-.57)/.43)
    if(free){
      const distance=p.chest[2]-arm.fist[2]
      const joint=clamp(.183*Math.sin(-e.side*p.yaw))
      arm.fist[2]-=free*Math.min(.151,Math.max(0,.473+joint-distance))
      arm.flare+=free*.37
    }
  }
  if(returning){
    // Follow a curved path outside the shoulder while the torso unwinds.
    // At the end coincide exactly with the resting arm, including flare.
    const opening=following&&!stagger?curve((actor.t+1)/4):1
    const release=curve((whiff-1)/(12-4*opening))
    const arc=Math.sin(Math.PI*release)*opening*(following?.68:1)
    arm.fist=mix(arm.fist,a.fist,release)
    arm.fist[0]+=e.side*.19*arc
    arm.fist[1]+=(e.high?.146:-.09)*arc
    arm.flare=arm.flare*(1-release)+.39*arc
    if((actor.action==='wind'||stagger)&&actor.side===e.side){
      // Make room for the advancing wrist before the two paths cross.
      const wave=stagger?.53*(1-curve(age/3)):
        curve((actor.t+.5)/3.8)*(1-curve((actor.t/actor.duration-.59)/.58))
      const same=e.high===actor.high,over=actor.technique===4096
      arm.fist[0]+=e.side*wave*(same?.205*(1-.60*arc):.045)
      arm.fist[1]+=(e.high?1:-1)*wave*(same?(over?.01:.179)*(1-.86*arc):.097)
    }
  }
  // A read at expert level actually closes this opening. Leave that
  // guard in place for the catch and the subsequent recoil.
  const read=(returning||covered?.age>=0)&&f.duel.returnCover
  const close=read?curve(1+(f.frame-read.at)/6):0
  if(close){
    arm.fist=mix(arm.fist,a.fist,close)
    arm.flare*=1-close
  }
  if((!covered||following)&&(!close||actor.action==='wind')&&(returning||e.action==='wind')){
    // Resolve residual proximity in glove space, with a consistent normal
    // even if the mitt centres coincide during a last-instant slip.
    const outside=following?1:returning?curve((whiff-.5)/3):0
    const span=close?.16+.039*curve((read.at-f.frame)/4):.199
    const eta=e.duration-e.t
    if(hook&&!returning){
      const duck=actor.action==='dodge'?curve(actor.t/6):0
      arm.fist[1]+=.148*curve((9-eta)/5)*curve(eta/4)*(1-duck)
    }
    const clear=span*(returning||actor.action==='dodge'&&actor.t+eta>=2?1:curve((eta+.6)/3.6))
    for(const glove of other.arms){
      const d=arm.fist.map((v,j)=>v-glove.fist[j]),gap=Math.hypot(...d)
      if(gap>=clear)continue
      const lift=clear-gap
      // As the guard closes, yield in depth instead of swinging across
      // the incoming knuckles to the other side of an overhand.
      const back=following?2.2*(1-curve(actor.t/3)):0
      d[2]+=(back+3*curve(close*3))*lift
      d[0]+=e.side*(2*outside-.63)*lift*(1-close)
      d[1]+=(e.high?1:-1)*(1.17-.3*outside)*lift*(1-close)
      const len=Math.hypot(...d)
      if(len<.0001){d[0]=e.side;d[1]=d[2]=0}
      const scale=clear/(len<.0001?1:len)
      arm.fist=glove.fist.map((v,j)=>v+d[j]*scale)
    }
  }
  if(covered&&!close&&(actor.action==='guard'||actor.action==='idle')){
    // Keep the pads apart during the approach and release. A late guard
    // can meet a hook near its apex, before the gloves have settled.
    const eta=e.duration-e.t
    if(covered.age<0&&hook)arm.fist[1]+=.148*curve((9-eta)/5)*curve(eta/3)*(1-curve((actor.t+1)/3))
    const hand=other.arms[i].fist
    const span=.17+(covered.age<0?.025*curve(eta/4):0)
    const z=span*span-(arm.fist[0]-hand[0])**2-(arm.fist[1]-hand[1])**2
    if(z>0)arm.fist[2]=Math.max(arm.fist[2],hand[2]+Math.sqrt(z))
    // A cancelled feint can leave the wrist a little off its usual spot.
    // Use the actual blended pad on the catch, without snapping it home.
    if(covered.age>=0&&covered.age<1&&f.frame-f.duel.feint?.release?.at<4){
      const gap=Math.hypot(...arm.fist.map((x,j)=>x-hand[j]))
      if(gap>span)arm.fist=mix(hand,arm.fist,span/gap)
    }
  }
  const arms=p.arms.slice();arms[i]=arm
  return {...p,arms}
}
// Predict just the next step of the recoil springs for display. Never
// write render-time values back into the poses used by collision or AI.
function recoil(f,p,phase){
  // The referee stops combat, not the rib recoil that caused the fall.
  const folding=f.state==='count'&&f.down==='enemy'&&f.duel.last?.weight
  if((f.state==='fight'||folding)&&f.duel.exchange)p=f.duel.exchange.recoil(p,f.frame+phase)
  // Resolve the first frame as well as the fractional poses between
  // ticks. Pressure belongs to the struck glove, not necessarily to the
  // glove on the same side as the punch.
  const hit=f.duel.last
  if(hit?.blocked&&hit.guardArm!=null){
    const age=f.frame-hit.frame+phase,i=hit.guardArm
    if(age>=0&&age<7&&p.arms[i]){
      const pad=f.duel.gloveLoad(hit,age)*(hit.zone==='arm'?.09:1)
      const arms=p.arms.slice()
      arms[i]={...arms[i],pad}
      p={...p,arms}
    }
  }
  if(f.state==='count'&&f.down==='enemy'&&f.duel.last?.high){
    // Physics is frozen during the referee's count. Finish the neck's
    // follow-through in the image before the torso lands on the canvas.
    const age=f.frame-f.duel.last.frame+phase
    if(age>=18)return p
    const t=age/60
    const response=t*Math.exp(-11*t)*(1-curve((age-8)/10))
    const delta=k=>response*f.duel.load[k].v
    const head=[p.head[0]+delta('headX'),p.head[1]+delta('headY'),p.head[2]+delta('headZ')]
    const face=[p.face[0]+delta('pitch'),p.face[1]+delta('yaw'),p.face[2]+delta('roll')]
    return {...p,head,face}
  }
  if(!phase||f.state!=='fight')return p
  const delta=(key,k=315,damping=22)=>{
    const s=f.duel.load[key]
    return phase*(s.v-(s.x*k+s.v*damping)/60)/60
  }
  const dx=delta('root',96,14),dz=delta('back',96,14)
  const head=[p.head[0]+dx+delta('headX'),p.head[1]+delta('headY'),p.head[2]+dz+delta('headZ')]
  const face=[p.face[0]+delta('pitch',232),p.face[1]+delta('yaw'),p.face[2]+delta('roll')]
  return {...p,head,face}
}
// On resuming, the scoring clock gets the new stance immediately. Let
// the upper body settle over the actual boots, never over a new contact.
function afterRise(f,pose,phase){
  // The stand-up solver gives the skeleton back to the regular rig as
  // the knees extend. Match its new guard first, even after a knockdown
  // halfway through a cross with the shoulders still turned to attack.
  if(f.state==='count'&&f.down==='enemy'&&f.rise>.77&&pose.steps){
    const t=f.rise+phase/(120+30*f.enemy.drops)
    const ready=blendPose(pose,standingGuard(f,f.duel.pose||pose),curve((t-.77)/.105))
    return {...ready,steps:pose.steps}
  }
  const start=f.duel.afterRise
  if(!start||f.state!=='fight'||f.duel.last||f.duel.homeHit||f.replayShot)return pose
  const age=f.frame-start.frame+phase
  if(age<0||age>=6)return pose
  return {...blendPose(start.pose,pose,curve(age/6)),steps:f.duel.steps}
}
// While the referee is counting, the attack clock is stopped. Pull the
// striking glove back first, then make space with two rear-foot-led steps.
// All positions are cosmetic copies. A replay uses the same count and rise.
function giveSpace(f,p,phase,reduced){
  if(f.down!=='player'||f.player.action!=='down')return p
  const t=f.state==='end'?Math.max(f.player.t,103):f.player.t+phase
  const lead=f.duel.lead
  const progress=!f.opts.holdRise&&f.duel.riseVisual!=null?f.duel.riseVisual:f.rise||0
  const ret=Math.min(curve((t-52)/36),curve((progress-.48)/.51))
  const clear=curve((t-1)/12),upright=curve((t-2)/19)
  const gait=reduced?.38:1
  const steps=p.steps.map(({side,x,z,lift})=>{
    const front=side===lead
    const advance=(start,span)=>curve((t-start)/span)
    const first=advance(front?17:5,12),second=advance(front?41:29,12)
    // Only move one planted foot at a time. The leading foot returns first.
    const back=curve((ret-(front?0:.5))/.5),travel=(first+second)*.5
    const k=1-back
    return {side,x:(x-.082*lead*gait*travel)*k+.158*side*back,
      z:(z+.394*gait*travel)*k+(.88-.134*side*lead)*back,
      lift:lift*(1-clear)+.049*gait*(Math.sin(Math.PI*first)+Math.sin(Math.PI*second)+Math.sin(Math.PI*back))}
  })
  const retreat=curve((t-4)/42)*(1-ret)
  const breath=reduced?0:Math.sin(t*.076)*.013*upright
  const dip=reduced?0:.32*(steps[0].lift+steps[1].lift)*upright
  const x=(steps[0].x+steps[1].x)*.5,z=(steps[0].z+steps[1].z)*.5
  const hip=mix(p.hip,[x,1+breath*.42-dip,z],upright)
  const chest=mix(p.chest,[hip[0],1.47+breath-dip,z-.052],upright)
  const head=mix(p.head,[chest[0],chest[1]+.204-.026*retreat,chest[2]-.046-.044*retreat],upright)
  const face=mix(p.face,[.39*retreat,0,0],upright)
  const yaw=p.yaw+(-.32*lead-p.yaw)*upright
  const arms=p.arms.map((arm,i)=>{
    const s=i?1:-1,leadHand=s===lead
    const flex=.16*retreat*(leadHand?1:.75)
    const fist=mix(arm.fist,[chest[0]+s*(.124+flex*.3),chest[1]+.136-flex+breath*.56,
      chest[2]-(leadHand?.213:.171)+s*.07*yaw],clear)
    const elbow=mix(arm.elbow,[chest[0]+s*.207,chest[1]-.157-.41*flex,chest[2]-.067],clear)
    return {...arm,fist,elbow,compression:(arm.compression||0)*(1-clear)}
  })
  return {...p,head,chest,hip,arms,face,yaw,steps,fold:(p.fold||0)*(1-upright)}
}
// For a clean, button-driven finish the right and left hooks travel on
// opposite sides of the guard. Keep the opening on that same side for
// the approach AND the return. A closest-point push would suddenly flip
// as the centre of one glove moves past the other. Measured motion has
// already swept the two actual forearms and has its own saved guard.
function opening(shot,pose){
  const {age,hit,tracked}=shot
  if(tracked||age>=10)return pose
  const {side:s,point:p,technique:t,high}=hit
  const reach=1-curve((age-5)/5)
  const hook=t===512
  const arms=pose.arms.map((arm,i)=>{
    const side=i?1:-1,same=side===s
    const [x,y,z]=arm.fist
    let lateral=high?.214:.219,level=y,back=z
    if(same&&high&&hook){
      level=Math.min(y,p[1]-.239)
      lateral=.107
    }else if(same&&!high&&(hook||t===8192)){
      // A body hook goes under the hand. Take the elbow back with it
      // so the forearm also clears the flank.
      level=Math.max(y,p[1]+.187)
      lateral=.164
      back=Math.max(z,pose.chest[2]-.067)
    }else if(same&&high&&t===4096)lateral=.154
    else if(!same)lateral=.129
    else back=Math.max(z,pose.chest[2]-.183)
    const dx=Math.max(0,lateral-side*(x-p[0]))
    if(!dx&&level===y&&back===z)return arm
    const fist=mix(arm.fist,[x+side*dx,level,back],reach)
    return {...arm,fist}
  })
  return {...pose,arms}
}

// Interpolate the stored approach and join it to the live contact pose.
function approach(f,player,rival,reduced){
  const {age,history,hit}=f.replayShot
  const frame=hit.frame+age
  const before=history.findLast(s=>s.frame<=frame)||history[0]
  const after=history.find(s=>s.frame>frame)
  const pose=s=>{
    if(!s)return {player,rival}
    const sample=Object.assign(Object.create(f),s,{state:'fight',duel:f.duel})
    const hero=s.hero||classic(sample,s.rival,0,reduced)
    return {player:hero,rival:s.hero?s.rival:extend(sample,s.rival,hero)}
  }
  const a=pose(before),b=pose(after)
  const k=clamp((frame-before.frame)/Math.max(1,(after?.frame??hit.frame)-before.frame))
  const hero=f.replayShot.tracked?trackedApproach(f.replayShot,player):blendPose(a.player,b.player,k)
  if(!f.replayShot.tracked&&age>-3){
    // The authored windup can put a bare, uncompressed glove beyond a
    // large opponent's ribs a tick early. Keep the approach tangent and
    // join the fitted contact along the recorded strike direction.
    const i=hit.side<0?0:1,end=player.arms[i]
    const entry=history.find(s=>s.frame===hit.frame-3)
    const mid=history.find(s=>s.frame===hit.frame-2)
    if(entry&&mid&&end){
      const a=pose(entry).player.arms[i].fist
      const b=pose(mid).player.arms[i].fist
      const u=1+age/3,w=1-u
      const fist=a.map((v,j)=>{
        const to=end.fist[j],c=to-.066*hit.direction[j]
        return w**3*v+3*w*w*u*(v+.72*(b[j]-v))+3*w*u*u*c+u**3*to
      })
      hero.arms[i]={...hero.arms[i],fist}
    }
  }
  return {player:hero,rival:blendPose(a.rival,b.rival,k)}
}
export function fighters(scene,rays){
  const home=boxer(scene,true,rays),away=boxer(scene,false,rays)
  let shadows
  function project(w){
    shadows??=matContacts(scene,w.contactShadows)
    shadows.draw(home,away,rays.enabled)
  }
  function update(w,f,pov,phase=0,reduced=false,showcase=null){
    w.hero.pelvis.visible=w.foe.pelvis.visible=!f
    if(!f){
      home.root.visible=away.root.visible=false
      if(showcase){
        if(showcase==='hero')portraitPose(home,true,-1,w.foe,reduced)
        else{
          if(w.hero.root.visible)portraitPose(home,true,-1,w.hero,reduced)
          if(w.foe.root.visible)portraitPose(away,false,w.index,w.foe,reduced)
        }
        project(w)
      }else shadows?.hide()
      return null
    }
    // Las escenas desplazan y reorientan el par. El combate vuelve a
    // coordenadas del cuadrilátero antes de resolver brazos y apoyos.
    home.root.rotation.y=Math.PI;away.root.rotation.y=0
    home.root.scale.setScalar(1);away.root.scale.setScalar(1)
    if(f.bag){
      // No AI opponent in the gym. The very same fists that met the
      // cylinder drive Vega's full rig in the ringside camera.
      away.root.visible=false
      const player=f.ring.player
      const arms=f.bag.camera?player.arms:player.arms.map((arm,i)=>{
        if(!arm)return arm
        const side=i?1:-1
        // Solve just the visual elbow. The pose that drives swept collision
        // and the target point of the glove remain unchanged.
        const {elbow}=solveArm(shoulderAt(player,side),arm.fist,arm.elbow,side)
        return {...arm,elbow}
      })
      home.pose({...player,arms},f)
      project(w)
      return player
    }
    const spatial=f.state==='fight'&&f.ring
    const raw=spatial?.foe||f.duel.pose
    const foe=reduced?raw:recoil(f,raw,phase)
    const rewind=f.replayShot?.age<0
    let initial=f
    if(rewind){
      const shot=f.replayShot,duel=Object.assign(Object.create(f.duel),{last:shot.hit})
      initial=Object.assign(Object.create(f),{frame:shot.hit.frame,duel,enemy:{...f.enemy,action:'down'}})
    }
    let player=spatial?.player||classic(initial,foe,phase,reduced)
    if(f.state==='count'&&f.duel.knockStance&&!reduced){
      const source=f.duel.knockStance,k=curve((f[f.down].t+phase)/18)
      player={...player,head:mix(source.head,player.head,k),chest:mix(source.chest,player.chest,k),
        hip:mix(source.hip,player.hip,k),yaw:source.yaw+(player.yaw-source.yaw)*k,
        arms:player.arms.map((arm,i)=>source.arms[i]?{...arm,
          fist:mix(source.arms[i].fist,arm.fist,k),elbow:mix(source.arms[i].elbow,arm.elbow,k)}:arm)}
    }
    const returning=f.duel.riseView
    if(returning&&!spatial&&!f.replayShot&&(f.state==='count'||f.state==='fight'))
      player=blendPose(player,{...player,...returning.pose},returning.weight)
    const incoming=f.duel.homeHit
    if(spatial&&incoming&&!reduced)
      player=receivePose(player,incoming,f.frame-incoming.frame+phase)
    const rival=spatial&&incoming&&!reduced?followThrough(foe,spatial.player,player,incoming,f.frame-incoming.frame+phase):foe
    let visible=spatial?rival:giveSpace(f,extend(f,foe,player),phase,reduced)
    visible=afterRise(f,visible,phase)
    const clinch=f.state==='fight'&&f.duel.clinch
    if(clinch?.busy)({player,foe:visible}=clinch.pose(player,rival,phase))
    // Cache the actual seated endpoint once. An unseated approach ends up
    // several centimetres away from the first sampled skin contact.
    const settle=rewind&&(f.replayShot.tracked||f.replayShot.age>=-3)&&!f.replayShot.seated
    if(!rewind||settle)away.pose(f.replayShot?opening(f.replayShot,visible):visible,initial,phase,reduced,player)
    const hit=(!rewind||settle)&&initial.duel.last
    if(hit&&!reduced&&(hit.contact||(hit.high||hit.weight)&&!hit.blocked)){
      const age=initial.frame-hit.frame+phase
      // Hold zero after release so neither renderer can re-apply the
      // legacy exponential squeeze when the contact envelope ends.
      if(age>=0&&age<(hit.contact?42:9)){
        // Both camera rigs share the same pressure curve. Keep the tracked
        // wrist and the poses used in collision detection untouched.
        const arms=player.arms.slice(),index=hit.side>0?1:0
        const pad=Math.max(player.received?arms[index]?.compression||0:0,f.duel.gloveLoad(hit,age))
        if(arms[index]){
          const arm=arms[index]={...arms[index],pad}
          // A keyboard punch has no measured wrist. For the first few
          // milliseconds seat the moving cushion against the deformed skin.
          if(!spatial&&!f.duel.knockStance&&hit.high&&!hit.blocked&&age<4.65){
            const {x,y,z}=away.padPoint
            const [dx,dy,dz]=hit.direction
            const surface=[(x-.094*dx)/1.58,1.68+(y-1.86-.063*dy)/1.48,
              (1.46-z-.057-.063*dz+.009*pad)/1.58]
            arm.fist=mix(arm.fist,surface,1-curve((age-2.31)/2.34))
          }
          if(!spatial&&!f.duel.knockStance&&hit.contact&&age<14){
            // As the opponent closes up, a scripted return must come
            // around the defence, not through it. Bias toward the side
            // the fist entered from so the normal cannot abruptly flip
            // at the centre of a descending glove.
            const lift=hit.high?1:-1
            const inside=hit.technique===0&&!hit.high?-.72*hit.side:0
            for(const guard of foe.arms){
              const [x,y,z]=guard.fist
              const dx=arm.fist[0]-x,dy=arm.fist[1]-y,dz=arm.fist[2]-z
              const clearance=.186-(hit.blocked?.012*pad:0)
              const overlap=clearance-Math.hypot(dx,dy,dz)
              if(overlap<=0)continue
              const nx=dx+inside*overlap,ny=dy+lift*overlap,nz=dz-.22*overlap
              const k=clearance/Math.max(.0001,Math.hypot(nx,ny,nz))
              const fist=[x+k*nx,y+k*ny,z+k*nz]
              arm.elbow=arm.elbow.map((v,j)=>v+.35*(fist[j]-arm.fist[j]))
              arm.fist=fist
            }
          }
        }
        player={...player,arms}
      }
    }
    if(f.replayShot&&(!rewind||settle)){
      const shot=f.replayShot
      // During the held second neither contact surface moves. Reuse
      // the exact IK result while still drawing the advancing injury.
      if(shot.frozen&&shot.heldContact)player=shot.heldContact
      else{
        player=pressContact(shot,player,home,away)
        if(shot.frozen)shot.heldContact=player
      }
    }
    if(rewind){
      if(settle)f.replayShot.seated=player
      const pair=approach(f,f.replayShot.seated||player,visible,reduced)
      player=pair.player
      away.pose(opening(f.replayShot,pair.rival),f,phase,reduced,player)
    }
    home.pose(pov?null:player,f,phase,reduced)
    project(w)
    f.duel.view=player
    return player
  }
  update.rival=away
  update.vega=home
  update.awayGloves=away.contacts.slice(2,4)
  update.project=project
  update.focusPoint=away.focusPoint
  return update
}
