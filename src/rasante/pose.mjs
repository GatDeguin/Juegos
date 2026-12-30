import {clamp,approach} from './flight.mjs'
// MediaPipe 12 = physical right shoulder. Use a single mirror, independent of preview.
export function measure(points,aspect=16/9){
 const ok=i=>points?.[i]&&(points[i].visibility??1)>.45&&points[i].x>0&&points[i].x<1&&points[i].y>0&&points[i].y<1
 if(!ok(11)||!ok(12))return null
 const a=points[11],b=points[12],dx=(a.x-b.x)*aspect,dy=b.y-a.y
 const w=Math.hypot(dx,dy)
 if(w<.1||dx<.05)return null
 const angle=Math.atan2(dy,dx)
 const extent=(side,i)=>{
  if(!ok(i))return null
  const o=side===1?b:a
  return side*((o.x-points[i].x)*aspect*dx+(points[i].y-o.y)*dy)/(w*w)
 }
 const wrist=ok(15)&&ok(16)?Math.atan2(points[16].y-points[15].y,(points[15].x-points[16].x)*aspect):angle
 // All distances are in shoulder widths in the unmirrored video plane.
 const near=(i,r)=>ok(i)&&[a,b].some(s=>Math.hypot((points[i].x-s.x)*aspect,points[i].y-s.y)<w*r)
 const pull=near(15,.39)||near(16,.39)||near(19,.24)||near(20,.24)
 let head=null
 if(ok(0)&&ok(2)&&ok(5)){
  const nose=points[0],l=points[2],r=points[5],cx=(a.x+b.x)*.5,cy=(a.y+b.y)*.5
  const eyeX=(l.x+r.x)*.5,eyeY=(l.y+r.y)*.5,span=Math.hypot((l.x-r.x)*aspect,l.y-r.y)
  const x=(cx-eyeX)*aspect,y=cy-eyeY
  // Project onto shoulder axes to remove body roll. Turning the head
  // changes nose relative to eyes even when the torso stays still.
  if(span>.04*w&&span<.56*w&&y>0)head={
   x:.71*(x*dx-y*dy)/(w*w)+.29*(.5-eyeX)*aspect/w,
   y:.82*(y*dx+x*dy)/(w*w)+.18*(.5-eyeY)/w,
   depth:span/w,yaw:((eyeX-nose.x)*aspect*dx-(eyeY-nose.y)*dy)/(w*w),
   pitch:(eyeY-nose.y)/w
  }
 }
 return {angle,wrist,left:extent(-1,15),right:extent(1,16),head,pull}
}
// A single bad reading at the end of a hold must not set the gain for the flight.
function median(samples){
 const sorted=[...samples].sort((a,b)=>a-b)
 return sorted[Math.floor(sorted.length/2)]
}
const headAxes=[['x',.255,.015],['y',.19,.014],['depth',.081,.009],['yaw',.098,.008],['pitch',.076,.008]]
export class Wings {
 constructor(){
  this.gain=1;this.stage=0;this.hold=0;this.zero=0;this.L=.95;this.R=.95;this.range=[.32,.32]
  this.turn=0;this.dive=0;this.time=-Infinity;this.open=false
  this.noise={}
  this.contact=null;this.origin=null;this.head={x:0,y:0,depth:0,yaw:0,pitch:0}
  this.lastTarget=0;this.folding=false;this.samples=[];this.hint='Buscando hombros'
 }
 feed(m,now,assist=false){
  if(!m?.pull||this.stage<3||now-this.time>190)this.contact=null
  if(!m){
   this.hold=0;this.open=false;this.folding=false;this.lastTarget=0
   this.hint='Mostrá los dos hombros';return
  }
  const stale=now-this.time>240
  if(stale){this.hold=0;this.turn=0;this.dive=0;this.lastTarget=0;this.folding=false}
  const dt=stale?1/30:clamp((now-this.time)/1000,.001,.11)
  this.time=now
  const arms=m.left!=null&&m.right!=null
  const a=m.angle-this.zero
  this.angle=a
  if(this.stage<3){
   const k=this.stage,directed=k===1?-a:a
   const valid=k===0?Math.abs(m.angle)<.21&&(assist||arms&&Math.min(m.left,m.right)>.31):
    directed>(this.hold ? .054 : .073)
   this.hint=valid?'Mantené la postura':k?directed<-.073?'Al otro lado':'Un poco más':
    Math.abs(m.angle)>=.21?'Nivelá los hombros':arms?'Abrí los brazos':'Mostrá las manos'
   if(!valid){this.hold=0;return}
   if(!this.hold)this.samples.length=0
   this.samples.push(m)
   this.hold+=dt
   if(this.hold>=(k===0?.84:.46)){
    if(k===0){
     this.zero=median(this.samples.map(x=>x.angle))
     const faces=this.samples.map(x=>x.head).filter(Boolean)
     if(faces.length>=4){
      this.origin=Object.fromEntries(Object.keys(this.head).map(k=>[k,median(faces.map(q=>q[k]))]))
      // A robust jitter estimate per axis avoids overreacting to one
      // occluded eye without masking a deliberate turn of the head.
      for(const [k,scale,dead] of headAxes){
       const mad=median(faces.map(q=>Math.abs(q[k]-this.origin[k])))
       this.noise[k]=clamp(3.2*mad,dead,.18*scale)
      }
     }
     if(!assist){
      this.L=median(this.samples.map(x=>x.left));this.R=median(this.samples.map(x=>x.right))
     }
    }else{
     const angles=this.samples.map(x=>Math.abs(x.angle-this.zero))
     this.range[k-1]=clamp(median(angles)*1.045,.092,.55)
    }
    this.samples.length=0;this.stage++;this.hold=0
    this.hint=this.stage===1?'Bajá el izquierdo':'Bajá el derecho'
   }
   return
  }
  if(m.pull&&this.contact===null)this.contact=now
  if(!this.origin&&m.head)this.origin={...m.head}
  for(const [k,scale,dead] of headAxes){
   const amount=m.head?m.head[k]-this.origin[k]:0
   const desired=Math.sign(amount)*clamp((Math.abs(amount)-(this.noise[k]??dead))/scale)
   this.head[k]=approach(this.head[k],desired,Math.abs(desired-this.head[k])>.33?15:9,dt)
  }
  this.open=assist||arms&&m.left/this.L>.57&&m.right/this.R>.57
  const range=this.range[a<0?0:1],dead=Math.min(.051,range*.32)
  // Wrist trim follows an intentional tilt. Moving a hand alone cannot start a turn.
  const trim=arms&&!assist&&this.open?clamp((m.wrist-m.angle)*.14,-.026,.026)*clamp((Math.abs(a)-dead)/.086):0
  const target=Math.sign(a)*clamp((Math.abs(a+trim)-dead)*this.gain/(range-dead))
  // Limit isolated spikes, then follow a confirmed bank or a counter-turn promptly.
  const reversing=target*this.turn<-.1
  const jump=Math.abs(target-this.lastTarget)>.57&&Math.abs(this.turn)<.28
  const command=jump?this.turn+clamp(target-this.turn,-.24,.24):reversing?target*.52:target
  const rate=jump?32:reversing?56:Math.abs(target-this.turn)>.18?46:24
  this.turn=approach(this.turn,command,rate,dt)
  this.lastTarget=target
  const reach=arms?Math.max(m.left/this.L,m.right/this.R):1
  const fold=arms&&!assist&&reach<.62
  this.dive=assist||!arms?0:approach(this.dive,fold&&this.folding?clamp((.62-reach)/.39):0,18,dt)
  this.folding=fold
 }
 take(now){
  const age=now-this.time
  const fresh=age<=190&&this.contact!==null
  const fade=clamp(1-(age-135)/185)
  const gaze=Object.fromEntries(headAxes.map(([k])=>[k,this.head[k]*fade]))
  return {gaze,pull:fresh?clamp((this.time-this.contact)/125):0,since:fresh?this.contact:null,
   turn:age>180?0:this.turn,dive:age>180?0:this.dive,lost:age>330,
   ready:age<=200&&this.stage===3&&Math.abs(this.turn)<.15&&this.open}
 }
}

// Geometry only. Refuse a sudden change in shoulder centre or size instead of
// steering with the next detection. No camera frame or landmark is persisted.
export class Framing {
 constructor(){this.lock=null;this.blocked=false;this.hint='Buscando hombros'}
 check(points,count=1,ratio=16/9){
  if(count>1){
   this.hint='Hay más de una persona. Dejá el cuadro libre.'
   if(this.lock)this.blocked=true
   return null
  }
  const m=measure(points,ratio)
  if(!m){this.hint='Mostrá ambos hombros con luz de frente.';return null}
  const a=points[11],b=points[12],x=(a.x+b.x)/2,y=(a.y+b.y)/2
  const span=Math.hypot((a.x-b.x)*ratio,a.y-b.y)
  if(this.lock){
   const l=this.lock
   const dx=Math.hypot((x-l.x)*ratio,y-l.y)/l.span
   if(dx>1.06||span/l.span<.52||span/l.span>1.77)this.blocked=true
  }
  if(this.blocked){this.hint='Cambió el encuadre. Recalibrá para retomar.';return null}
  if(!this.lock&&(x<.18||x>.82||y<.13||y>.88)){
   this.hint='Centrate y dejá espacio para los dos hombros.'
   return null
  }
  this.hint=span<.15?'Acercate un poco a la cámara.':''
  this.candidate={x,y,span}
  return m
 }
 accept(){this.lock=this.candidate}
}
