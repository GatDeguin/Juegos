import {packPose} from './ring.mjs'
// Pose se recibe ya espejada. Los índices anatómicos y el signo de Z
// se conservan incluso cuando un puño cruza la línea central.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)&&(p.visibility??1)>.39
const lerp=(a,b,k)=>a+(b-a)*k
const midpoint=(l,r)=>({x:(l.x+r.x)/2,y:(l.y+r.y)/2})
const median=v=>v.sort((a,b)=>a-b)[v.length>>1]
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)


const smooth=(a,b,k)=>a?b.map((v,i)=>lerp(a[i],v,k)):b
const delta=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// The wrist can be hidden by the knuckles. Prefer hand landmarks only
// when their wrist matches this arm in both space and capture time.
function knuckles(p,i,tracking,t,aspect,span){
  const wrist=p[15+i]
  let best=.23*span,result=null
  for(let j=0;j<2;j++){
    const hand=tracking?.filtered[j]
    if(!hand?.[17]||Math.abs(t-tracking.sampleAt[j])>90)continue
    const distance=Math.hypot((hand[0].x-wrist.x)*aspect,hand[0].y-wrist.y)
    if(distance<best){
      best=distance
      result=midpoint(hand[5],hand[17])
    }
  }
  if(result)return result
  const finger=p[19+i]
  return valid(finger)&&Math.hypot((finger.x-wrist.x)*aspect,finger.y-wrist.y)<span*.44?
    midpoint(wrist,finger):wrist
}

export class Boxing {
  constructor(){this.enabled=true;this.reset()}
  reset(){
    this.samples=[];this.base=null;this.ready=false
    this.last=-Infinity;this.points=null;this.arms=[null,null]
    this.body=null;this.frame=null
  }
  fresh(now){return this.enabled&&this.ready&&now-this.last<230}
  snapshot(now){return this.fresh(now)?this.frame:null}
  ingest({pose:p,world:w,time:t},aspect,sensitivity=1,tracking=null){
    if(!this.enabled||!p||!w||!Number.isFinite(t)||t<=this.last)return
    const visible=i=>valid(p[i])&&valid(w[i])
    if(![0,11,12].every(visible))return
    const span=Math.hypot((p[12].x-p[11].x)*aspect,p[12].y-p[11].y)
    if(span<.075||span>.93)return
    const mid=midpoint(p[11],p[12]),nose=p[0]
    const hips=visible(23)&&visible(24)?midpoint(p[23],p[24]):null
    const sz=(w[11].z+w[12].z)*.5
    const gap=t-this.last,dt=clamp(gap*.001,.008,.16)
    if(gap>220){
      this.body=null;this.arms=[null,null]
      if(!this.base)this.samples=[]
    }
    this.last=t;this.points=p
    const sample={span,x:nose.x,y:nose.y,sx:mid.x,sy:mid.y,hip:hips?.y,hx:hips?.x,
      neck:sz-w[0].z,depth:sz,width:length(w[11],w[12])}
    if(!this.base){
      const first=this.samples[0]
      if(first&&Math.hypot((mid.x-first.sx)*aspect,mid.y-first.sy)>span*.185)this.samples=[]
      this.samples.push({...sample,t})
      if(this.samples.length<5||t-this.samples[0].t<300)return
      this.base={}
      for(const key of Object.keys(sample))this.base[key]=median(this.samples.map(s=>s[key]).filter(Number.isFinite))
      this.ready=true
    }
    const b=this.base,k=1-Math.exp(-dt*31),scale=clamp(sensitivity,.72,1.4)
    const unit=.42/b.span,metric=clamp(.39/b.width,.85,1.28)
    const dx=(u,v)=>clamp((u-v)*aspect*unit*scale,-.48,.48)
    const dy=(u,v)=>clamp((v-u)*unit*scale,-.53,.23)
    // Shoulder width alone contracts when turning. Blend torso length,
    // foreshortening and shoulder depth to separate a pivot from a retreat.
    const yaw=clamp((w[11].z-w[12].z)*metric/.39,-.85,.85)
    const size=span/b.span
    const trunk=hips&&b.hip>b.sy+.08?(hips.y-mid.y)/(b.hip-b.sy):1
    const dolly=clamp((size-1+.31*yaw*yaw)*.53+(trunk-1)*.28,-.23,.22)
    const weight=clamp((b.depth-sz)*metric,-.18,.18)
    const z=clamp(dolly+.55*weight,-.265,.22)
    const head=smooth(this.body?.head,[dx(nose.x,b.x),1.68+dy(nose.y,b.y),
      z+clamp((sz-w[0].z-b.neck)*metric,-.13,.125)],k)
    const chest=smooth(this.body?.chest,[dx(mid.x,b.sx),1.47+dy(mid.y,b.sy),z-.052],k)
    const hip=smooth(this.body?.hip,[hips&&b.hx?dx(hips.x,b.hx):chest[0]*.68,
      1+(hips&&b.hip?dy(hips.y,b.hip):chest[1]-1.47),dolly-.09],k)
    this.body={head,chest,hip,yaw:lerp(this.body?.yaw??yaw,yaw,k)}
    for(let i=0;i<2;i++){
      const s=11+i,e=13+i,r=15+i
      if(!visible(e)||!visible(r)||p[r].x<0||p[r].x>1||p[r].y<0||p[r].y>1){
        this.arms[i]=null;continue
      }
      const arm=length(w[s],w[e])+length(w[r],w[e])
      if(arm<.245||arm>1.04){this.arms[i]=null;continue}
      const point=knuckles(p,i,tracking,t,aspect,b.span)
      const convert=(uv,j,tip)=>{
        const depth=(sz-w[j].z)*metric
        const perspective=unit*clamp(1-.32*depth-.4*dolly,.69,1.17)
        const x=(uv.x-mid.x)*aspect*perspective
        const y=(mid.y-uv.y)*perspective
        // Normalize anatomical reach, without turning elbow extension into
        // forward movement when a player punches sideways.
        const extension=clamp(.615/arm,.88,1.3)
        const forward=(sz-w[s].z)*metric+(w[s].z-w[j].z)*extension
        return [chest[0]+clamp(x,-.82,.82),chest[1]+clamp(y,-.84,.68),
          chest[2]+clamp(forward+(tip?.082:0),-.23,tip?.853:.49)]
      }
      const fist=convert(point,r,true),elbow=convert(p[e],e,false),a=this.arms[i]
      const speed=a?delta(fist,a.fist)/dt:0
      const alpha=1-Math.exp(-dt*(19+clamp(speed*16,0,52)))
      this.arms[i]={fist:smooth(a?.fist,fist,alpha),elbow:smooth(a?.elbow,elbow,k)}
    }
    this.frame=packPose({...this.body,arms:this.arms},gap>220?0:Math.max(8,gap))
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
    ctx.fillStyle='#0a1021dd';ctx.fillRect(8,8,205,32)
    ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.textAlign='left';ctx.textBaseline='middle'
    const missing=this.arms.filter(a=>!a).length
    const label=missing?(english?'Show both gloves':'Mostrá los dos puños'):(english?'Boxing':'Boxeo')
    ctx.fillText(this.fresh(now)?'3D   /   '+label:english?'Face the camera':'Volvé al centro',18,24)
    ctx.restore()
  }
}
