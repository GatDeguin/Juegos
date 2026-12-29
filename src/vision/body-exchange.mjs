// Times are simulation ticks. Keep the reflex (fast), the decision to
// escape (delayed) and the player's input buffer on the same fight clock.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
const ease=x=>clamp(x)**2*(3-2*clamp(x))

export class BodyExchange{
  constructor(){
    this.expectHigh=0
    this.expectSide=0
    this.lastLow=-Infinity
    this.brace=null
    this.release=null
    this.reactions=[]
    this.queued=0
  }
  // A fighter can only learn a change of level once it has been seen.
  observe(read){
    if(read.level<0){
      this.lastLow=read.at
      this.expectHigh*=.86
    }else if(read.level>0&&read.at-this.lastLow<=52){
      this.expectHigh+=.49*(1-this.expectHigh)
      this.expectSide=.42*this.expectSide+.58*read.side
      this.lastLow=-Infinity
    }else this.expectHigh*=.92
  }
  // Space left in the fighting pocket, measured from the planted feet.
  // Do not choose a sidestep into the boundary or back out indefinitely.
  lane(d,preferred){
    const x=(d.steps[0].x+d.steps[1].x)*.5
    if(Math.abs(x)>.108)return -Math.sign(x)
    const line=d.read?.lane||0
    if(Math.abs(line-x)>.094)return Math.sign(x-line)
    return preferred
  }
  steer(d,f){
    const x=d.stepX.x
    const tight=d.stepZ.x>.054&&d.targetZ>.06
    const edge=Math.abs(x)>.139&&x*d.targetX>0&&Math.abs(d.targetX)>.165
    if(!tight&&!edge)return
    const way=this.lane(d,-Math.sign(x||d.lead))
    d.targetX=clamp(x*.48+way*.121,-.192,.192)
    d.targetZ=f.enemy.stamina<30?.047:.008
    d.evade=way*(d.style===0?.084:.055)
    d.escapeUntil=f.frame+15
    d.committedUntil=f.frame+19
  }
  // In classic control the rising elbow can expose the ribs before the
  // incoming glove is launched. Camera play always uses swept geometry.
  exposed(f){
    const e=f.enemy,left=e.duration-e.t
    return !f.player.high&&e.high&&e.action==='wind'&&left>14&&left<=24&&
      e.side===f.player.side&&e.stamina>0
  }
  open(f){
    const b=this.brace
    return !!b&&f.frame>=b.start+5&&f.frame<b.until
  }
  buffer(f,keys,edge){
    const p=f.player
    // Only one fresh high punch, cancelled by defence, special or low.
    const cancel=16|32|64|128|256
    if(p.action!=='recover'||keys&cancel||edge&12||!this.open(f))this.queued=0
    else if(!p.high&&edge&3&&!this.queued)this.queued=(edge&3)|(keys&(3584|4096))
    if(!this.queued||p.t+1<p.duration)return 0
    const mask=this.queued
    this.queued=0
    return mask
  }
  absorb(d,f,hit){
    if(hit.blocked)return
    if(d.contactMode&&!hit.high){
      // Same chest-local frame as the skin indentation. The rival faces
      // Vega, so the right lower ribs are on the left of the image.
      const [x,y,z]=hit.offset,a=hit.bodyYaw||0
      const lateral=x*Math.cos(a)-z*Math.sin(a)
      hit.region=lateral<-.035&&y<-.083&&y>-.233?'liver':Math.abs(lateral)>.035?'ribs':'center'
      if(hit.contact!=='glance')this.reactions.push({hit,lateral})
    }
    if(hit.contact==='glance')return
    if(hit.high){
      hit.follow=this.open(f)
      if(this.brace){
        const posture=this.pose(f.frame)
        this.release={...posture,start:f.frame}
      }
      this.brace=null
      this.queued=0
      return
    }
    const side=Math.abs(hit.offset[0])>.019?Math.sign(hit.offset[0]):hit.side
    const fatigue=clamp(1-f.enemy.stamina/100)
    const strength=hit.weight=clamp(hit.force*(.4+.6*hit.square),0,1.46)
    hit.flank=side
    if(hit.square<.52||strength<.47)return
    const anticipation=d.adaptive?this.expectHigh*(.54+.46*d.level):0
    const duration=Math.round(clamp(19+17*strength+10*fatigue-4*d.level-16*anticipation,14,48))
    const way=this.lane(d,anticipation>.22&&Math.abs(this.expectSide)>.27?-Math.sign(this.expectSide):-side)
    this.release=null
    this.brace={side,way,strength,start:f.frame,until:f.frame+duration,
      readAt:f.frame+d.delay,anticipation}
    d.evade=0
    d.targetX=d.stepX.x
    d.targetZ=clamp(d.stepZ.x+.027*strength,-.041,.051)
    d.next=f.frame+duration+5
    if(d.adaptive)f.queue=[]
  }
  tick(d,f){
    while(this.reactions.length&&f.frame-this.reactions[0].hit.frame>=24)this.reactions.shift()
    this.expectHigh*=.9987
    if(this.release&&f.frame-this.release.start>=9)this.release=null
    const b=this.brace
    if(!b)return
    if(f.frame>=b.until){
      this.brace=null
      return
    }
    d.next=Math.max(d.next,b.until+3)
    if(!d.adaptive||f.frame!==b.readAt)return
    const tired=1-f.enemy.stamina/100
    const mobile=clamp(1-tired*.68-.33*b.strength)
    const pivot=b.anticipation>.22||d.stepZ.x>.039||d.pressure>.77||d.style===0
    const travel=mobile*(pivot?.141:.057)
    d.targetX=clamp(d.stepX.x+b.way*travel,-.197,.197)
    d.targetZ=pivot?.026:clamp(.028+.025*mobile,0,.058)
    d.committedUntil=b.until+7
    d.escapeUntil=b.until+6
    d.evade=b.way*mobile*(.022+.098*b.anticipation)
    d.guardUntil=b.until+9
  }
  // Only the displayed joint angles change here. A second punch can
  // interrupt the guard without popping the previous rib turn to zero.
  recoil(p,frame){
    if(!this.reactions.length)return p
    let fold=0,turn=0,roll=0
    for(const {hit,lateral} of this.reactions){
      const age=frame-hit.frame,low=hit.region==='liver'
      const k=hit.weight,side=clamp(lateral/.085,-1,1)
      const twist=k*ease(age/3.6)*(1-ease((age-4)/10))
      const tuck=k*ease((age-1.4)/(low?6:4))*(1-ease((age-8)/(low?16:9)))
      turn+=(.122*side+.052*hit.reaction[0])*twist
      fold+=(low?.126:hit.region==='ribs'?.036:.069)*tuck
      roll-=side*(low?.13:.054)*tuck
    }
    const face=p.face.slice()
    face[0]+=.64*clamp(fold,0,.17)
    face[2]+=clamp(roll,-.16,.16)
    return {...p,face,fold:p.fold+clamp(fold,0,.17),yaw:p.yaw+clamp(turn,-.17,.17)}
  }
  // The near elbow clamps to the struck side, the other glove stays
  // closer to the cheek. Begin recovering before the window closes.
  pose(frame){
    const b=this.brace
    // Let the pelvis unwind under a follow-up. The opportunity has
    // already ended, but the spine cannot straighten in one frame.
    if(!b){
      const r=this.release
      if(!r)return null
      const fade=1-ease((frame-r.start)/9)
      return {side:r.side,tuck:r.tuck*fade,turn:r.turn*fade,sag:r.sag*fade,releasing:true}
    }
    const age=frame-b.start
    const amount=ease(age/5)*ease((b.until+1-frame)/7)
    const tuck=amount*(.45+.55*clamp(b.strength))
    return {side:b.side,tuck,turn:b.way*amount*ease((frame-b.readAt)/10)*(.045+.15*b.anticipation),
      sag:tuck*(.96-.73*b.anticipation)}
  }
}
