import {clamp,mix} from './race.mjs'

// Front-facing camera. MediaPipe 16 = player's right wrist, +Z points away
// from the lens. Measure against hips and shoulders, never the screen centre.
export function framing(p,w,seated=false){
  if(!p)return 'body'
  const visible=i=>{
    const k=p[i]
    return k&&(k.visibility??1)>.42&&k.x>.005&&k.x<.995&&k.y>0&&k.y<1
  }
  if(![11,12,23,24].every(visible))return 'body'
  if(!seated&&(!visible(27)||!visible(28)))return 'feet'
  if(!visible(15)||!visible(16)||Math.abs(p[16].x-p[15].x)<.05)return 'hands'
  if(seated?(p[23].y+p[24].y-p[11].y-p[12].y)*.5<.13:
    (p[27].y+p[28].y-p[11].y-p[12].y)*.5<.24)return 'distance'
  const a=w?.length?w:p
  if(![11,12,15,16,23,24].every(i=>Number.isFinite(a[i]?.z))||
    !Number.isFinite(a[11].x-a[12].x))return 'depth'
  return null
}
export function measures(p,w,seated=false){
  if(framing(p,w,seated))return null
  const m=(i,k='y',a=p)=>(a[i][k]+a[i+1][k])/2
  const shoulder=m(11),hip=m(23),size=seated?(hip-shoulder)*2.2:m(27)-shoulder
  const a=w?.length?w:p
  const width=Math.max(.12,Math.abs(a[11].x-a[12].x))
  return {size,hip,shoulder,l:seated?0:p[27].y,r:seated?0:p[28].y,
    depth:(a[16].z-a[15].z)/width,tilt:(p[16].y-p[15].y)/size,
    lean:(m(11,'z',a)-m(23,'z',a))/width,
    hands:(shoulder-Math.max(p[15].y,p[16].y))/size,
    rest:(Math.min(p[15].y,p[16].y)-hip)/size}
}
const blank=()=>({go:0,brake:0,turn:0,jump:false})
const dead=(x,d,range)=>Math.sign(x)*clamp((Math.abs(x)-d)/range)
export class RiderPose{
  constructor({confirmJump=false,seated=false}={}){this.confirmJump=confirmJump;this.seated=seated;this.reset()}
  reset(){
    this.pump=0
    this.neutral=null;this.observed=null;this.frames=0;this.started=0
    this.out=blank();this.at=-Infinity;this.locked=true;this.ready=0;this.impulse=-Infinity
    this.raisedAt=0;this.raised=false;this.restAt=0;this.pending=0
    this.cal={right:1,left:1,back:.32};this.mode='auto';this.recent=[];this.range=[]
  }
  lose(){
    this.pump=0
    this.out=blank();this.locked=true;this.ready=0;this.observed=null;this.raisedAt=0;this.impulse=-Infinity
    this.restAt=0;this.pending=0;this.recent.length=0;this.range.length=0
    if(!this.neutral)this.frames=0
  }
  learn(key,now=this.at){
    if(!this.neutral||!this.observed||now-this.at>120||
       this.range.length<3||this.at-this.range[0].at<150)return false
    const back=key==='back',axis=back?'lean':'depth',sign=key==='left'?-1:1
    const values=this.range.map(m=>(m[axis]-this.neutral[axis])*sign).sort((a,b)=>a-b)
    if(values[Math.floor(values.length*.25)]<(back?.10:.16))return false
    const median=values[Math.floor(values.length/2)]
    this.cal[key]=back?clamp(median,.16,.8):clamp(median,.38,1.7)
    return true
  }
  feed(m,now){
    if(!m){
      // A wrist or ankle may disappear for one frame during takeoff.
      if(!this.neutral||now-this.at>120)this.lose()
      return
    }
    if(!this.neutral&&(m.hands>.09||m.rest>.035)){this.lose();return}
    const dt=clamp((now-this.at)/1000,.008,.18)
    if(now-this.at>450)this.lose()
    this.at=now
    const prev=this.observed
    this.observed=m
    if(!this.neutral){
      if(!this.frames||Math.abs(prev.hip-m.hip)>.04*m.size){
        this.started=now;this.frames=0;this.samples=[]
      }
      this.frames++
      this.samples.push(m)
      if(now-this.started>=1050&&this.frames>=7){
        const center={}
        for(const k in m){
          const sorted=this.samples.map(f=>f[k]).sort((x,y)=>x-y)
          const q=x=>sorted[Math.floor((sorted.length-1)*x)]
          const span={depth:.34,tilt:.105,lean:.23,hip:.05*m.size,shoulder:.08*m.size}[k]
          if(span&&q(.9)-q(.1)>span){
            this.frames=0;this.started=now
            return
          }
          center[k]=q(.5)
        }
        this.neutral=center
        this.samples=[]
      }
      return
    }
    const b=this.neutral
    if(m.rest>.068||m.hands>.09){this.pending=0;this.pump=0;this.range.length=0}
    if(m.rest>.068){
      this.raisedAt=0;this.raised=false
      if(!this.restAt)this.restAt=now
      this.out=blank()
      return
    }
    this.restAt=0
    if(m.hands>.09){
      if(!this.raisedAt)this.raisedAt=now
      this.out=blank()
      return
    }
    this.raisedAt=0
    if(m.hands<.045)this.raised=false
    this.range.push({at:now,depth:m.depth,lean:m.lean})
    while(now-this.range[0].at>350)this.range.shift()
    const d=m.depth-b.depth,h=m.tilt-b.tilt
    const push=dead(d,.16,Math.max(.2,this.cal[d>0?'right':'left']*.89-.16))
    const roll=dead(h,.056,.15)
    // Weight by intent. A small accidental roll should never reverse a full push.
    const weight=push*push+roll*roll
    const blend=weight?(push**3+roll**3)/weight:0
    let turn=this.mode==='tilt'?roll:this.mode==='depth'?push:blend
    // Limit only the first large deviation from a steady centre. Leave a
    // deliberate countersteer and small corrections responsive.
    if(Math.abs(turn)>.43&&Math.abs(this.out.turn)<.08&&prev&&
       Math.abs(prev.depth-b.depth)<.23&&Math.abs(prev.tilt-b.tilt)<.07)
      turn=Math.sign(turn)*.23
    const down=(m.hip-b.hip)/b.size
    const bend=(m.shoulder-b.shoulder)/b.size
    const lean=m.lean-b.lean
    const lift=Math.min(b.l-m.l,b.r-m.r)/b.size
    const footCorrection=clamp(lift,-.04,.07)*clamp(Math.max(down*25,(-lean-.16)*9))
    const crouch=down<-.06?0:clamp((.66*down+.34*bend+.5*footCorrection+.12*clamp(-lean-.08)-.024)/.075)
    const back=prev?Math.min(lean,prev.lean-b.lean):0
    const braking=clamp((back-.078)/Math.max(.10,this.cal.back-.078))
    const alpha=1-Math.exp(-dt*14)
    const rate=turn===0?24:15+14*clamp(Math.abs(turn-this.out.turn)*1.7)
    this.out.turn=mix(this.out.turn,turn,1-Math.exp(-dt*rate))
    this.out.brake=mix(this.out.brake,braking,1-Math.exp(-dt*19))
    const drive=this.seated?clamp((-lean-.068)/.24):crouch
    this.out.go=mix(this.out.go,braking>.15?0:drive,alpha)
    if(this.seated){
      // Comprimir ambos puños, confirmar y soltar. Un giro de una sola mano,
      // el ruido de un cuadro o un gesto sostenido de pausa no lanzan la bici.
      const low=m.hands-b.hands,high=m.hands+Math.abs(m.tilt)-b.hands-Math.abs(b.tilt)
      if(!prev||dt>.16||braking>.3||low>.065)this.pump=0
      else if(low<-.084&&high<-.067){
        if(!this.pump)this.pump=now
      }else if(low>-.038){
        if(this.pump&&now-this.pump>=90&&now-this.pump<=600&&now-this.impulse>550){
          this.impulse=now;this.out.jump=true
        }
        this.pump=0
      }
      return
    }
    const rise=prev?(prev.hip-m.hip)/(b.size*dt):0
    this.recent.push({hip:m.hip,at:now})
    while(now-this.recent[0].at>230)this.recent.shift()
    // Leaning back can move the projected feet up without a real takeoff.
    const ascent=this.recent.some(sample=>sample.hip-m.hip>.033*b.size)
    if(rise>.22)this.impulse=now
    // Single-frame tracker errors can move the whole skeleton. For live video
    // require a second airborne observation, preserving the original impulse time.
    if(this.pending){
      if(lift>.028&&now-this.pending<=165){
        this.out.jump=true
        this.locked=true
      }
      this.pending=0
    }
    if(lift<.025){
      this.ready+=dt
      if(this.ready>.15)this.locked=false
    }else this.ready=0
    if(!this.locked&&ascent&&lift>.042&&(down<-.012||lift>.075)&&now-this.impulse<235){
      if(this.confirmJump)this.pending=now
      else{this.out.jump=true;this.locked=true}
    }
  }
  handsUp(now){
    if(!this.raisedAt||this.raised||now-this.at>120||this.at-this.raisedAt<800)return false
    this.raised=true
    return true
  }
  handsDown(now){
    return !!this.restAt&&now-this.at<=120&&this.at-this.restAt>=900
  }
  take(now){
    if(now-this.at>350||!this.observed){this.lose();return blank()}
    const result={...this.out};this.out.jump=false
    // Keep a full 12 Hz sample interval, then let stale instructions coast out.
    const trust=clamp((240-(now-this.at))/125)
    result.turn*=trust;result.go*=trust;result.brake*=trust
    if(trust<.5)result.jump=false
    return result
  }
}
