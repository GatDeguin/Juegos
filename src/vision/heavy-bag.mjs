import {packPose,Ring,consumePose} from './ring.mjs'
import {BagMechanics} from './bag-mechanics.mjs'
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
// Each bit of a pad number specifies the leading hand and the target level.
const sequence=[0,1,2,3,0,3,1,2,1,0,3,2,0,2,1,3]
export const padHeight=[.235,-.204]

// Printed target on the foam torso. Use the same angular anchor and
// radius for drawing and scoring after the mannequin twists.
const ribs={angle:-.5,height:-.187,radius:.071}
export class HeavyBag extends BagMechanics{
  constructor(drill=false,kg=40,dummy=false){
    super(drill||dummy?40:kg)
    if(dummy)this.trainer()
    this.contactCounts=[0,0,0,0]
    // Fixed-size local heat map. Never retain input frames to show a round.
    this.mapBins=[new Uint32Array(13*24),new Uint32Array(13*24)]
    this.drill=drill
    this.elapsed=0;this.limit=drill?60*60:Infinity
    this.frame=0;this.chain=0;this.best=0;this.correct=0;this.score=0
    this.high=0;this.low=0;this.peak=0;this.power=0
    this.started=false;this.last=null;this.lastSuccess=-Infinity;this.impact=null
    this.punches=[null,null]
  }
  capture(sample,time){return consumePose(this,sample,time)}
  get ribTarget(){return this.dummy&&this.guide?.liver?ribs:null}
  get goal(){return sequence[this.correct%sequence.length]}
  advance(){
    this.simulate()
    this.frame++
    if(this.started)this.elapsed++
    if(this.frame-this.lastSuccess>150)this.chain=0
    this.power*=.968
  }
  mark(side,x,height){
    const u=Math.max(0,Math.min(12,Math.round(6+25*x)))
    const v=Math.max(0,Math.min(23,Math.floor(12-height*22)))
    this.mapBins[side>0?1:0][u+v*13]++
  }
  hit(h){
    const center=this.point(0),d=h.point.map((v,i)=>v-center[i])
    const axis=this.direction
    const height=-d.reduce((sum,v,i)=>sum+v*axis[i],0)
    const high=this.dummy?h.zone==='head':height>0,side=h.side,level=high?0:1
    const code=level*2+(side>0?1:0)
    this.contactCounts[code]++
    const wanted=this.goal
    // Undo the swing and twist to measure distance on the leather, so a
    // graze at the right height but between two printed targets misses.
    const tilt=(height+d[1])/(1-axis[1])
    const localX=d[0]+axis[0]*tilt,localZ=-(d[2]+axis[2]*tilt)
    const angle=Math.atan2(localX,localZ)-this.twist
    const nearest=Math.atan2(Math.sin(angle*3),Math.cos(angle*3))/3
    this.mark(side,this.dummy?localX:.196*Math.sin(angle),height)
    const target=this.ribTarget
    const onTarget=target?!high&&Math.hypot(height-target.height,.161*Math.atan2(Math.sin(angle-target.angle),Math.cos(angle-target.angle)))<=target.radius:
      Math.hypot(height-padHeight[level],.196*nearest)<.146
    const correct=target?onTarget&&side<0&&h.technique===8192:!this.drill||code===wanted&&onTarget
    this.impact=this.strike(h,d,height,angle,correct)
    this.power=Math.round(this.impact.power/1.55*100)
    this.peak=Math.max(this.peak,this.power)
    if(high)this.high++
    else this.low++
    if(!this.circuit){
      if(correct){
        this.correct++;this.chain++;this.best=Math.max(this.best,this.chain)
        this.lastSuccess=this.frame
        this.score+=10+Math.min(10,this.chain-1)
      }else this.chain=0
    }
    return {...h,high,zone:high?'head':'body',correct,onTarget,wrongHand:side!==(wanted%2?1:-1),frame:this.frame}
  }
  // Keyboard, touch, circles and gamepad move a virtual fist through the
  // same sweep as a tracked fist. A bag on the backswing can be out of reach.
  controls(press){
    let turn=0,lean=0,dip=0
    const arms=[-1,1].map((side,i)=>{
      const high=!!(press&(1<<i)),low=!!(press&(4<<i))
      if((high||low)&&!this.punches[i])this.punches[i]={age:0,low,star:!!(press&256),
        technique:press&8192?8192:press&4096?4096:press&1536}
      const punch=this.punches[i]
      const n=punch?++punch.age:0
      const rise=punch?.star?Math.max(0,(n-3)/7):n/9
      const u=punch?.star?n<11?rise:Math.max(0,1-(n-10)/13):n<10?rise:Math.max(0,1-(n-9)/10)
      const t=u*u*(3-2*u),arc=t*(1-t)*4
      turn+=side*t*.24;lean+=t*.05
      if(punch?.low)dip+=t*.073
      if(n>=(punch?.star?23:19))this.punches[i]=null
      const y=punch?.low?1.21:1.66
      const elbow=lerp([side*.212,1.245,.047],[side*.13,y-.075,.32],t)
      const fist=lerp([side*.147,1.555,.169],[side*.041,y,.70],t)
      const kind=punch?.technique
      // Early load, then cut across the bag or drive up from underneath.
      // The sweep still determines contact, height, velocity and missed blows.
      const load=6.75*t*(1-t)**2
      const width=kind===512?.173:kind===4096?.082:kind===8192?.116:0
      const lift=kind===4096?.158:kind===1024?-.213:kind===8192?-.183:0
      fist[0]+=side*load*width
      fist[1]+=lift?lift*load:(punch?.low?-.068:.035)*arc
      elbow[0]+=side*(.048*arc+.62*load*width)
      elbow[1]+=load*(kind===512?.126:.64*lift)
      if(punch?.star){
        // A short load into the rear hip, then the same rising arc used by
        // a tracked uppercut. The sweep still has to meet the actual bag.
        const coil=Math.sin(Math.PI*Math.min(1,n/8))
        dip+=.078*coil;turn+=side*(.088*t-.12*coil)
        fist[1]-=.081*coil;fist[2]+=.044*t-.048*coil
        elbow[1]-=.092*coil
      }
      return {elbow,fist}
    })
    return packPose({head:[turn*.13,1.68-dip,lean],chest:[turn*.1,1.47-dip,-.05+lean],hip:[0,1-dip*.6,-.09],yaw:turn,arms},1000/60)
  }
  tick(f,press,sample){
    if(!f.ring||this.camera!==!!sample){
      f.ring=new Ring()
      this.punches=[null,null];this.camera=!!sample
    }
    this.advance()
    const free=!this.drill&&!this.guide&&!this.circuit&&!this.dummy
    if(!sample&&free&&press&256)press=256|1024|(f.opts.southpaw?1:2)
    else press&=~256
    const {attacks}=f.ring.update(f,sample||this.controls(press))
    for(const attack of attacks){
      // Only virtual punches carry an explicit technique. Camera samples
      // keep the gesture classifier's own result without reinterpretation.
      if(!sample)attack.technique=this.punches[attack.side>0?1:0]?.technique??attack.technique
      this.started=true;f.stats.thrown++
      f.player.side=attack.side
      f.player.technique=attack.technique
      f.emit('swing','player')
      if(attack.miss){
        this.chain=0
        this.last={...attack,frame:this.frame}
        continue
      }
      const star=free&&(sample?attack.technique===1024&&attack.point[1]>1.42:
        this.punches[attack.side>0?1:0]?.star)
      if(star){f.stats.specials++;f.emit('special','player')}
      const hit=this.last=this.hit(attack)
      if(star)hit.star=true
      const touch=f.ring.hands[attack.side>0?1:0].touch
      if(touch)touch.bagContact=this.impact
      f.ring.notice={...hit,frame:f.frame}
      f.player.high=hit.high;f.player.points=this.score
      f.stats.landed++
      f.emit('land','player',this.power,this.impact)
      if(this.drill&&hit.correct&&this.chain%5===0)f.emit('flow','player',this.chain)
    }
    if(this.drill){
      f.left=this.limit-this.elapsed
      if(f.left<=0){f.emit('bell','player');f.end('draw','TIME')}
    }
  }
}
