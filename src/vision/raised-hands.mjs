// Camera menu action for FILO and BRAVA. Use capture timestamps. Seeing
// the same posture on multiple display frames must not advance a hold.
const tracked=p=>p&&(p.v??p.visibility??1)>.46&&p.x>0&&p.x<1&&p.y>0&&p.y<1
export class RaisedHands{
  constructor(){this.reset()}
  reset(){
    this.latched=false;this.action=null;this.at=this.good=-Infinity
    this.hold=0;this.count=0;this.progress=0
  }
  feed(p,at,action,received=at){
    if(!Number.isFinite(at)||at<=this.at)return false
    this.at=at
    if(this.action!==action||at-this.good>210){
      this.progress=this.hold=this.count=0
      this.action=action
    }
    const a=p?.[11],b=p?.[12]
    if(received-at>205||!tracked(a)||!tracked(b))return false
    const span=Math.hypot(a.x-b.x,a.y-b.y)
    if(span<.055||span>.82)return false
    const arm=(w,s)=>tracked(w)?(s.y-w.y)/span:null
    const l=arm(p[15],a),r=arm(p[16],b)
    // A release must be observed. Losing a wrist above the frame or
    // landing on a new screen with the brake held isn't a second press.
    if((l!=null&&l<.025)||(r!=null&&r<.025)){
      this.latched=false;this.progress=this.hold=this.count=0
      return false
    }
    if(l==null||r==null||this.latched)return false
    if(Math.min(l,r)<(this.count?.155:.245)){
      this.progress=this.hold=this.count=0
      return false
    }
    if(!action){this.latched=true;return false}
    if(this.count)this.hold+=Math.min(110,at-this.good)
    this.good=at;this.count++
    this.progress=Math.min(1,this.hold/490)
    if(this.progress<1||this.count<6)return false
    this.latched=true
    return true
  }
}
