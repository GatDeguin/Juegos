import {shoulderAt,solveArm} from './arm.mjs'
import {classifyStrike} from './strike-path.mjs'
import {resolveContact} from './strike-contact.mjs'

// Ring coordinates in metres. +X is screen right, +Y up, +Z towards the rival.
// The simulation, taped poses and both cameras share this convention.
const clip=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const norm=a=>Math.sqrt(dot(a,a))
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const plus=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z]
const glove=.093

export function ringWorld([x,y,z]){return [1.58*x,1.86+(y-1.68)*1.48,1.46-1.58*z]}

// One frame contains only normalized fighter geometry. Millimetres keep
// replay deterministic without saving landmarks, a camera image or wall time.
export function packPose({head,chest,hip,arms,yaw},dt){
  const points=[head,chest,hip]
  let mask=0
  arms.forEach((a,i)=>{
    if(a)mask|=1<<i
    points.push(a?.elbow||[0,0,0],a?.fist||[0,0,0])
  })
  return [Math.round(dt),mask,...points.flat().map(v=>Math.round(v*1000)),Math.round(yaw*1000)]
}
// Clock the motion actually consumed by the game. If a display interval
// skipped a capture, the longer path took longer too. Reuse the exact same
// corrected object across ticks so one image cannot trigger two contacts.
export function consumePose(clock,sample,time){
  if(!sample||!Number.isFinite(time))return sample
  if(sample===clock.captureFrame)return clock.motion
  const ms=time-clock.captureTime
  clock.captureTime=time;clock.captureFrame=sample
  clock.motion=sample
  if(sample[0]&&Number.isFinite(ms)&&ms>sample[0]+2){
    clock.motion=sample.slice()
    clock.motion[0]=ms>220?0:Math.round(ms)
  }
  return clock.motion
}
export function validMotion(tape){
  const rows=tape.motion
  return rows===undefined||Array.isArray(rows)&&rows.length<=tape.end&&rows.every((row,i)=>{
    if(!Array.isArray(row)||row.length!==2)return false
    const [t,f]=row
    return Number.isInteger(t)&&t>=0&&t<tape.end&&(!i||t>rows[i-1][0])&&
      (f===null||Array.isArray(f)&&f.length===24&&f[0]>=0&&f[0]<=230&&f[1]>=0&&f[1]<=3&&
       f.every(x=>Number.isInteger(x)&&Math.abs(x)<=3000))
  })
}
export function unpackPose(s){
  const xyz=k=>[s[k]/1000,s[k+1]/1000,s[k+2]/1000]
  return {head:xyz(2),chest:xyz(5),hip:xyz(8),yaw:s[23]/1000,
    arms:[0,1].map(i=>s[1]&(1<<i)?{elbow:xyz(11+6*i),fist:xyz(14+6*i)}:null)}
}

// A moving sphere against a moving, rotating capsule. The fastest relative
// endpoint bounds the rate of closure, so each advance is safe even when
// neither of the sampled endpoints overlaps the target.
export function sweep(from,to,a,b,c,d,radius,modern=false){
  const delta=sub(to,from),va=sub(delta,sub(c,a)),vb=sub(delta,sub(d,b))
  const bound=Math.max(norm(va),norm(vb))
  let t=0
  for(let j=0;j<(modern?48:20)&&t<=1;j++){
    const p=mix(from,to,t),x=mix(a,c,t),y=mix(b,d,t),axis=sub(y,x)
    const u=clip(dot(sub(p,x),axis)/Math.max(1e-9,dot(axis,axis)))
    const normal=sub(p,mix(x,y,u)),len=norm(normal),gap=len-radius
    if(gap<=(modern?.00001:.00035)){
      const unit=normal.map(v=>v/Math.max(.0001,len))
      const relative=mix(va,vb,u)
      const hit={t,normal:unit,center:p,point:unit.map((v,i)=>p[i]-glove*v),
        approach:-dot(relative,unit),penetration:-gap}
      if(modern)hit.targetStep=sub(delta,relative)
      return hit
    }
    // At a grazing angle most of the motion is along the surface. Neither
    // endpoint can cross this supporting plane sooner than gap / closure.
    // This tighter safe step also works when the capsule is rotating.
    const closure=modern?Math.max(-dot(va,normal),-dot(vb,normal))/len:bound
    if(closure<1e-7||gap>closure*(1-t))return null
    t+=gap/closure
  }
  return null
}
function zones(p){
  if(p.bag)return p.pads||[[p.bottom,p.top,.196,'bag']]
  const {head,chest,hip,arms}=p,base=mix(hip,chest,.28)
  const bulk=(p.build??1)-1,shoulder=.112*(1+bulk)
  const list=[
    [plus(head,0,-.049,0),plus(head,0,.038,0),.112,'head'],
    [base,plus(chest,0,-.067,0),.161*(1+.46*bulk),'body'],
    [plus(chest,-shoulder,-.066,-.11*p.yaw),plus(chest,shoulder,-.066,.11*p.yaw),.10*(1+.63*bulk),'body']
  ]
  for(const a of arms)list.push(a&&[a.fist,a.fist,glove,'glove'],
    a&&[a.elbow,mix(a.fist,a.elbow,.15),.061,'arm'])
  return list
}

// Keep a stopped glove on the outside of the current guard. A fixed plane
// becomes stale as the opponent turns or withdraws an arm. Short projected
// steps let the glove slide onto a neighbouring surface, without scoring a
// second punch or snapping to a raw wrist far beyond the contact.
function supportGlove(hand,arm,targets,first){
  const touch=hand.touch
  let p=touch.center
  const delta=sub(arm.fist,p),distance=norm(delta)
  const travel=first?0:Math.min(.112,distance)
  const steps=Math.max(1,Math.ceil(travel/.027))
  const rate=travel/(steps*Math.max(distance,.00001))
  let resting=false
  for(let j=0;j<steps;j++){
    resting=false
    p=plus(p,delta[0]*rate,delta[1]*rate,delta[2]*rate)
    for(let k=0;k<3;k++){
      let moved=false
      for(const shape of targets){
        if(!shape)continue
        const [a,b,r]=shape,axis=sub(b,a)
        const u=clip(dot(sub(p,a),axis)/Math.max(1e-9,dot(axis,axis)))
        const anchor=mix(a,b,u),radial=sub(p,anchor),len=norm(radial)
        if(len<=r+glove+.001)resting=true
        if(len>=r+glove-.00001)continue
        const n=len>.0001?radial.map(x=>x/len):touch.normal
        p=n.map((x,i)=>anchor[i]+x*(r+glove))
        moved=true
      }
      if(!moved)break
    }
  }
  const correction=sub(p,arm.fist)
  if(!first&&norm(correction)<.0001){
    // Repeated 60 Hz ticks can lie between two identical camera samples.
    // Keep the support until the glove actually leaves the surface.
    if(resting||hand.lock)touch.center=arm.fist
    else hand.touch=null
    return arm
  }
  touch.center=p
  return {fist:p,elbow:arm.elbow.map((x,j)=>x+.32*correction[j])}
}

export function contact(from,to,before,after,modern=false){
  const old=zones(before),next=zones(after)
  let first=null
  for(let i=0;i<next.length;i++){
    const a=old[i],b=next[i]
    if(!b||!a)continue
    const hit=sweep(from,to,a[0],a[1],b[0],b[1],glove+b[2],modern)
    if(!hit||first&&first.t<=hit.t)continue
    // A withdrawing guard that still overlapped on the previous sample
    // must not steal an actual impact later along this same segment.
    if(modern&&(hit.approach<=0||hit.penetration>.032))continue
    first={...hit,zone:b[3],blocked:i>=3,side:i>=3?Math.floor((i-3)/2):null}
  }
  return first
}

function rival(f,prev){
  const {enemy:e,frame}=f,t=frame/60
  const winding=e.action==='wind',open=f.open>0||e.action==='stun'||e.stamina<12
  const turn=winding?e.side*clip((e.duration-e.t)/12)*.28:0
  const recoil=e.action==='stun'?Math.exp(-e.t*.14):0
  const shift=.056*Math.sin(2.25*t+.33*f.opts.rival)
  const chest=[shift,1.47+.013*Math.sin(4.36*t),.844+recoil*.048]
  const head=plus(chest,turn*.16-.07*e.side*recoil,.202-.025*recoil,-.052+.065*recoil)
  const arms=[-1,1].map((side,i)=>{
    const active=side===e.side&&(winding||e.action==='feint')
    const load=active?clip(e.t/8):0
    const high=e.high||winding&&!active
    const goal=plus(chest,side*((open?.292:.145)+load*.15),
      (high?.14:-.129)-(open?.26:0)+.018*Math.cos(5*t+side)+load*.054,-.253+load*.111)
    const fist=prev?mix(prev.arms[i].fist,goal,.28):goal
    const elbow=plus(chest,side*(.235+.084*load),clip(fist[1]-chest[1]-.285,-.32,-.065),-.085)
    return {elbow,fist}
  })
  return {head,chest,hip:[shift*.6,1,.87],arms,yaw:turn}
}

// Each punch commits to a target before extension. No retargeting during
// flight. A hook sweeps through the line, an overhand descends onto it.
function launch(f,pose,foe,inside=null){
  const m=f.move,i=m.side<0?0:1,hook=m.id===2||m.id===5
  const aim=m.high?pose.head:mix(pose.hip,pose.chest,.68)
  const target=inside?.target||[clip(aim[0],-.24,.24)-m.side*(hook?.225:.014),
    clip(aim[1],1.06,1.79)-(m.id===4?.065:.012),clip(aim[2]-.065,-.057,.16)]
  const start=foe.arms[i].fist
  // Align with the stored centre from either stance. At the halfway
  // point the glove enters that lane, with no retargeting in flight.
  const shift=inside?.series?clip(.48*(target[0]-start[0]),-.192,.192):-m.side*.092
  return {i,hook,target,start,dir:m.side,hammer:m.id===4,inside:!!inside,shift}
}
function flight(shot,t){
  const {start,target,dir,hook,hammer}=shot
  const u=t*t*(3-2*t),arc=Math.sin(Math.PI*u)
  const p=mix(start,target,u)
  if(shot.inside)return plus(p,shot.shift*arc,-arc*.124,0)
  return plus(p,dir*arc*(hook?.265:.028),arc*(hammer?.19:hook?.025:.009),hook?-.166*arc:0)
}

function insideLine(mark,series=false){
  const target=[clip(mark[0],-.24,.24),clip(mark[1],1.09,1.52),clip(mark[2]-.065,-.057,.16)]
  return {target,series}
}

// Watch an unchanged high guard over several successful catches. Commit
// to an opening between the elbows at the warning, never readjust in
// flight. A lower guard, a slip or a parry still wins the normal sweep.
function readCover(ring,f,pose,sample){
  const {enemy:e,frame,duel,opts}=f
  const a=pose.arms[0],b=pose.arms[1]
  if(e.action!=='wind')ring.inside=null
  if(!a||!b||!sample[0]||f.lost||duel.clinch?.busy){
    // An arm may disappear behind the other during the final few
    // samples. Keep the committed path, but do not score a blind hit.
    if(ring.shot?.inside&&!ring.shot.done)ring.shot.unseen=true
    if(opts.cadencia===1&&(!a||!b||!sample[0]||f.lost)){
      // The gap has no reliable duration. Neither a prior prediction
      // nor a queued observation should carry over to a new capture.
      duel.series=null
      for(const read of duel.observed)read.mark=null
    }
    ring.watch=ring.inside=null
    return
  }
  // A predictable exchange leaves time to set up a reply between the
  // elbows. Aim from the earlier contact, never at the current sample.
  if(e.action==='wind'&&!e.t&&!f.move.high){
    const series=duel.repetition?.(f)
    if(series){
      ring.inside=insideLine(series.pocket,true)
      return
    }
  }
  const watch=ring.watch,old=watch?.pose
  if(!old||norm(sub(old.head,pose.head))>.067||norm(sub(old.chest,pose.chest))>.057||
    norm(sub(old.arms[0].fist,a.fist))>.059||norm(sub(old.arms[1].fist,b.fist))>.059||
    norm(sub(old.arms[0].elbow,a.elbow))>.064||norm(sub(old.arms[1].elbow,b.elbow))>.064){
    ring.watch={pose,frame,catches:0}
    return
  }
  const hit=duel.homeHit
  if(hit?.frame===frame-1&&hit.blocked&&!hit.deflect)watch.catches++
  if(e.action!=='wind'||e.t||f.move.high||watch.catches<4-opts.difficulty||
     frame-watch.frame<246-42*opts.difficulty)return
  const [left,right]=old.arms
  if(Math.min(left.fist[1],right.fist[1])<old.chest[1]+.083||right.elbow[0]-left.elbow[0]<.215)return
  ring.inside=insideLine(mix(old.hip,old.chest,.44))
  ring.watch=null
}

export {Duel} from './duel.mjs'

export class Ring{
  hands=[{},{}]
  lastMotion=null
  shot=null
  notice=null
  update(f,sample){
    const tracked=f.opts.arm3d===1&&(!f.bag||f.bag.camera)
    const modern=tracked&&f.opts.contacto===1
    const fresh=this.lastMotion!==sample
    const old=this.foe,previous=this.raw
    const raw=this.raw=fresh?unpackPose(sample):previous
    // Keep the captured path for velocity and retraction. Constrain only the
    // physical glove to the contact plane while pressure is maintained.
    const pose={...raw,arms:raw.arms.slice()}
    const before=fresh&&!sample[0]?pose:this.player
    this.player=pose
    const foe=this.foe=f.bag?f.bag.shape():f.duel?f.duel.foe(f,old):rival(f,old)
    const e=f.enemy,wind=e.action==='wind',left=e.duration-e.t
    const length=e.flight??(f.move.id===2||f.move.id===5?17:13)
    if(!wind&&e.action!=='hit')this.shot=null
    if(modern&&f.opts.cerco===1&&f.duel?.title)readCover(this,f,raw,sample)
    if(wind&&(!this.shot||this.shot.done)&&left<=length)this.shot=launch(f,pose,foe,this.inside)
    let reply=null
    const shot=this.shot
    if(shot){
      const arm=foe.arms[shot.i]
      arm.fist=shot.stop||flight(shot,clip(1-(left-1)/length))
      if(wind&&old&&before&&!shot.done){
        const start=old.arms[shot.i].fist
        const hit=contact(start,arm.fist,before,modern&&!fresh?before:pose,modern)
        if(hit){
          if(modern){
            const dt=fresh&&sample[0]?sample[0]*.001:1/60
            const velocity=sub(arm.fist,start).map(x=>x*60)
            const surface=hit.targetStep.map(x=>x/dt)
            const motion=resolveContact(hit,velocity,surface,true)
            const power=clip(.48*motion.square+.117*motion.normalSpeed,.04,1.21)
            reply={...hit,...motion,power}
            if(hit.zone==='glove')shot.cover=hit.side
            if(motion.deflect)shot.deflection=surface.map(v=>clip(v*.042,-.12,.12))
          }else{
            const moving=hit.blocked&&pose.arms[hit.side]&&before.arms[hit.side]
            const push=moving&&sub(pose.arms[hit.side].fist,moving.fist)
            const deflect=!!push&&sample[0]>0&&Math.hypot(push[0],push[1])>.00085*sample[0]
            if(deflect)shot.deflection=push.map(v=>clip(v*1.45,-.12,.12))
            reply={...hit,deflect,power:clip(.48+hit.approach*7,.43,1.21)}
          }
          shot.stop=arm.fist=hit.center
        }else if(left<=1)reply={miss:true,zone:'air'}
        if(reply){
          if(shot.unseen&&!reply.blocked)reply={unseen:true,miss:true}
          shot.done=true;shot.stop=arm.fist
        }
      }
      if(shot.deflection&&!wind)arm.fist=mix(arm.fist,arm.fist.map((x,j)=>x+shot.deflection[j]),clip(e.t/4))
      arm.elbow=mix(plus(foe.chest,.21*shot.dir,0,0),arm.fist,.47)
      arm.elbow[1]-=.08
    }
    const attacks=[]
    if(fresh){
      this.lastMotion=sample
      for(let i=0;i<2;i++){
        const a=pose.arms[i],b=previous?.arms[i]
        if(!a||!b||!sample[0]||!old){this.hands[i]={};continue}
        // A camera sample may span multiple physics ticks. Sweep both sides
        // over that same interval, instead of only the last opponent step.
        const hit=this.punch(i,b.fist,a.fist,sample[0]*.001,tracked?this.lastTarget||old:old,foe,previous,
          f.duel,tracked,tracked&&f.opts.impulse===1,tracked&&f.opts.respuesta===1,modern)
        if(hit){
          // Opposing sweeps can find the same pair of gloves. Resolve once
          // on the incoming side, keeping the physical stop on both fists.
          const same=modern&&shot?.cover===i&&hit.blocked&&hit.guardArm===shot.i
          if(!same)attacks.push(hit)
          if(!hit.miss&&(!same||!this.hands[i].touch))this.hands[i].touch={...hit,frame:f.frame}
        }
      }
    }
    if(modern&&reply?.zone==='glove'){
      // Arrest both gloves at the SAME time of contact, even if the player
      // has not crossed the distance threshold for an attacking punch.
      const hand=this.hands[reply.side]
      if(reply.contact==='clash'){hand.lock=true;hand.wide=false}
      const normal=reply.normal.map(x=>-x)
      hand.touch={zone:'glove',guardArm:shot.i,blocked:true,normal,frame:f.frame,
        center:normal.map((x,i)=>reply.center[i]+2*glove*x)}
    }
    if(fresh)this.lastTarget=foe
    let targets
    for(let i=0;i<2;i++){
      const hand=this.hands[i],touch=hand.touch,arm=raw.arms[i]
      if(arm&&(f.bag?.camera||f.bag?.customSupport)){
        pose.arms[i]=f.bag.support(arm,glove,touch,touch?f.frame-touch.frame:Infinity)
        continue
      }
      if(!touch||!arm)continue
      if(modern&&!foe.bag){
        const first=touch.frame===f.frame
        if(first&&touch.targetStep)touch.center=touch.center.map((x,j)=>x+(1-touch.t)*touch.targetStep[j])
        pose.arms[i]=supportGlove(hand,arm,targets??=zones(foe),first)
        continue
      }
      if(!hand.lock)continue
      if(tracked&&old&&!foe.bag&&touch.frame!==f.frame){
        const anchor=p=>touch.blocked?p.arms[touch.guardArm]?.fist:touch.high?p.head:p.chest
        const a=anchor(old),b=anchor(foe)
        if(a&&b)touch.center=touch.center.map((x,j)=>x+b[j]-a[j])
      }
      if(foe.bag&&old&&touch.frame!==f.frame){
        const u=clip((touch.point[1]-old.bottom[1])/(old.top[1]-old.bottom[1]))
        const motion=sub(mix(foe.bottom,foe.top,u),mix(old.bottom,old.top,u))
        touch.center=touch.center.map((v,j)=>v+motion[j])
        touch.point=touch.point.map((v,j)=>v+motion[j])
        touch.frame=f.frame
      }
      const offset=sub(arm.fist,touch.center),depth=-dot(offset,touch.normal)
      const lateral=Math.sqrt(Math.max(0,dot(offset,offset)-depth*depth))
      if(depth<-.012||lateral>.205){hand.touch=null;continue}
      if(depth>0){
        const give=foe.bag?Math.min(depth,f.bag.give(touch)):0
        const correction=touch.normal.map(x=>x*(depth-give))
        pose.arms[i]={fist:arm.fist.map((v,j)=>v+correction[j]),elbow:arm.elbow.map((v,j)=>v+.32*correction[j])}
      }
    }
    if(tracked)pose.arms.forEach((a,i)=>{
      if(!a||a===raw.arms[i])return
      // A glove arrested on the surface must also flex the elbow.
      Object.assign(a,solveArm(shoulderAt(pose,i?1:-1),a.fist,a.elbow,i?1:-1))
    })
    if(wind&&left<=1&&!reply)reply={miss:true,zone:'air'}
    return {attacks:attacks.sort((a,b)=>a.t-b.t),reply}
  }
  punch(i,from,to,dt,old,foe,before,duel,tracked,impulse=false,spatial=false,modern=false){
    const hand=this.hands[i],d=sub(to,from),speed=norm(d)/dt
    const reach=to[2]-this.player.chest[2]
    if(speed>13){this.hands[i]={};return null}
    // Resolve collision on the unfiltered path. Estimate transferred
    // momentum over a longer interval so a single depth correction
    // doesn't deliver the same blow as sustained acceleration.
    if(impulse){
      const rate=1-Math.exp(-dt/.066)
      hand.velocity=mix(hand.velocity||[0,0,0],d.map(v=>v/dt),rate)
    }
    if(spatial){
      // Average the approach of the sternum and the striking shoulder over
      // the wind-up, not just the single frame containing the collision.
      const front=(this.player.chest[2]-before.chest[2])/dt
      const pivot=(this.player.yaw-before.yaw)*(i?1:-1)/dt
      const drive=clip(.125*front+.033*pivot,-.14,.24)
      hand.drive=(hand.drive||0)+(drive-(hand.drive||0))*(1-Math.exp(-dt/.054))
    }
    // Depth can decrease briefly while the glove is still cutting inward
    // or rising. Wait for actual withdrawal before closing the attempt.
    const arcing=modern&&reach>.35&&reach>=hand.peak-.16&&
      Math.max(d[1],d[0]*(i?-1:1))>.55*dt
    if(hand.wide&&!arcing&&d[2]<-.32*dt&&!hand.lock&&(!tracked||reach<hand.peak-.092)){
      hand.wide=false;hand.lock=true
      const miss={miss:true,t:1,side:i?1:-1,zone:'air'}
      if(modern){
        miss.technique=hand.wideTechnique
        miss.aim=hand.aim
      }
      hand.aim=null
      return miss
    }
    // A single bad depth estimate can send a fully extended fist back and
    // forward in 33 ms. A short reset needs a second sample in retreat;
    // returning to guard or a slower camera can reset in one sample.
    const retracted=hand.lock&&reach<hand.peak-.16&&
      (!modern||reach<.38||dt>=.055||from[2]-before.chest[2]<hand.peak-.09)
    if(!hand.origin||reach<.28&&d[2]<=0||retracted){
      hand.origin=from;hand.peak=reach;hand.lock=false;hand.age=0;hand.touch=null;hand.wide=false
    }
    hand.age+=dt
    hand.peak=Math.max(hand.peak,reach)
    // A tracked punch may decelerate precisely as it first meets the
    // surface. Require an already committed path and aligned momentum.
    const braking=modern&&impulse&&hand.wide&&speed>=.18&&speed<.72&&d[2]>=0&&
      reach>=hand.peak-.024&&hand.age<.25&&dot(hand.velocity,d)>.92*speed*dt
    if(!hand.lock&&(!braking&&speed<.36||hand.age>.29||!arcing&&d[2]<-.04)){
      hand.origin=from;hand.age=dt
    }
    const path=sub(to,hand.origin),travel=norm(path)
    const inward=path[0]*(i?-1:1)
    const upper=path[1]>.115&&path[1]>Math.max(inward,path[2]*.64)
    const hook=!upper&&inward>.117&&inward>path[2]*.64
    const legacy=upper?1024:hook?512:0
    const technique=modern?classifyStrike(hand,from,to,i,dt,legacy,this.player.arms[i]?.elbow,this.player.chest):legacy
    if(hand.lock)return null
    const curved=modern?!!technique:hook||upper
    if(!braking&&speed<.72||travel<.094||reach<.318||d[2]<-.018&&!(curved&&arcing)||
       (!curved&&(path[2]<.068||!braking&&d[2]<.003)))return null
    // Re-forming the guard after a low occlusion can look like an uppercut.
    // Verify drive toward the target before awarding a short lifting strike.
    if(spatial&&upper&&reach<.46&&path[2]<.038&&d[2]<.016)return null
    const hit=contact(from,to,old,foe,modern)
    // Opponent movement into a retreating guard is not a player strike.
    if(impulse&&hit&&d[2]<=0&&Math.min(hit.approach,-dot(d,hit.normal))<.34*dt)return null
    // A committed hook may spend most of its travel going across the
    // target. A short forward reach alone is not a missed punch.
    const across=modern&&curved&&inward>.12&&path[2]>.064&&travel>.18
    const miss=!hit&&reach>.45&&(path[2]>.16||across)
    if(!miss&&(!hit||hit.approach<(modern?.06*dt:.002)))return null
    if(miss){
      // A wide fist can still arc back in later in the same hook.
      // Start the extension timeout on commitment. Counting the drop of
      // an uppercut here could reset the path on the exact impact sample.
      if(modern){
        if(!hand.wide)hand.age=dt
        if(!hand.wide||reach>=hand.peak-.005&&d[2]>0){
          hand.wideTechnique=technique
          if(!foe.bag){
            const high=to[1]>foe.chest[1]+.03,target=high?foe.head:foe.chest
            hand.aim=to[1]>foe.head[1]+.22?'high':to[1]<foe.hip[1]-.06?'low':
              Math.abs(to[0]-target[0])>(high?.18:.224)?'wide':'short'
          }
        }
      }
      hand.wide=true
      return null
    }
    hand.lock=true;hand.wide=false
    const thrust=(this.player.chest[2]-before.chest[2])/dt
    const rotation=(this.player.yaw-before.yaw)*(i?1:-1)/dt
    const transfer=spatial?clip(.76*hand.drive+.24*clip(.125*thrust+.033*rotation,-.14,.24),-.12,.22):
      clip(.115*thrust+.027*rotation,-.1,.19)
    const direction=d.map(v=>v/(speed*dt))
    const carry=impulse ? .28+.72*clip(dot(hand.velocity,direction)/speed,0,1.12) : 1
    // A punch slowed by contact still carries part of its preceding
    // momentum. Never add drive when the hand brushes across the surface.
    const incidence=clip(-dot(direction,hit.normal))
    const incoming=dot(hand.velocity||d,direction)
    const momentum=spatial&&impulse?Math.max(0,Math.min(incoming-speed,1.65))*.38*incidence:0
    const delivered=speed*carry+momentum
    const normal=clip(hit.approach/dt*carry+momentum*incidence,.1,5)
    let power=duel?clip(.15+.257*normal+.043*delivered+transfer,.24,1.55):
      clip(.24+.22*normal+.085*delivered+transfer,.32,1.55)
    if(modern&&!foe.bag){
      const velocity=direction.map(x=>x*delivered)
      const surface=hit.targetStep.map(x=>x*carry/dt)
      const active=this.shot?.i===hit.side&&!this.shot.done
      Object.assign(hit,resolveContact(hit,velocity,surface,active))
      power=clip((.15+.30*hit.normalSpeed+transfer)*(.38+.62*hit.square),.04,1.55)
    }
    return {...hit,guardArm:hit.side,power,speed:delivered,transfer,direction,technique,side:i?1:-1,
      high:hit.blocked?hit.point[1]>1.49:hit.zone==='head'}
  }
}
