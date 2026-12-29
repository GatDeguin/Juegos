// Las coordenadas ya están espejadas por el rastreador. Nunca se deduce la
// mano del patrón pedido. El reloj es el de la imagen, no el fin del cálculo.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]
const visible=p=>p&&Number.isFinite(p.x+p.y)&&(p.visibility??1)>.35&&
  (p.presence??1)>.32&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
const avg=(p,i)=>(p[i].y+p[i+1].y)*.5
const pair=(p,i)=>visible(p[i])&&visible(p[i+1])

function read(box,now,bag){
  const p=box?.points,b=box?.base
  if(!p||!b||!box.fresh(now)||!pair(p,11)||!visible(p[0]))return
  const span=b.span
  if(!(span>.06))return
  const y=avg(p,11),hip=pair(p,23)?avg(p,23):null
  const mid=(p[11].x+p[12].x)*.5
  const width=Math.abs(p[12].x-p[11].x)
  if(width<.03||Math.abs(mid-b.sx)*1.75>span*.95)return
  if(bag&&(!pair(p,13)||!pair(p,15)||!box.arms.every(Boolean)))return
  // Indexar por la articulación de origen evita invertir las manos al cruzarlas.
  const fists=bag?[0,1].map(i=>{
    const s=i?1:-1,wr=p[15+i],el=p[13+i]
    return {x:s*(wr.x-mid)/width,y:(y-wr.y)/span,
      elbow:(y-el.y)/span,z:box.arms[i].fist[2]-box.body.chest[2],
      depth:((p[11+i].z??0)-(wr.z??0))/span}
  }):null
  return {t:box.last,span,y,nose:p[0].y,hip,feet:pair(p,27)?avg(p,27):null,fists,
    high:pair(p,15)&&p[15].y<p[0].y-.13*span&&p[16].y<p[0].y-.13*span}
}

export class RitmoCorporal {
  constructor(mode){
    this.bag=mode==='perita'
    this.reset()
  }
  reset(){
    this.cal=[]
    this.base=null
    this.time=-Infinity
    this.progress=0
    this.motion=null
    this.restart()
  }
  restart(){
    this.lastTap=-Infinity
    this.prep=null
    this.contact=false
    this.prev=null
    this.arms=[null,null]
    this.settle=null
    this.held=0
  }
  calibrate(q){
    const {t,span}=q
    const list=this.cal
    const old=list.at(-1)
    if(old&&(t-old.t>210||Math.abs(q.y-old.y)>span*.10))list.length=0
    list.push(q)
    while(list.length>1&&(t-list[0].t>830||Math.abs(q.y-list[0].y)>span*.090))list.shift()
    this.progress=Math.min(1,(t-list[0].t)/500,list.length/6)
    if(this.progress<1)return
    const val=k=>{
      const a=list.map(row=>row[k]).filter(Number.isFinite)
      return a.length>=list.length*.65?median(a):null
    }
    this.base={y:val('y'),hip:val('hip'),nose:val('nose'),feet:val('feet'),
      fists:this.bag?[0,1].map(i=>Object.fromEntries(['x','y','z','depth','elbow'].map(k=>
        [k,median(list.map(row=>row.fists[i][k]))]))):null}
    this.cal.length=0
    this.restart()
  }
  sample(box,now,sensitivity=1){
    const q=read(box,now,this.bag)
    if(!q)return {valid:false}
    if(q.t<=this.time)return {valid:true,ready:!!this.base}
    const dt=q.t-this.time
    if(dt>230)this.restart()
    this.time=q.t
    if(!this.base){
      // A raise used to confirm camera setup is not a resting guard.
      if(this.bag&&q.high){
        this.cal.length=0
        this.progress=0
        return {valid:true,ready:false,lower:true}
      }
      this.calibrate(q)
      return {valid:true,ready:!!this.base}
    }
    const k=clamp(sensitivity,.74,1.38)
    const event=this.bag?this.tap(q,k):this.jump(q,k)
    if(this.motion&&this.bag){this.motion.body=box.body;this.motion.arms=box.arms}
    const high=q.high&&(this.prev?.high||false)
    this.held=high?this.held+Math.min(100,dt):0
    this.prev=q
    return {valid:true,ready:true,event}
  }
  tap(q,k){
    let pick=null
    const drive=[]
    // Entre calibrar y el primer pulso es normal subir las dos manos a la
    // guardia. Medir esa nueva referencia antes de pedir toques cortos.
    const both=q.fists.every((p,i)=>p.y>-.36&&p.y<.61&&p.y-this.base.fists[i].y>.14)
    if(!q.high&&both){
      const rest=this.settle
      if(!rest||q.fists.some((p,i)=>Math.hypot(p.y-rest.fists[i].y,p.x-rest.fists[i].x,p.z-rest.fists[i].z)>.074)){
        this.settle=q
      }else if(q.t-rest.t>=255){
        this.base.fists=q.fists.map(p=>({...p}))
        this.arms=[null,null]
        this.settle=null
      }
    }else this.settle=null
    for(let i=0;i<2;i++){
      const p=q.fists[i],b=this.base.fists[i],a=this.arms[i]
      const inward=b.x-p.x,up=p.y-b.y,forward=p.z-b.z
      // Puñetazo corto hacia adentro o arco vertical con extensión. Una
      // muñeca inmóvil en lo alto no vuelve a puntuar hasta que se retire.
      const out=clamp((p.depth-b.depth)*.21,-.04,.116)
      const sweep=Math.max(inward*.73+up*.21,up*.61+inward*.33)
      const d=k*(Math.max(sweep,forward*.72+out*.66)+Math.max(0,Math.min(.08,sweep*.21)))
      drive[i]=clamp(d/.24,0,1)
      if(!a){
        this.arms[i]={last:d,peak:d,trough:d,t:q.t,armed:d<.15}
        continue
      }
      const speed=(d-a.last)*1000/Math.max(12,q.t-a.t)
      if(!a.armed&&(d<.076||d<a.peak-.15)){
        a.armed=true
        a.trough=d
      }
      a.trough=Math.min(a.trough,d)
      const impact=Math.max(.155,a.trough+.145)
      // A pause can start with one arm a few frames ahead. If the elbow
      // travels up with the wrist and neither landmark moves toward the
      // bag, the lift alone is not a tap. IK depth can jump in this pose.
      const lifting=up>.12&&p.elbow-b.elbow>up*.5&&inward<.07&&
        p.depth-b.depth<.10&&forward<.14
      if(a.armed&&!lifting&&p.y>-.33&&p.y<1.54&&d>=impact&&speed>.34){
        a.armed=false
        a.peak=d
        const t=q.t-clamp((d-impact)*1000/speed,0,Math.min(65,q.t-a.t))
        if(t-this.lastTap>178&&(!pick||pick.speed<speed))
          pick={t,key:i?'R':'L',speed,power:clamp(.46+.145*speed,.48,1)}
      }
      if(!a.armed)a.peak=Math.max(d,a.peak)
      a.last=d;a.t=q.t
      // Reposo adaptable sólo con el guante de vuelta en guardia.
      if(d<.067&&Math.abs(speed)<.26)
        for(const key of ['x','y','z','depth','elbow'])b[key]+=(p[key]-b[key])*.038
    }
    this.motion={drive,fists:q.fists}
    if(q.high||both)return null
    if(pick)this.lastTap=pick.t
    return pick
  }
  jump(q,k){
    const b=this.base,scale=k/q.span
    const up=(b.y-q.y)*scale,head=(b.nose-q.nose)*scale
    const hips=q.hip!==null&&b.hip!==null?(b.hip-q.hip)*scale:null
    const feet=q.feet!==null&&b.feet!==null?(b.feet-q.feet)*scale:null
    // Seguir el ascenso conjunto del tronco, no una inclinación de cabeza.
    const common=hips===null?.65*up+.35*head:.53*up+.35*hips+.12*head
    const t=q.t,last=this.prep
    this.motion={rise:clamp(common,-.14,.34)}
    this.prep={v:common,t}
    if(!last)return
    const speed=(common-last.v)*1000/Math.max(12,t-last.t)
    if(this.contact&&common<.033&&speed<.21)this.contact=false
    if(!this.contact&&Math.abs(common)<.052&&Math.abs(speed)<.3){
      for(const key of ['y','nose','hip','feet'])if(b[key]!==null&&q[key]!==null)
        b[key]+=(q[key]-b[key])*.064
    }
    const rising=up>.056&&head>.025&&(hips===null||hips>.035)
    const gate=feet!==null&&feet>.026?.066:.084
    if(!this.contact&&t-this.lastTap>288&&rising&&speed>.36&&common>=gate){
      this.contact=true
      const stamp=t-clamp((common-gate)*1000/speed,0,Math.min(66,t-last.t))
      this.lastTap=stamp
      return {t:stamp,key:'S',speed,power:clamp(.5+.22*speed,.48,1)}
    }
  }
}
