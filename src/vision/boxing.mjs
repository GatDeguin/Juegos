// Pose se recibe ya espejada. Los índices anatómicos y el signo de Z
// se conservan incluso cuando un puño cruza la línea central.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)&&(p.visibility??1)>.39
const lerp=(a,b,k)=>a+(b-a)*k
const midpoint=(l,r)=>({x:(l.x+r.x)/2,y:(l.y+r.y)/2})
const median=v=>v.sort((a,b)=>a-b)[v.length>>1]
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

export class Boxing {
  constructor(){this.enabled=true;this.reset()}
  reset(){
    this.history=[];this.samples=[];this.base=null
    this.ready=false;this.last=-Infinity;this.lastAction=-Infinity
    this.head={x:0,y:0,z:0};this.arms=[null,null];this.lock=[true,true]
    this.guard=this.evade=this.pulse=0;this.until=0;this.technique=''
    this.points=null;this.armed=true
  }
  fresh(now){return this.enabled&&this.ready&&now-this.last<230}
  // Los bits extra guardan la técnica y la intensidad en la repetición.
  action(key){
    if(!(key&15))return key
    return key|(this.technique==='Gancho'?512:this.technique==='Uppercut'?1024:0)|
      (this.strong?2048:0)
  }
  input(now){
    if(!this.fresh(now))return 0
    if(now<this.until)return this.pulse
    return this.evade||this.guard
  }
  ingest({pose:p,world:w,time:t},aspect,sensitivity=1){
    if(!this.enabled||!p||!w||!Number.isFinite(t)||t<=this.last)return
    const visible=i=>valid(p[i])&&valid(w[i])
    if(![0,11,12].every(visible))return
    const span=Math.hypot((p[12].x-p[11].x)*aspect,p[12].y-p[11].y)
    if(span<.095||span>.93)return
    const mid=midpoint(p[11],p[12]),nose=p[0],hips=visible(23)&&visible(24)?midpoint(p[23],p[24]):null
    const gap=t-this.last,dt=clamp(gap*.001,.008,.13)
    if(gap>220){
      this.history=[];this.lock=[true,true];this.guard=this.evade=this.until=0
      this.arms=[null,null];if(!this.base)this.samples=[]
    }
    this.last=t;this.points=p
    const sample={span,x:nose.x,y:nose.y,sx:mid.x,sy:mid.y,hip:hips?.y}
    if(!this.base){
      const first=this.samples[0]
      if(first&&Math.hypot((mid.x-first.sx)*aspect,mid.y-first.sy)>span*.185)this.samples=[]
      this.samples.push({...sample,t})
      if(this.samples.length<5||t-this.samples[0].t<300)return
      this.base={}
      for(const key of Object.keys(sample))this.base[key]=median(this.samples.map(s=>s[key]).filter(Number.isFinite))
      this.ready=true
    }
    const b=this.base,k=1-Math.exp(-dt*26),scale=clamp(sensitivity,.68,1.45)
    const lean=((nose.x-b.x)*.78+(mid.x-b.sx)*.22)*aspect/b.span
    const bend=((nose.y-b.y)*.67+(mid.y-b.sy)*.33)/b.span
    const h=this.head
    h.x=lerp(h.x,clamp(lean,-.95,.95),k)
    h.y=lerp(h.y,clamp(bend,-.45,.95),k)
    h.z=lerp(h.z,clamp(span/b.span-1,-.44,.44),k*.62)
    const dip=hips&&b.hip?(hips.y-b.hip)/b.span:0
    const duck=h.y+.19*clamp(dip,0,.6)
    const side=h.x<0?16:32
    this.evade=duck*scale>(this.evade===64?.205:.32)?64:
      Math.abs(h.x)*scale>(this.evade===side?.172:.28)?side:0
    const frame={t,gloves:[]}
    this.history=this.history.filter(a=>t-a.t<=230)
    let cover=0,best=null,overhead=0
    for(let i=0;i<2;i++){
      const s=11+i,e=13+i,r=15+i,sign=i?1:-1
      if(!visible(e)||!visible(r)||p[r].x<0||p[r].x>1||p[r].y<0||p[r].y>1){
        this.arms[i]=null;this.lock[i]=true;continue
      }
      const x=(p[r].x-mid.x)*aspect/b.span,y=(mid.y-p[r].y)/b.span
      const z=clamp(w[s].z-w[r].z,-.25,.85)
      const arm=length(w[s],w[e])+length(w[r],w[e])
      if(arm<.25||arm>1.03){this.arms[i]=null;this.lock[i]=true;continue}
      const ext=clamp(length(w[s],w[r])/arm)
      const travel=.74*z+.26*ext*.6
      const a=this.arms[i]??{x,y,z,travel}
      for(const [key,v] of Object.entries({x,y,z,travel}))a[key]=lerp(a[key],v,k)
      a.reach=clamp((a.travel-.20)/.36)
      this.arms[i]=a
      frame.gloves[i]={...a}
      const near=Math.abs((p[r].x-nose.x)*aspect/b.span)
      if(near<.61&&y>.045&&y<.83&&a.travel<.39)cover++
      if(y>.82)overhead++
      if(a.travel<.29&&Math.abs(x)<.8)this.lock[i]=false
      if(this.lock[i]||t-this.lastAction<155)continue
      // La ventana de velocidad está en segundos de captura y requiere
      // extensión o rotación. Una mano alta inmóvil no es un golpe.
      for(const old of this.history){
        const o=old.gloves[i],seconds=(t-old.t)*.001
        if(!o||seconds<.048)continue
        const push=a.travel-o.travel,sweep=(o.x-a.x)*sign,rise=a.y-o.y
        const straight=push*scale>.112&&push/seconds*scale>.77&&a.travel>.34&&ext>.65
        const hook=sweep*scale>.43&&sweep/seconds>2.5&&push>.047&&ext<.94&&a.travel>.235
        const upper=rise*scale>.44&&rise/seconds>2.6&&o.y<-.13&&push>.046&&a.travel>.242
        if(!(straight||hook||upper)||Math.abs(a.x)>.9||a.x*sign<-.54||a.y>.82||a.y<-.91)continue
        const energy=(push+.16*Math.max(sweep,rise,0))/seconds
        if(!best||energy>best.energy)best={i,energy,key:1<<(i+(a.y<-.065&&!upper?2:0)),tech:upper?'Uppercut':hook?'Gancho':'Recto'}
      }
    }
    this.history.push(frame)
    this.guard=cover===2?128:0
    if(overhead===2&&this.armed&&this.history.length>=2){this.pulse=256;this.until=t+108;this.armed=false;this.technique='★';this.lastAction=t}
    else if(best){
      this.lock[best.i]=true;this.pulse=best.key;this.until=t+100;this.lastAction=t
      this.technique=best.tech
      this.strong=best.energy>1.62
    }
    if(!overhead)this.armed=true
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
        ctx.strokeStyle=this.guard?'#6affa9':'#ffce3f';ctx.beginPath();ctx.arc(...map(i),i?15:8,0,Math.PI*2);ctx.stroke()
      }
    }
    ctx.fillStyle='#0a1021dd';ctx.fillRect(8,8,205,32)
    ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.textAlign='left';ctx.textBaseline='middle'
    const label=this.technique==='Recto'&&english?'Straight':this.technique==='Gancho'&&english?'Hook':this.technique
    ctx.fillText(this.fresh(now)?'3D   /   '+(now-this.lastAction<500?label:english?'Boxing':'Boxeo'):english?'Face the camera':'Volvé al centro',18,24)
    ctx.restore()
  }
}
