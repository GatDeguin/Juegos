import {clamp,mix} from './surf.mjs'
export function measure(p,{seated=false,southpaw=false}={}){
  const ok=k=>p?.[k]&&(p[k].visibility??1)>.46&&p[k].x>0&&p[k].x<1&&p[k].y>0&&p[k].y<1
  if(![11,12,23,24].every(ok)||!seated&&(!ok(25)||!ok(26)))return null
  const mid=(i,key='y')=>(p[i][key]+p[i+1][key])*.5
  const hip=mid(23),shoulder=mid(11),size=hip-shoulder
  const width=Math.abs(p[11].x-p[12].x)
  if(size<.06||width<.045)return null
  const active=southpaw?15:16,other=31-active
  const wrist=ok(active)?p[active]:null
  const left=ok(other)?(p[other-4].y-p[other].y)/size:null
  return {left,hip,shoulder,width,size,legs:seated?0:mid(25)-hip,tilt:(p[12].y-p[11].y)/width,
    center:1-mid(11,'x'),elevation:wrist?clamp((shoulder-wrist.y)/size+.26,-1,1):0,
    arm:wrist?(p[active-4].x-wrist.x)*(southpaw?-1:1)/width:0}
}
export class Pose{
  constructor(){this.reset()}
  reset(){
    this.at=-Infinity;this.base=null;this.progress=0;this.sum=null
    this.hold=null;this.latched=false;this.recovering=false;this.expired=false
    this.out={low:0,turn:0,reach:0,handY:0}
  }
  feed(m,now){
    if(!m){this.hold=null;return}
    const gap=now-this.at
    this.at=now
    if(!this.base){
      if(!this.sum||gap>360||Math.abs(m.hip-this.sum.hip/this.n)>m.size*.16){
        this.start=now;this.sum={};this.n=0
      }
      this.n++
      for(const k in m)if(k!=='left')this.sum[k]=(this.sum[k]||0)+m[k]
      this.progress=clamp((now-this.start)/2000)
      if(this.progress>=1&&this.n>=9){
        this.base={}
        for(const k in this.sum)this.base[k]=this.sum[k]/this.n
      }
      return
    }
    // One late result after a stall is not yet a live video stream.
    // A queued result may have been captured *before* read() froze the
    // wave. Wait for a second fresh sample before unfreezing controls.
    this.recovering=gap>180||this.expired
    this.expired=false
    const b=this.base, k=1-Math.exp(-clamp(gap,10,130)/64)
    const sway=(m.center-b.center)/b.width
    // Crouching to trail a hand naturally tips one shoulder. Trust lateral shift more.
    const drop=this.seated?1.54*(m.shoulder-b.shoulder)/b.size:(.6*(m.hip-b.hip)+.24*(m.shoulder-b.shoulder)+.16*(b.legs-m.legs))/b.size
    const gain=this.short?1.65:1
    const compression=clamp((drop-.065)*3.1*gain)
    const raw=1.34*sway+mix(1.8,.36,compression)*(m.tilt-b.tilt)
    this.out.turn=mix(this.out.turn,Math.sign(raw)*clamp((Math.abs(raw)-.085)*gain),k)
    this.out.low=mix(this.out.low,compression,k)
    const neutral=clamp(b.arm+.09,.34,.52)
    this.out.reach=mix(this.out.reach,clamp((m.arm-neutral)*1.6*gain),k)
    this.out.handY=mix(this.out.handY,m.elevation||0,k)
    if(m.left!=null&&m.left<.08)this.latched=false
    if(this.latched||m.left==null||m.left<.53){this.hold=null;return false}
    if(this.hold==null||gap>200)this.hold=now
    if(now-this.hold<560)return false
    this.latched=true
    return true
  }
  read(now){
    const age=now-this.at, k=clamp((400-age)/220)
    if(age>180)this.expired=true
    return {turn:k*this.out.turn,low:k*this.out.low,reach:k*this.out.reach,handY:k*this.out.handY,stale:this.recovering||age>180,lost:age>1000}
  }
}
