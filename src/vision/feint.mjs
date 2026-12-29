import {shoulderAt} from './arm.mjs'

// A short high threat can draw a cover. It has no hit volume, no points,
// and cannot cancel a committed attack, a count or the referee's break.
export class Feint {
  constructor(){
    this.last=-Infinity
    this.response=-Infinity
    this.readAt=Infinity
    this.cancelled=false
    this.tracked=false
    this.probe=null
    this.repeats=0
  }
  begin(f,tracked=false){
    const p=f.player,d=f.duel
    const elapsed=f.frame-this.last
    if(f.state!=='fight'||elapsed<39||p.stamina<8||d.clinch?.busy||
       !(p.action==='idle'||p.action==='guard'))return false
    this.repeats=elapsed<139?Math.min(3,this.repeats+1):0
    this.last=f.frame
    this.probe=null
    this.cancelled=false
    this.tracked=tracked
    this.readAt=f.frame+Math.max(3,d.delay-(tracked?6:0))
    this.response=-Infinity
    p.stamina-=3
    return true
  }
  cancel(f){
    // A button can be released into a defence before a threat is
    // visible. Keep its cost and cooldown, but discard the pending read.
    // A camera feint has already completed the out-and-back motion.
    if(this.tracked||this.readAt===Infinity||f.frame-this.last>=4)return false
    this.readAt=Infinity
    this.cancelled=true
    return true
  }
  react(f){
    if(f.frame<this.readAt)return
    this.readAt=Infinity
    const e=f.enemy,d=f.duel
    // Never read a button in advance. Once the rival is committed he
    // must finish. A patient opponent recognizes repeated empty jabs.
    if(e.action!=='idle'||f.open||d.clinch?.busy||d.exchange?.brace||
       e.stamina<12||f.player.action==='stun'||this.repeats>=2||
       this.repeats&&d.level>.4)return
    if(this.repeats&&d.style===1)return
    this.response=f.frame
    e.high=true
    const hold=21-Math.round(d.level*8)-4*this.repeats
    d.guardUntil=Math.max(d.guardUntil,f.frame+hold)
    d.next=Math.max(d.next,f.frame+hold)
    e.duration=Math.max(e.duration,e.t+hold)
  }
  // Use the raw lead fist relative to its chest, before any contact
  // correction. Only a short out-and-back counts, never a held arm,
  // a full strike, a dropped hand or movement towards the camera.
  track(f,frame,busy){
    const r=f.ring,p=r.raw
    if(busy||f.player.action!=='idle'||r.hands.some(h=>h.touch||h.lock)||
       !p?.arms[0]||!p.arms[1]||!frame[0]||frame[0]>115){
      this.probe=null
      return
    }
    if(this.sample===frame)return
    this.sample=frame
    const i=f.opts.southpaw?1:0,side=i?1:-1
    const lead=p.arms[i].fist,other=p.arms[1-i].fist
    const z=lead[2]-p.chest[2],y=lead[1]-p.chest[1],x=lead[0]-p.chest[0]
    if(z>.385||z<.065||y<-.018||y>.327||Math.abs(x)>.316||
       other[1]<p.chest[1]-.05||other[2]-p.chest[2]>.345){
      this.probe=null
      return
    }
    // The wrist is read against the target line, the elbow against the
    // turning shoulder. Their mean is less sensitive to a noisy wrist.
    const elbow=p.arms[i].elbow,fore=lead[2]-elbow[2]
    const mid=.5*(x+elbow[0]-shoulderAt(p,side)[0])
    const q=this.probe
    if(!q||q.hands!==r.hands||f.frame-q.last>8){
      this.probe=z<.279?{base:z,peak:z,x,y,mid,world:lead[2],fore,hands:r.hands,
        other:other[2]-p.chest[2],last:f.frame,start:0}:null
      return
    }
    q.last=f.frame
    if(!q.start&&z<q.base+.034){
      q.base+=.25*(z-q.base)
      q.world+=.25*(lead[2]-q.world)
      q.fore+=.25*(fore-q.fore)
      q.mid+=.25*(mid-q.mid)
      q.x+=.25*(x-q.x)
      q.y+=.25*(y-q.y)
      q.peak=q.base
      q.other=other[2]-p.chest[2]
      return
    }
    q.start||=f.frame
    if(z>q.peak){
      q.peak=z
      q.tip=lead[2]
      // A retreat of the chest alone can lengthen relative reach. A
      // guard lift with a shoulder turn can also advance the estimated
      // glove and elbow together. For a rising hand require some reach
      // past the elbow or an inward line towards the opponent.
      const rise=y-q.y,inward=side*(q.mid-mid)
      // A late depth correction can arrive after the hand starts coming
      // down. Keep the lift through that correction and weight depth
      // less than lateral alignment, which the sensor resolves better.
      q.lifted||=rise>.037
      const extension=Math.hypot(Math.max(0,inward),.4*Math.max(0,fore-q.fore))
      const lift=q.lifted&&extension<.023
      const across=Math.hypot(x-q.x,rise)>1.12*(z-q.base)
      q.threat=!lift&&!across&&q.tip-q.world>=.048
    }
    const age=f.frame-q.start
    if(age>19||Math.abs(other[2]-p.chest[2]-q.other)>.059||q.peak-q.base>.176){
      this.probe=null
      return
    }
    if(q.peak-z>.039){
      this.probe=null
      if(q.threat&&q.tip-lead[2]>=.017&&q.peak-q.base>=.084&&age>=3)this.begin(f,true)
    }
  }
}
