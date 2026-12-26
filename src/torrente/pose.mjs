import {clamp,approach} from './course.mjs'

// MediaPipe reports the unmirrored camera image. Shoulder 12 is the player's right.
export function measure(p,aspect){
 const visible=i=>p?.[i]&&(p[i].visibility??1)>.5&&p[i].x>.01&&p[i].x<.99&&p[i].y>.01&&p[i].y<.99
 if(!visible(11)||!visible(12))return null
 const l=p[11],r=p[12],w=(l.x-r.x)*aspect
 if(!Number.isFinite(w)||w<.13)return null
 const hand=i=>visible(i)?(p[i].y-p[i-4].y)/w:null
 return {tilt:Math.atan2(r.y-l.y,w),x:1-(r.x+l.x)*.5,width:w/aspect,hands:[hand(15),hand(16)]}
}
export class Rower{
 base=null;progress=0;last=-Infinity;turn=0;stroked=-Infinity;raised=[null,null];samples=[]
 side=0;strength=1;both=null;brake=false;release=0;lastTurn=0
 feed(p,t){
  if(t<=this.last)return
  if(!p){
   if(t-this.last>180){this.raised.fill(null);this.brake=false;this.both=null}
   return
  }
  const gap=t-this.last
  if(this.base&&(p.width<this.base.width*.48||p.width>this.base.width*2.12))return
  this.last=t
  if(!this.base){
   const origin=this.samples[0]
   if(!origin||gap>420||Math.abs(p.tilt-origin.tilt)>.082||Math.abs(p.x-origin.x)>.06){
    this.samples=[{...p,t}];this.progress=0;return
   }
   this.samples.push(p)
   this.progress=Math.min(1,(t-origin.t)/1100,this.samples.length/7)
   if(this.progress>=1){
    const median=key=>this.samples.map(v=>v[key]).sort((a,b)=>a-b)[this.samples.length>>1]
    this.base={tilt:median('tilt'),x:median('x'),width:median('width')}
    this.samples=[]
   }
   return
  }
  if(gap>250){this.raised.fill(null);this.both=null;this.brake=false;this.turn=0}
  const offset=(p.x-this.base.x)/(.6*p.width+.4*this.base.width)
  const response=(p.tilt-this.base.tilt)*3.5+clamp(offset,-.47,.47)*.87
  const target=Math.sign(response)*clamp((Math.abs(response)-.117)*1.21)
  const seconds=clamp(gap/1000,.008,.15)
  const old=this.turn
  this.turn=approach(old,target,13+19*clamp(Math.abs(target-old)*2.7),seconds)
  this.lastTurn=gap>160?0:clamp((this.turn-old)/seconds,-5,5)
  if(p.hands.every(h=>h!==null&&h<.04)){
   this.both??=t
   if(t-this.both>260){
    this.brake=true;this.raised.fill(null);this.release=t+310
    return
   }
  }else{this.both=null;this.brake=false}
  if(t<this.release)return
  p.hands.forEach((hand,i)=>{
   const lift=this.raised[i]
   if(hand===null){if(lift&&t-lift.t>180)this.raised[i]=null;return}
   if(hand<.05){this.raised[i]={t,h:hand};return}
   if(hand<.43||!lift)return
   this.raised[i]=null
   const duration=t-lift.t,rate=(hand-lift.h)*1000/duration
   if(duration<810&&rate>.77&&t-this.stroked>360){
    this.stroked=t;this.raised.fill(null)
    this.side=i?1:-1
    this.strength=.67+.56*clamp((rate-.77)/3.05)
   }
  })
 }
 read(t){
  const age=t-this.last
  const predict=clamp(age/1000,0,.042)*this.lastTurn
  const turn=clamp(this.turn+predict,-1,1)*clamp((465-age)/265)
  return {turn,side:this.side,strength:this.strength,brake:this.brake&&age<180,paddle:!this.brake&&t-this.stroked<320&&age<240,lost:age>1450,visible:age<500,ready:!!this.base&&age<500}
 }
}
