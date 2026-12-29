import {shoulderAt,solveArm} from './arm.mjs'

// The referee waits. Only presentation time moves in the insert. Keep
// approach poses, never video, camera images, input tapes or extra scores.
const clip=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,k)=>a+(b-a)*k
const runningMs=2380
export const contactMs=515
const lingerMs=435
export const freezeAt=1980
export const freezeMs=1000
export const movingMs=runningMs+lingerMs
export const insertMs=movingMs+freezeMs
const pressureAt=1580

// Two clocks. A smooth brake holds glove, spray, camera and crowd on the
// very same contact. The aperture has its own second to travel over tissue.
// With anatomy disabled the extra slow approach plays straight through.
export function shutter(ms,scan=true){
  ms=Math.max(0,ms)
  if(ms<=contactMs)return ms
  if(!scan){
    const u=clip((ms-contactMs)/(movingMs-contactMs))
    return Math.min(runningMs,ms-lingerMs*u*u*(3-2*u))
  }
  if(ms<freezeAt){
    const span=freezeAt-contactMs,t=(ms-contactMs)/span
    return contactMs+(pressureAt-contactMs)*t*t*(3-2*t)+span*t*(1-t)*(1-t)
  }
  if(ms<=freezeAt+freezeMs)return pressureAt
  const span=movingMs-freezeAt,t=clip((ms-freezeAt-freezeMs)/span)
  return pressureAt+(runningMs-pressureAt)*t*t*(3-2*t)-span*t*t*(1-t)
}

// The injury is a visual response of this fictional rig. A short, square
// lever at the jaw or the side of the ribs loads the hard surface, while
// less direct hits displace fibres without drawing a crack on every KO.
export function ribContact(hit){
  const a=hit.offset,yaw=hit.bodyYaw||0
  return a?1.58*(a[0]*Math.cos(yaw)-a[2]*Math.sin(yaw)):0
}
export function impactKind(hit){
  const power=hit.force*hit.square
  const lever=hit.technique===512||hit.technique===1024||hit.technique===8192
  const exposed=hit.high?lever||power>1.15:Math.abs(ribContact(hit))>.131&&lever
  return exposed&&power>.672?'bone':'tissue'
}

// All five cuts use the same moment of impact and the same recovery.
// Keep a short editing history outside the simulation and the input tape.
// A rematch, even a second knockdown from the same hook, gets another take.
const takes=[
  // initial delay after contact, release, drift, angle, size
  [674,434, .046,-.052,1.07],
  [761,396,-.063, .076, .96],
  [632,472, .061, .053,1.12],
  [835,368,-.045,-.046,1.04],
  [712,411, .019, .019, .99]
]
export function radiograph(hit,previous=[],cycle=0){
  const type=hit.technique||0
  const style=type===512?0:type===1024?1:type===4096?2:type===8192?3:4
  const order=!!hit.high!==!!(cycle%2)?[0,3,1,4,2]:[0,2,4,1,3]
  let index=style
  for(const step of order){
    index=(style+step)%takes.length
    if(!previous.includes(index))break
  }
  const [wait,fall,drift,orbit,scale]=takes[index]
  const start=contactMs+wait+lingerMs,peak=freezeAt,release=peak+freezeMs,end=release+fall
  return {index,start,peak,release,end,drift,orbit,scale,kind:impactKind(hit),
    thrust:type===1024?.83:type===8192?.53:type===4096?-.69:hit.high?.076:-.125}
}
// Events use fractions of the same held second as the cortical texture.
// Seed the two secondary fronts from the recorded blow, never wall time.
export function fractureRhythm(hit,study){
  const low=!hit.high,jaw=!low&&hit.technique===1024
  const load=clip(hit.force*hit.square-.55)
  let state=(hit.frame|0)^Math.imul(study.index+5,0x109e)^((hit.side||1)*0x6bf1)
  const dice=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const fork=low?.093+.029*dice():jaw?.036+.009*dice():.054+.017*dice()
  const cross=low?.322+.055*dice()-.074*load:jaw?.168+.061*dice():.114+.048*dice()
  const end=low?.965:jaw?.89:.82
  const main=end-.065*dice()-.035*load
  return {fork,cross,main,release:Math.min(.961,main+.045+.057*dice())}
}

// The smaller branches need not each make a sound. Pick the strongest
// visible bend in each burst. Let the hinge, arch and side settle for
// different lengths of time before the pressure is audible again.
export function resonantBends(bends,hit,study){
  if(!bends?.length)return []
  const low=!hit.high,jaw=!low&&hit.technique===1024
  const {cross}=fractureRhythm(hit,study)
  const load=clip(hit.force*hit.square-.49)
  const pulses=[bends[0]]
  const gap=(low?.129:jaw?.115:.092)*(1.16-.43*load)
  for(let i=1;i<bends.length;i++){
    const current=bends[i],last=pulses.at(-1)
    const time=current.t
    // A fast doublet at the jaw, a finer early scatter across the
    // arch and a broader release as the loaded rib springs back.
    const tight=low?time>cross&&time<cross+.137:jaw?time<cross:time<.318
    const wait=gap*(tight?.3:.96+.48*time)
    if(Math.abs(time-cross)<(low?.054:.035))continue
    if(time-last.t>=wait){
      if(current.strength>.53||time-last.t>=1.64*wait)pulses.push(current)
    }else if(pulses.length>1&&current.strength>1.19*last.strength)
      pulses[pulses.length-1]=current
  }
  return pulses
}

export function exposure(study,ms){
  const {start,peak,release,end}=study
  const ease=k=>k*k*(3-2*k)
  return ease(clip((ms-start)/(peak-start)))*(1-ease(clip((ms-release)/(end-release))))
}

// Fractional 60 Hz fight ticks. Slow the shutter near contact, then pick
// up speed as the head turns. Time and its derivative match at both joins.
export function replayAge(ms,scan=true){
  return capturedAge(shutter(ms,scan))
}
function capturedAge(ms){
  if(ms<=contactMs){
    const u=1-clip(ms/contactMs)
    return -(.72*u+4.28*u*u)
  }
  if(ms<=1840){
    const u=(ms-contactMs)/(1840-contactMs)
    return u*(.72*(1840-contactMs)/contactMs+.78*u*u)
  }
  const u=clip((ms-1840)/(runningMs-1840))
  const at=.72*(1840-contactMs)/contactMs+.78
  const slope=(.72/contactMs+2.34/(1840-contactMs))*(runningMs-1840)
  return at+slope*u+(11-at-slope)*u*u
}

export function worthy(f){
  if(f.training||f.down!=='enemy'||f.enemy.action!=='down')return false
  const hit=f.duel?.last
  if(!hit||hit.blocked||hit.contact==='glance'||hit.deflect||!hit.offset)return false
  // The referee's knockdown is decisive, including a short punch against
  // a tired opponent. A powerful exchange with no fall never starts a reel.
  return hit.force>0&&hit.square>0
}

export class PunchReplay {
  constructor(){this.takes=[];this.previous=[];this.cycle=0;this.reset()}
  reset(){
    this.history=[]
    this.owner=null
    this.view=null
    this.lastHit=null
    this.elapsed=0
    this.duration=insertMs
    this.sounded=this.studied=false
  }
  remember(f){
    if(this.owner!==f){this.reset();this.owner=f}
    if(f.state!=='fight'||f.training||!f.duel)return
    this.history.push({frame:f.frame,player:{...f.player},enemy:{...f.enemy},move:f.move,
      hero:f.ring?.player,rival:f.duel.pose})
    // Include the previous distinct 15 Hz sample before the five-tick shot.
    if(this.history.length>(f.ring?10:6))this.history.shift()
  }
  begin(f,shown=f,scan=true){
    if(f!==this.owner||this.view||!worthy(shown))return false
    const elapsed=shown.enemy.t
    if(elapsed<11||elapsed>23||shown.state!=='count')return false
    const hit=f.duel.last,last=this.history.at(-1)
    if(!last||last.frame!==hit.frame-1||this.lastHit===hit.frame)return false
    this.lastHit=hit.frame
    // Complete a deck even when the next five falls are from the very
    // same punch. On refilling it, avoid the two most recent angles.
    if(this.takes.length===takes.length){
      this.previous=this.takes.slice(-2)
      this.takes.length=0
      this.cycle++
    }
    const held=this.takes.concat(this.previous.slice(this.takes.length))
    const study=radiograph(hit,held,this.cycle)
    if(scan)this.takes.push(study.index)
    this.elapsed=0
    this.duration=scan?insertMs:movingMs
    this.sounded=this.studied=false
    this.view=Object.assign(Object.create(f),{
      state:'count',ring:null,duel:Object.create(f.duel),
      enemy:{...f.enemy},player:{...f.player},rise:0,
      replayShot:{hit,study,scan,tracked:!!f.duel.knockStance,history:this.history.slice(),u:0,age:-5}
    })
    this.history.length=0
    this.seek(0)
    return true
  }
  seek(ms){
    const view=this.view
    this.elapsed=Math.max(0,Math.min(ms,this.duration))
    const shot=view.replayShot
    const at=shutter(this.elapsed,shot.scan)
    const age=shot.age=capturedAge(at)
    shot.ms=this.elapsed
    shot.u=at/runningMs
    shot.frozen=shot.scan&&this.elapsed>=freezeAt&&this.elapsed<=freezeAt+freezeMs
    shot.injury=shot.scan?clip((this.elapsed-freezeAt)/freezeMs):0
    view.frame=shot.hit.frame+age
    view.enemy.t=Math.max(0,age)
    view.enemy.action=age<0?'idle':'down'
    view.duel.last=age<0?null:shot.hit
    return view
  }
  finish(){this.view=null}
}

// A camera sample may be reused for several simulation ticks. Take only
// its first timestamp for Vega. The opponent still moves during every
// intervening tick, so its timeline stays strictly separate.
export function trackedApproach(shot,seated){
  const {history,hit,age}=shot
  const now=hit.frame+age
  let from
  for(const s of history){
    if(!s.hero||s.hero.head===from?.hero.head)continue
    if(!from||s.frame<=now){from=s;continue}
    return interpolateArm(from.hero,s.hero,clip((now-from.frame)/(s.frame-from.frame)))
  }
  if(!from)return seated
  return interpolateArm(from.hero,seated,clip((now-from.frame)/Math.max(1,hit.frame-from.frame)))
}
function interpolateArm(a,b,k){
  const p=blendPose(a,b,k)
  p.arms=p.arms.map((arm,i)=>{
    if(!arm)return arm
    const side=i?1:-1
    return {...arm,...solveArm(shoulderAt(p,side),arm.fist,arm.elbow,side,1)}
  })
  return p
}

// Between measured samples only interpolate joints. Blend the final approach
// into the exact pose at impact. Skin, glove and contact deformations remain
// continuous functions of the subframe clock.
const blend=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k))
export function blendPose(a,b,k){
  if(!a||!b)return a||b
  const result={...b,yaw:mix(a.yaw,b.yaw,k),fold:mix(a.fold||0,b.fold||0,k)}
  for(const name of ['head','chest','hip','face']){
    if(a[name]&&b[name])result[name]=blend(a[name],b[name],k)
  }
  result.arms=b.arms.map((arm,i)=>{
    const from=a.arms[i]
    if(!arm||!from)return from||arm
    return {...arm,fist:blend(from.fist,arm.fist,k),elbow:blend(from.elbow,arm.elbow,k),
      compression:mix(from.compression||0,arm.compression||0,k),
      pad:mix(from.pad??from.compression??0,arm.pad??arm.compression??0,k)}
  })
  return result
}
