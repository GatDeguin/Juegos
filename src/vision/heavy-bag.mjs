import {packPose,Ring} from './ring.mjs'

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const anchor=[0,2.64,.825], length=1.22
// Each bit of a pad number specifies the leading hand and the target level.
const sequence=[0,1,2,3,0,3,1,2,1,0,3,2,0,2,1,3]
export const padHeight=[.235,-.204]

export class HeavyBag{
  constructor(drill=false){
    this.drill=drill
    this.elapsed=0;this.limit=drill?60*60:Infinity
    this.offset=[0,0];this.velocity=[0,0];this.twist=0;this.spin=0
    this.frame=0;this.chain=0;this.best=0;this.correct=0;this.score=0
    this.high=0;this.low=0;this.peak=0;this.power=0
    this.started=false;this.last=null;this.lastSuccess=-Infinity;this.impact=null
    this.punches=[null,null]
  }
  get goal(){return sequence[this.correct%sequence.length]}
  get anchor(){return anchor}
  get direction(){
    const x=this.offset[0]/length,z=this.offset[1]/length
    return [x,-Math.sqrt(1-x*x-z*z),z]
  }
  point(height){
    const dir=this.direction
    return anchor.map((v,k)=>v+dir[k]*(length-height))
  }
  shape(){
    return {bag:true,bottom:this.point(-.426),top:this.point(.426),center:this.point(0)}
  }
  advance(){
    // Damped pendulum and torsion, integrated on the same 60 Hz clock as combat.
    for(let i=0;i<2;i++){
      let x=this.offset[i],v=this.velocity[i]
      v-=(9.81/length*x+1.54*v+58*x*x*x)/60
      x+=v/60
      if(Math.abs(x)>.255){x=clamp(x,-.255,.255);v*=-.18}
      this.offset[i]=x;this.velocity[i]=v
    }
    this.spin-=(4.7*this.twist+2.33*this.spin)/60
    this.twist+=this.spin/60
    this.frame++
    if(this.started)this.elapsed++
    if(this.frame-this.lastSuccess>150)this.chain=0
    this.power*=.968
  }
  hit(h){
    const center=this.point(0),d=h.point.map((v,i)=>v-center[i])
    const axis=this.direction
    const height=-d.reduce((sum,v,i)=>sum+v*axis[i],0)
    const high=height>0,side=h.side,level=high?0:1
    const code=level*2+(side>0?1:0)
    const wanted=this.goal
    // Undo the swing and twist to measure distance on the leather, so a
    // graze at the right height but between two printed targets misses.
    const tilt=(height+d[1])/(1-axis[1])
    const localX=d[0]+axis[0]*tilt,localZ=-(d[2]+axis[2]*tilt)
    const angle=Math.atan2(localX,localZ)-this.twist
    const nearest=Math.atan2(Math.sin(angle*3),Math.cos(angle*3))/3
    const onTarget=Math.hypot(height-padHeight[level],.196*nearest)<.146
    const correct=!this.drill||code===wanted&&onTarget
    const force=h.power*(1-height/length)
    const dx=(h.direction[0]*.68-h.normal[0]*.32)*force
    const dz=(h.direction[2]*.68-h.normal[2]*.32)*force
    this.velocity[0]=clamp(this.velocity[0]+dx*.31,-.92,.92)
    this.velocity[1]=clamp(this.velocity[1]+dz*.265,-.88,.88)
    this.spin=clamp(this.spin+(d[0]*dz-d[2]*dx)*2.9,-1.75,1.75)
    this.impact={frame:this.frame,point:h.point,power:h.power,height,correct}
    this.power=Math.round(h.power/1.55*100)
    this.peak=Math.max(this.peak,this.power)
    if(high)this.high++
    else this.low++
    if(correct){
      this.correct++;this.chain++;this.best=Math.max(this.best,this.chain)
      this.lastSuccess=this.frame
      this.score+=10+Math.min(10,this.chain-1)
    }else this.chain=0
    return {...h,high,zone:high?'head':'body',correct,onTarget,wrongHand:side!==(wanted%2?1:-1),frame:this.frame}
  }
  // Keyboard, touch, circles and gamepad move a virtual fist through the
  // same sweep as a tracked fist. A bag on the backswing can be out of reach.
  controls(press){
    const arms=[-1,1].map((side,i)=>{
      const high=!!(press&(1<<i)),low=!!(press&(4<<i))
      if((high||low)&&!this.punches[i])this.punches[i]={age:0,low}
      const punch=this.punches[i]
      const n=punch?++punch.age:0
      const t=n<10?n/9:Math.max(0,1-(n-9)/10)
      if(n>=19)this.punches[i]=null
      const y=punch?.low?1.21:1.66
      return {
        elbow:lerp([side*.212,1.245,.047],[side*.155,y-.083,.31],t),
        fist:lerp([side*.147,1.555,.169],[side*.038,y,.69],t)
      }
    })
    return packPose({head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,-.09],yaw:0,arms},1000/60)
  }
  tick(f,press,sample){
    if(!f.ring||this.camera!==!!sample){
      f.ring=new Ring()
      this.punches=[null,null];this.camera=!!sample
    }
    this.advance()
    const {attacks}=f.ring.update(f,sample||this.controls(press))
    for(const attack of attacks){
      this.started=true;f.stats.thrown++
      f.player.side=attack.side
      f.emit('swing','player')
      if(attack.miss){
        this.chain=0
        this.last={...attack,frame:this.frame}
        continue
      }
      const hit=this.last=this.hit(attack)
      f.ring.notice={...hit,frame:f.frame}
      f.player.high=hit.high;f.player.points=this.score
      f.stats.landed++
      f.emit('land','player',this.power)
      if(this.drill&&hit.correct&&this.chain%5===0)f.emit('flow','player',this.chain)
    }
    if(this.drill){
      f.left=this.limit-this.elapsed
      if(f.left<=0){f.emit('bell','player');f.end('draw','TIME')}
    }
  }
}
