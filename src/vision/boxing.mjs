import {solveArm,shoulderAt,ramp,bendRadius,measuredElbow} from './arm.mjs'
import {packPose} from './ring.mjs'
// Pose se recibe ya espejada. Los índices anatómicos y el signo de Z
// se conservan incluso cuando un puño cruza la línea central.
const plus=(a,b,k)=>a.map((x,i)=>x+b[i]*k)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)&&(p.visibility??1)>.39
const lerp=(a,b,k)=>a+(b-a)*k
const midpoint=(l,r)=>({x:(l.x+r.x)/2,y:(l.y+r.y)/2})
const median=v=>v.sort((a,b)=>a-b)[v.length>>1]
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const shoulderFocal=.41,ringPerspective=.36
const inner2=bendRadius(-1)**2,outer2=bendRadius(1)**2
const flex=r=>Math.acos(clamp(1-2*(r*r-inner2)/(outer2-inner2),-1,1))

// Close to full extension, even a small depth error can rotate the
// elbow dramatically. Bound the turn along the actual measured path.
// Interpolating the segment avoids adding thrust as the fist retracts.
function limitBend(prev,shoulder,target,dt,plane,sensor){
  if(!prev)return target
  const old=prev.flex,change=flex(delta(target,shoulder))-old
  const velocity=prev.sensor!=null&&sensor!=null?(sensor-prev.sensor)/dt:0
  const support=ramp(Math.sign(change)*velocity,3,11)*plane
  const limit=dt*(14+8*support)
  if(Math.abs(change)<=limit)return target
  const angle=old+Math.sign(change)*limit
  const radius=bendRadius(-Math.cos(angle))
  // Intersect the wrist path with the sphere at the permitted radius.
  let length2=0,dot=0,r2=0
  for(let j=0;j<3;j++){
    const d=target[j]-prev.fist[j],a=prev.fist[j]-shoulder[j]
    length2+=d*d;dot+=d*a;r2+=a*a
  }
  const root=Math.max(0,dot*dot+length2*(radius*radius-r2))
  const t=(-dot+Math.sign(change)*Math.sqrt(root))/Math.max(length2,1e-8)
  return smooth(prev.fist,target,clamp(t))
}


const smooth=(a,b,k)=>a?b.map((v,i)=>lerp(a[i],v,k)):b
const delta=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

const span2=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
const vis=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)?Math.min(p.visibility??1,p.presence??1):0
// Correct a whole-body front/back inversion during occlusion. Never relabel
// wrists just because they cross. Image coordinates have already been mirrored.
function front(points,flip){
  if(!flip)return points
  const out=points.slice()
  for(let i=11;i<25;i+=2){out[i]=points[i+1];out[i+1]=points[i]}
  return out
}

// Resolve a detector label inversion only when both joints would have
// jumped across the torso in one sample, yet each is still near its
// opposite label. A physical crossing passes through the middle and
// does not require the wrists to remain left-to-right.
function continuousPairs(points,previous,dist,span){
  if(!previous)return points
  let fixed=points
  for(const j of [13,15,19]){
    const a=points[j],b=points[j+1],l=previous[j],r=previous[j+1]
    if(!valid(a)||!valid(b)||!valid(l)||!valid(r))continue
    if(Math.min(dist(a,l),dist(b,r))<.47*span||
       Math.max(dist(a,r),dist(b,l))>.22*span)continue
    if(fixed===points)fixed=points.slice()
    fixed[j]=b;fixed[j+1]=a
  }
  return fixed
}
const finiteXY=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)
const usableWrist=p=>vis(p)>.31&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
function handPoints(p,tracking,t,aspect,span,history){
  if(!tracking)return [null,null]
  // Solve both assignments together. During overlap the hidden wrist may
  // fall on the visible one, so match it from its last trusted position.
  const choices=[[{cost:.39}],[{cost:.39}]]
  for(let j=0;j<2;j++){
    // The shared cursor filter delays the entire hand. Match the capture
    // itself where available, so slow movement cannot change ownership.
    const hand=tracking.points?.[j]?.length?tracking.points[j]:tracking.filtered?.[j]
    const stamp=tracking.sampleAt?.[j]
    if(!Number.isFinite(stamp)||Math.abs(t-stamp)>68||!finiteXY(hand?.[0])||
       !finiteXY(hand[5])||!finiteXY(hand[17]))continue
    for(let i=0;i<2;i++){
      const prev=history[i],known=usableWrist(p[15+i])
      const wrist=known?p[15+i]:prev?.anchor
      if(!wrist)continue
      const dist=span2(hand[0],wrist,aspect)/span
      if(dist>.295)continue
      const continuity=prev?.slot!=null&&prev.slot!==j ? .036 : 0
      choices[i].push({cost:dist+continuity+(known?0:.068),j,hand})
    }
  }
  let cost=Infinity,best
  for(const a of choices[0])for(const b of choices[1]){
    if((a.hand&&a.j===b.j)||a.cost+b.cost>=cost)continue
    cost=a.cost+b.cost;best=[a,b]
  }
  return best
}
function measure(p,w,i,match,aspect,span,base){
  const hand=match?.hand,s=11+i,e=s+2,r=s+4,el=p[e]
  const good=usableWrist(p[r])
  if(!good&&!hand)return null
  const wr=good?p[r]:hand[0]
  const finger=p[19+i]
  const poseTip=good&&valid(finger)&&span2(wr,finger,aspect)<span*.55?midpoint(wr,finger):null
  let tip=poseTip||wr
  if(hand){
    // The palm is often sampled less frequently than the pose. Keep its
    // wrist-to-knuckle vector, never its old absolute position. Blend the
    // current index direction at a fixed rate to avoid a pulse each time
    // the hand detector refreshes.
    const center=midpoint(hand[5],hand[17])
    const trust=good?ramp(vis(wr),.32,.72):0
    if(trust){
      const k=poseTip?.64*ramp(vis(finger),.39,.75):0
      tip={}
      for(const c of ['x','y']){
        const local=center[c]+(wr[c]-hand[0][c])*trust
        tip[c]=k?lerp(local,poseTip[c],k):local
      }
    }else tip=center
  }
  const width=hand?span2(hand[5],hand[17],aspect):0
  const humerus=vis(el)>.28&&valid(w[e])?length(w[s],w[e]):0
  const chain=good&&humerus>.14&&valid(w[r])
  const forearm=chain?length(w[e],w[r]):0
  const arm=humerus+forearm
  const bend=humerus>.14&&forearm>.14?clamp(
    (length(w[s],w[r])**2-humerus**2-forearm**2)/(2*humerus*forearm),-1,1):null
  const depth=good&&valid(w[r])?(w[s].z-w[r].z)*(arm>.22&&arm<1.03?clamp(.62/arm,.78,1.19):1):null
  // Pose pixels may have been mirrored independently from the world data.
  // Infer the horizontal orientation from shoulders, never from crossed hands.
  const mirror=w[12].x<w[11].x?-1:1
  const axis=humerus>.14?[
    mirror*(w[e].x-w[s].x)/humerus,(w[s].y-w[e].y)/humerus,(w[s].z-w[e].z)/humerus]:null
  // Perspective makes a forward punch appear to sweep away from the
  // optical axis. Recentre each landmark at its own depth before using
  // its 2D path. Keep the torso's lateral displacement in the ring.
  const offset=(p[11].x+p[12].x-1)*.5
  const midZ=(w[11].z+w[12].z)*.5
  // Without camera intrinsics, approximate distance from shoulder
  // width at a nominal focal length of about one image height.
  const shift=j=>{
    if(!chain||Math.abs(offset)<.005)return 0
    const ratio=clamp((midZ-w[j].z)*span/shoulderFocal,-.2,.32)
    return offset*ratio/(1-ratio)
  }
  // Match each user's calibrated arm-to-shoulder ratio to the avatar.
  // A longer forearm should not lower a body hook or push it off target.
  const width3=base?.width||length(w[11],w[12])
  const total=base?base['humerus'+i]+base['forearm'+i]:arm
  // A guard held far in front of the shoulders foreshortens the bones
  // even in 3D. Fade out the correction rather than inferring short arms.
  const reliable=1-ramp(base?.['depth'+i]??depth,.27,.36)
  const ratio=total>.35&&width3>.22 ? .61*width3/(.39*total) : 1
  const fit=1+clamp(ratio-1,-.19,.19)*ramp(Math.abs(ratio-1),.01,.05)*reliable
  const shoulder={x:p[s].x-shift(s),y:p[s].y}
  function project(point,j){
    // A near camera magnifies the wrist more than the shoulder.
    // Reproject it to the fixed perspective used by the ring solver.
    const dz=chain?clamp(w[s].z-w[j].z,-.32,.72):0
    const q=clamp(dz*span/shoulderFocal,-.2,.32)
    const nominal=lerp(q,dz*ringPerspective,reliable)
    const k=fit*(1-q)/(1-fit*nominal)
    const dx=shift(j)
    return k===1&&!dx?point:{...point,x:lerp(shoulder.x,point.x-dx,k),y:lerp(shoulder.y,point.y,k)}
  }
  const end=project(tip,r),elbow=vis(el)>.28?project(el,e):null
  return {end,width,elbow,depth,arm,wrist:project(wr,r),humerus,forearm,bend,axis,
    anchor:wr,slot:match?.j,hidden:!good,dx:tip.x-end.x,dy:tip.y-end.y,
    upper:elbow?span2(shoulder,elbow,aspect)/span:null,
    lower:elbow?span2(elbow,end,aspect)/span:null}
}

// Looking down the punch axis the pose model often folds the wrist back
// towards the chest. Measure the projected chain in shoulder widths.
// The elbow rises in a cross. A straighter jab can instead hide the
// forearm behind the knuckles while the elbow stays below the shoulder.
function frontalReach(a,mid,span,aspect,side,turn,motion,prev,dt){
  if(!a.elbow)return 0
  const x=p=>side*(p.x-mid.x)*aspect/span
  const y=p=>(p.y-mid.y)/span
  const elbow=y(a.elbow),wrist=x(a.wrist),width=a.width/span
  const line=1-ramp(Math.abs(.6*wrist+.4*x(a.end)),.28,.49)
  const lift=ramp(.86-elbow,.08,.32)
  const inside=ramp(.64-x(a.elbow),.01,.26)
  const low=ramp(y(a.wrist),.25,.50)
  const palm=ramp(width,.21,.33)
  const fold=1-ramp(a.lower,.5,.79)
  // A tucked elbow and a lowered fist can overlap in projection while
  // the glove is still beside the ribs. Require a drive towards the
  // target as well, via depth, inward travel, palm size or torso turn.
  const driveLow=Math.max(palm,motion,ramp(turn,.06,.21),ramp(a.depth??0,.265,.48))
  const down=low*driveLow*Math.max(palm,inside,fold)*ramp(.98-elbow,.035,.19)
  const jab=Math.max(down,fold*lift,inside*lift,palm*lift)
  const cross=ramp(.74-a.upper,.02,.23)*ramp(.73-elbow,.08,.4)
  const drive=ramp(turn,.04,.26)
  const lateral=ramp(x(a.elbow),.76,.99)*ramp(.66-elbow,.1,.38)*drive
  const oblique=ramp(-wrist,.12,.38)*ramp(width,.21,.29)*drive*(1-ramp(a.upper,.91,1.08))
  // A flexed forearm held upright across the face stays in guard.
  // A real straight collapses its vertical projection or carries the
  // elbow up towards shoulder level. The hand alone cannot establish it.
  const open=1-ramp(elbow-y(a.wrist),.38,.68)
  const evidence=Math.max(Math.max(jab,cross,lateral)*line*open,.91*oblique)
  // Between two video frames a hand can be lost against a cheek. Allow
  // a short continuous release, never extrapolate a new hit on dropout.
  const returning=prev?.reach>.2&&prev.reach<prev.peak-.14&&elbow>.66
  return Math.max(returning?Math.min(prev.reach,evidence):evidence,(prev?.reach||0)-dt*5)
}

export class Boxing {
  constructor(){this.enabled=true;this.reset()}
  reset(){
    this.samples=[];this.base=null;this.ready=false
    this.last=-Infinity;this.points=null;this.joints=null;this.arms=[null,null]
    this.body=null;this.frame=null;this.history=[null,null]
    this.flipped=false;this.clearAt=-Infinity;this.croppedAt=-Infinity;this.gloveOrder=0
  }
  fresh(now){return this.enabled&&this.ready&&now-this.last<230}
  snapshot(now){return this.fresh(now)?this.frame:null}
  ingest({pose,world,time:t,paths},aspect,sensitivity=1,tracking=null){
    if(!this.enabled||!pose||!world||!Number.isFinite(t)||t<=this.last)return
    if(![11,12].every(i=>valid(pose[i])&&valid(world[i])))return
    const span=span2(pose[11],pose[12],aspect)
    const gap=t-this.last,dt=clamp(gap*.001,.008,.16)
    const b0=this.base
    if(span>.93||span>.44&&[13,14,15,16].some(i=>pose[i]?.y>1.01))this.croppedAt=t
    if(span>.93||!b0&&(span<.075||pose[12].x<=pose[11].x)||!Number.isFinite(aspect))return
    if(gap>220){
      this.body=null;this.arms=[null,null];this.history=[null,null];this.gloveOrder=0
      if(!b0)this.samples=[]
    }
    const separation=(pose[12].x-pose[11].x)*aspect
    if(Math.abs(separation)>(b0?.span||span)*.22)this.flipped=separation<0
    let p=front(pose,this.flipped),w=front(world,this.flipped)
    if(b0&&gap<85){
      p=continuousPairs(p,this.points,(a,b)=>span2(a,b,aspect),b0.span)
      w=continuousPairs(w,this.joints,length,b0.width)
    }
    const visible=i=>valid(p[i])&&valid(w[i])
    const mid=midpoint(p[11],p[12]),nose=p[0]
    const sz=(w[11].z+w[12].z)*.5
    const obscured=this.flipped||!visible(0)||b0&&
      (span<b0.span*.72||sz-w[0].z<-.01)
    if(!obscured)this.clearAt=t
    if(obscured&&(!this.body||t-this.clearAt>380))return
    const hips=visible(23)&&visible(24)?midpoint(p[23],p[24]):null
    const hands=handPoints(p,tracking,t,aspect,b0?.span||span,this.history)
    const observed=hands.map((h,i)=>measure(p,w,i,h,aspect,b0?.span||span,b0))
    this.last=t;this.points=p;this.joints=w
    if(!this.base){
      // Preserve a rolling window of good observations. A single missing
      // wrist must not erase calibration, and gaps cannot count as samples.
      if(observed.some(a=>!a?.elbow))return
      while(this.samples.length){
        const first=this.samples[0]
        if(t-first.t<=620&&Math.hypot((mid.x-first.sx)*aspect,mid.y-first.sy)<=span*.185&&
          Math.abs(span/first.span-1)<=.22)break
        this.samples.shift()
      }
      const sample={span,x:nose.x,y:nose.y,sx:mid.x,sy:mid.y,hip:hips?.y,hx:hips?.x,
        neck:sz-w[0].z,depth:sz,width:length(w[11],w[12])}
      for(let i=0;i<2;i++){
        const a=observed[i]
        if(!a)continue
        for(const key of ['depth','upper','lower','width','humerus','forearm'])sample[key+i]=a[key]
        sample['x'+i]=(a.end.x-mid.x)*aspect/span
        sample['y'+i]=(mid.y-a.end.y)/span
      }
      this.samples.push({...sample,t})
      if(this.samples.length<5||t-this.samples[0].t<320)return
      this.base={}
      for(const key of new Set(this.samples.flatMap(Object.keys))){
        this.base[key]=median(this.samples.map(s=>s[key]).filter(Number.isFinite))
      }
      this.ready=true
    }
    const b=this.base,k=1-Math.exp(-dt*31),scale=Number.isFinite(sensitivity)?clamp(sensitivity,.72,1.4):1
    const unit=.42/b.span,metric=clamp(.39/Math.max(.25,b.width),.85,1.28)
    const dx=(u,v)=>clamp((u-v)*aspect*unit*scale,-.48,.48)
    const dy=(u,v)=>clamp((v-u)*unit*scale,-.53,.23)
    const yaw=clamp((w[11].z-w[12].z)*metric/.39,-.85,.85)
    const size=span/b.span
    const trunk=hips&&b.hip>b.sy+.08?(hips.y-mid.y)/(b.hip-b.sy):1
    // One shoulder may slide behind the cheek during a punch. If the
    // projected torso length stays constant that isn't a backward step.
    const reliableHips=hips&&b.hip>b.sy+.08?1-ramp(Math.max(hips.y,b.hip),.78,.94):0
    const widthChange=size-1+.31*yaw*yaw
    const dolly=clamp(lerp(.40*widthChange,
      .81*(trunk-1)+.26*clamp(widthChange-trunk+1,-.072,.072),reliableHips),-.23,.22)
    const weight=clamp((b.depth-sz)*metric,-.18,.18)
    // A turning shoulder shortens the projected chest even though the boxer
    // is still on the front foot. Bound retreat inferred from width alone.
    const retreat=lerp(Math.max(dolly,-.078),dolly,reliableHips)
    // Calibrate on the balls of the feet. A small forward shift comes
    // from torso rotation, without changing either arm length.
    const z=clamp(.024+.037*ramp(Math.abs(yaw),.08,.46)+retreat+.32*weight,-.265,.22)
    // A foreground fist can reverse the estimated nose and shoulders together.
    // Keep the last trustworthy frame of reference during that short interval.
    if(!obscured){
      const head=smooth(this.body?.head,[dx(nose.x,b.x),1.68+dy(nose.y,b.y),
        z+clamp((sz-w[0].z-b.neck)*metric,-.13,.125)],k)
      const chest=smooth(this.body?.chest,[dx(mid.x,b.sx),1.47+dy(mid.y,b.sy),z-.052],k)
      const hip=smooth(this.body?.hip,[hips&&b.hx?dx(hips.x,b.hx):chest[0]*.68,
        1+(hips&&b.hip?dy(hips.y,b.hip):chest[1]-1.47),dolly-.09],k)
      this.body={head,chest,hip,yaw:lerp(this.body?.yaw??yaw,yaw,k)}
      this.reference={mid,dolly}
    }
    for(let i=0;i<2;i++)this.solve(i,observed[i],t,dt,unit,aspect,scale,obscured,paths?.[i])
    this.separate()
    this.frame=packPose({...this.body,arms:this.arms},gap>220?0:Math.max(8,gap))
  }
  // Two bare fists fit closer together than two padded gloves. Resolve
  // compression sideways only, so touching gloves cannot supply thrust.
  separate(){
    const [left,right]=this.arms
    if(!left||!right){this.gloveOrder=0;return}
    const a=left.fist,b=right.fist
    const rest=.174**2-(a[1]-b[1])**2-(a[2]-b[2])**2
    // Keep the original contact normal until a glove has passed above
    // or in front of the other. Never flip the normal on tiny x jitter.
    const dx=b[0]-a[0]
    if(!this.gloveOrder||rest<=0)this.gloveOrder=Math.sign(dx)
    if(rest<=0)return
    const sign=this.gloveOrder||1
    const gap=(Math.sqrt(rest)-sign*dx)*.5
    if(gap<=0)return
    for(const [i,arm] of this.arms.entries()){
      const side=i?1:-1
      const target=arm.fist.slice()
      target[0]+=gap*sign*side
      const result=this.arms[i]=solveArm(shoulderAt(this.body,side),target,arm.elbow,side)
      // Resume from the actual touch point when the hands part again.
      this.history[i].fist=result.fist
      this.history[i].elbow=result.elbow
      this.history[i].flex=flex(delta(shoulderAt(this.body,side),result.fist))
    }
  }
  solve(i,a,t,dt,unit,aspect,scale,occluded,flow){
    const prev=this.history[i],b=this.base,side=i?1:-1
    if(!a){
      if(prev&&t-prev.time<=90){
        // The torso keeps moving during a brief dropout. Hold the last
        // wrist in space but rebuild the joint from the current shoulder.
        this.arms[i]=solveArm(shoulderAt(this.body,side),prev.fist,prev.elbow,side)
        return
      }
      this.history[i]=this.arms[i]=null
      return
    }
    const {chest}=this.body,{mid,dolly}=this.reference
    const shoulder=shoulderAt(this.body,side)
    const guided=flow?.quality>.32&&finiteXY(flow)
    const fx=guided?flow.x-a.dx:a.end.x,fy=guided?flow.y-a.dy:a.end.y
    const assist=guided?(occluded?.43:.06):0
    const wrist={x:lerp(a.end.x,fx,assist),y:lerp(a.end.y,fy,assist)}
    const lowerTarget=guided?ramp((fy-mid.y)/b.span,.05,.36):0
    if(lowerTarget){
      wrist.x=lerp(wrist.x,fx,.5*lowerTarget)
      wrist.y=lerp(wrist.y,fy,.69*lowerTarget)
    }
    const lateral=(wrist.x-mid.x)*aspect/b.span
    const inward=side*((b['x'+i]??side*.38)-lateral)
    const motion=ramp(inward,.12,.36)
    const optical=guided?ramp(side*((b['x'+i]??side*.38)-(fx-mid.x)*aspect/b.span),.05,.23):motion
    const up=b['upper'+i]||.67,low=b['lower'+i]||.77
    const rest=b['depth'+i]??.19
    const inGuard=b['y'+i]>-.21&&b['y'+i]<.85&&rest>0&&rest<.49
    const restZ=inGuard?clamp(rest*.50+.122,.175,.303):clamp(rest+.08,-.09,.46)
    const palm=b['width'+i]
    const growth=palm>.008&&a.width?clamp((a.width/palm-1-dolly)/.46):0
    const rawDepth=clamp((a.depth??(prev?.depth||.21)-.08)+.08,-.16,.714)
    const measured=inGuard?restZ+clamp((rawDepth-.08-rest)/Math.max(.18,.613-rest),-.6,1)*(.705-restZ):rawDepth
    const lengthXY=Math.hypot((wrist.x-mid.x)*aspect*unit-side*.195,(mid.y-wrist.y)*unit)
    const close=ramp(.59-lengthXY,0,.31)
    // Recover foreshortened limbs from their projected lengths. A fist
    // travelling across the image must not gain reach from speed alone.
    const shorten=a.elbow?1-(.64*a.upper/up+.36*a.lower/low):0
    const lift=a.elbow?1-a.upper/up:0
    const folding=ramp(shorten,.055,.26)*ramp(lift,.15,.45)
    let cue=Math.max(folding*(.24+.76*motion),.88*growth*folding)*close
    // A forearm facing the lens can look short in the calibrated 3D
    // guard. Resolve intermediate flexion continuously from the projected
    // upper arm: sin(theta) = sqrt(1 - (projected/rest)^2). Require
    // corroboration from the forearm or upper-arm direction, and let the
    // usual frontal recovery take over when the arm faces the lens.
    let support=0
    if(inGuard&&!occluded&&a.axis&&lift>0){
      // The forearm cue fades before the upper arm faces forward.
      // Smooth only their confidence through that transition, not the
      // current hand position or the direction of its return.
      support=Math.max(ramp(a.lower/low,.98,1.06),ramp(a.axis[2],.67,.80),
        (prev?.support||0)*Math.exp(-dt*5)*ramp(lift,.13,.25))
      const progressive=support*ramp(rest,.26,.345)*ramp(lift,.02,.11)*
        (1-ramp(a.axis[2],.845,.94))*ramp(inward,.03,.135)
      const extension=clamp(.9*Math.sqrt(Math.max(0,lift*(2-lift)))-.08)
      cue=lerp(cue,extension*close,progressive)
    }
    let depth=lerp(measured,.714,cue)
    if(occluded){
      const straight=motion*close*clamp(.75*optical+.35)*clamp(.30*optical+.85*ramp(lift,.065,.23)+.36*folding)
      depth=lerp(restZ,.715,straight)
      if(prev&&straight<.22&&optical<.24)depth=lerp(prev.depth,restZ,.44)
    }
    // For a low straight, the forearm foreshortens before the upper arm.
    // Use the downward optical path to reject a simple dip of the torso.
    const lower=a.elbow?a.lower/low:1
    const lowReach=lowerTarget*motion*ramp(1-lower,.14,.47)
    if(inGuard&&lowReach>.1&&inward>.18)depth=Math.max(depth,lerp(restZ,.712,lowReach))
    const turn=this.body.yaw*side
    const reach=occluded||a.hidden||!prev||a.upper<.04?0:
      frontalReach(a,mid,b.span,aspect,side,turn,motion,prev,dt)
    if(reach>0){
      depth=Math.max(depth,lerp(.245,.714,reach))
      // A feature patch sometimes sticks to the stationary cheek. Trust
      // the observed knuckles more as the arm uncoils.
      wrist.x=lerp(wrist.x,a.end.x,.72*reach)
      wrist.y=lerp(wrist.y,a.end.y,.72*reach)
    }
    if(prev&&(occluded||lowerTarget>.36)&&motion>.48&&depth<prev.depth)
      depth=Math.max(depth,prev.depth-dt*1.18)
    // Avoid projecting the trailing hand onto the striking fist during
    // torso rotation. A real forward depth reading can still override it.
    if(!occluded&&turn<-.09&&a.depth!=null){
      const trailing=ramp(-turn,.09,.22)*(1-ramp(a.depth,.38,.54))
      depth=lerp(depth,Math.min(depth,Math.max(.29,a.depth+.08)),trailing)
    }
    // A wrist reconstructed behind the shoulder while the arm crosses
    // the face is an unreliable depth cue. Don't convert the inversion
    // itself into a forward impulse.
    const inversion=a.depth!=null&&a.depth<.09&&(!occluded||a.elbow?.y>mid.y+.43*b.span)
    const stableAt=inversion&&a.depth<0?t+68:prev?.stableAt||0
    if(prev&&(inversion||stableAt>t&&a.depth<.22))
      depth=Math.min(depth,Math.max(prev.depth,.32))
    depth=clamp(depth+(scale-1)*.32*Math.max(0,depth-restZ),-.16,.714)
    const project=(point,z)=>{
      const factor=unit*clamp(1-ringPerspective*z-.44*dolly,.62,1.16)
      return [chest[0]+(point.x-mid.x)*aspect*factor,chest[1]+(mid.y-point.y)*factor,shoulder[2]+z]
    }
    // A visible palm can still guide the glove across the screen. Its
    // 2D size alone cannot justify a thrust when the pose wrist is lost.
    if(a.hidden&&prev)depth=prev.fist[2]-shoulder[2]
    const goal=project(wrist,depth)
    // A foreshortened guard can make the whole projected upper arm
    // longer than the avatar's actual humerus. Place the wrist relative
    // to that shorter upper arm instead of dragging the glove down.
    if(a.elbow&&inGuard&&!occluded&&a.elbow.y>wrist.y){
      const k=ramp(rest,.26,.35)*ramp((a.elbow.y-wrist.y)/b.span,.28,.67)*
        (1-ramp(depth,.31,.60))*clamp(1-.326/(up*.42),0,.22)
      goal[0]-=(goal[0]-chest[0])*k
      goal[1]+=(a.elbow.y-mid.y)*unit*k
    }
    goal[1]+=.038*ramp(depth,.3,.6)
    if(occluded&&prev&&motion<.18&&optical<.24){
      goal[0]=lerp(prev.fist[0],goal[0],.18)
      goal[1]=lerp(prev.fist[1],goal[1],.18)
    }
    // When the 3D chain is reliable, preserve the measured elbow angle
    // on the two fixed avatar segments. A frontal punch can collapse the
    // depth estimate and shorten both bones; then prefer image evidence.
    const u=b['humerus'+i],f=b['forearm'+i]
    let plane=0
    if(!occluded&&a.bend!=null&&u>.14&&f>.14){
      const drift=Math.max(Math.abs(a.humerus/u-1),Math.abs(a.forearm/f-1))
      plane=(1-ramp(drift,.067,.185))*ramp(Math.min(vis(a.wrist),vis(a.elbow)),.39,.86)
      const trust=plane*ramp(a.depth,.11,.26)
      const radius=bendRadius(a.bend)
      const d=delta(goal,shoulder)
      // A more open estimate cannot add forward motion to a guard.
      const k=d>.08?trust*(clamp(radius/d,.47,1)-1):0
      for(let j=0;j<3;j++)goal[j]+=(goal[j]-shoulder[j])*k
    }
    const projected=a.elbow?project(a.elbow,depth*.48):prev?.elbow||plus(shoulder,[.06*side,-.25,.11],1)
    // Losing the wrist need not invalidate the upper arm. When the
    // elbow itself vanishes, keep its last pole rather than repeatedly
    // bending it towards the neutral pose on every hidden frame.
    if(a.hidden&&a.axis&&u>.14)plane=1-ramp(Math.abs(a.humerus/u-1),.067,.185)
    let pole=plane?smooth(projected,measuredElbow(shoulder,a.axis),plane):projected
    if(prev&&!a.elbow){pole=prev.pole;plane=1}
    const old=prev
    const speed=old?delta(goal,old.fist)/dt:0
    const alpha=1-Math.exp(-dt*(20+clamp(speed*18,0,57)))
    const filtered=smooth(old?.fist,goal,alpha)
    // A bad re-identification cannot teleport a glove across the entire ring.
    const change=old?delta(filtered,old.fist):0
    const capped=change>dt*7.6?smooth(old.fist,filtered,dt*7.6/change):filtered
    const sensor=a.bend==null?null:Math.acos(-a.bend)
    const target=limitBend(prev,shoulder,capped,dt,plane,sensor)
    // A boxer can rotate a hook about a nearly fixed fist. The pole
    // must respond to the moving elbow even while the glove stays put.
    const elbowSpeed=old&&plane&&a.elbow?delta(pole,old.pole)/dt:0
    const elbowAlpha=old?.missingElbow?1-Math.exp(-dt*19):
      Math.max(alpha,1-Math.exp(-dt*(20+clamp(elbowSpeed*18,0,57))))
    const arm=solveArm(shoulder,target,smooth(prev?.elbow,pole,elbowAlpha),side,plane)
    const peak=reach>.2?Math.max(reach,prev?.peak||0):0
    this.history[i]={time:t,depth,reach,peak,stableAt,pole,elbow:arm.elbow,fist:arm.fist,
      sensor,support,flex:flex(delta(shoulder,arm.fist)),anchor:a.anchor,slot:a.slot,missingElbow:!a.elbow}
    this.arms[i]=arm
  }
  draw(ctx,zoom,now,english){
    if(!this.enabled)return
    const map=i=>[320+(this.points[i].x-.5)*640*zoom,180+(this.points[i].y-.5)*360*zoom]
    ctx.save();ctx.lineWidth=4;ctx.lineCap='round'
    if(this.fresh(now)){
      for(const [a,b] of [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28]]){
        if(!valid(this.points[a])||!valid(this.points[b]))continue
        ctx.strokeStyle='#72eaffaa';ctx.beginPath();ctx.moveTo(...map(a));ctx.lineTo(...map(b));ctx.stroke()
      }
      for(const i of [0,15,16])if(valid(this.points[i])){
        ctx.strokeStyle=i&&this.arms[i-15]?'#6affa9':'#ffce3f';ctx.beginPath();ctx.arc(...map(i),i?15:8,0,Math.PI*2);ctx.stroke()
      }
    }
    if(this.fresh(now))this.arms.forEach((a,i)=>{
      const x=18+i*484,y=330
      const extension=a?ramp(a.fist[2]-shoulderAt(this.body,i?1:-1)[2],.18,.68):0
      ctx.fillStyle='#0a1021c9';ctx.fillRect(x-7,y-8,134,24)
      ctx.fillStyle='#577282';ctx.fillRect(x,y,120,7)
      ctx.fillStyle=extension>.80?'#ffca3e':'#64ffda'
      ctx.fillRect(x+(i?120*(1-extension):0),y,120*extension,7)
    })
    ctx.fillStyle='#0a1021dd';ctx.fillRect(8,8,205,32)
    ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.textAlign='left';ctx.textBaseline='middle'
    const missing=this.arms.filter(a=>!a).length
    const label=missing?(english?'Show both gloves':'Mostrá los dos puños'):(english?'Boxing':'Boxeo')
    ctx.fillText(this.fresh(now)?'3D   /   '+label:english?'Face the camera':'Volvé al centro',18,24)
    ctx.restore()
  }
}
