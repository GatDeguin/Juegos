// Local combat coordinates keep camera calibration stable. In that frame
// the canvas moves under BOTH boxers. x/z are in rendered ring units.
// The rear ropes are at -3.40. Leave room for a fall behind the rear boot.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const metres=1.58
export class RingTravel{
  constructor(){
    this.x=this.z=this.vx=this.vz=this.goalX=this.goalZ=0
    this.steps=[-1,1].map(side=>({side,x:-side*.157,z:-.127+side*.145,lift:0}))
    this.next=0
  }
  get ropes(){return this.z>1.85}
  press(hit,incoming=false){
    if(hit.blocked||hit.contact==='glance')return
    const energy=clamp(hit.weight||hit.force,.1,1.42)
    const shift=incoming?-.31:.26
    this.goalZ=clamp(this.goalZ+shift*energy*(hit.high?1:1.38),-.67,2.24)
  }
  // Anticipation is based on delayed observation and completed exchanges.
  // A boxer pressed to the ropes must pivot before taking another step back.
  decide(d,f){
    if(!d.adaptive||f.frame<this.next||f.enemy.action!=='idle')return
    const crowded=d.pressure>.48||d.read?.forward>.075
    const pressure=crowded||f.enemy.stamina<34
    const wing=Math.abs(this.x)>.82?Math.sign(this.x):d.exchange.lane(d,-d.lead)
    if(this.ropes){
      this.goalX=clamp(this.x-wing*.58,-1.22,1.22)
      this.goalZ=1.24
      d.targetX=wing*.152
      d.targetZ=-.022
      d.evade=wing*.068
      d.escapeUntil=f.frame+17
      d.committedUntil=f.frame+28
      d.guardUntil=f.frame+20
      d.next=f.frame+29
      this.next=f.frame+85
    }else{
      this.goalX=clamp(this.goalX-wing*(crowded?.36:.17),-1.22,1.22)
      const step=pressure?.18:this.z>.45?-.31:d.style===2?-.13:-.047
      this.goalZ=clamp(this.goalZ+step,-.67,2.24)
      this.next=f.frame+64
    }
  }
  tick(d,f){
    const still=!d.adaptive
    if(still)return
    this.decide(d,f)
    const speed=f.enemy.stamina<26?.009:.014
    this.vx+=.19*(clamp((this.goalX-this.x)*.068,-speed,speed)-this.vx)
    this.vz+=.19*(clamp((this.goalZ-this.z)*.066,-speed,speed)-this.vz)
    this.x+=this.vx;this.z+=this.vz
    for(const feet of [d.steps,this.steps])for(const foot of feet){
      foot.x+=this.vx/metres
      foot.z-=this.vz/metres
    }
    // The player's hips are measured in camera mode. Only infer the
    // unobserved steps, never change where a captured punch lands.
    const hip=f.ring?.player?.hip
    const x=clamp(hip?.[0]||0,-.15,.15),z=clamp(hip?.[2]??-.127,-.22,.02)
    if(!this.stride){
      let best=.065
      for(const foot of this.steps){
        const dx=x-foot.side*.157-foot.x,dz=z+foot.side*.145-foot.z
        const score=Math.hypot(dx,dz)
        if(score>best){
          this.stride={foot,x:foot.x,z:foot.z,dx,dz,t:0}
          best=score
        }
      }
    }
    const a=this.stride
    if(!a)return
    const t=++a.t/11,u=t*t*(3-2*t)
    a.foot.x=a.x+u*a.dx;a.foot.z=a.z+u*a.dz
    a.foot.lift=.035*Math.sin(Math.PI*t)
    if(t>=1){a.foot.lift=0;this.stride=null}
  }
}
