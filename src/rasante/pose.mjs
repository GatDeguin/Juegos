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
 return {angle,wrist,left:extent(-1,15),right:extent(1,16)}
}
// A single bad reading at the end of a hold must not set the gain for the flight.
function median(samples){
 const sorted=[...samples].sort((a,b)=>a-b)
 return sorted[Math.floor(sorted.length/2)]
}
export class Wings {
 constructor(){
  this.stage=0;this.hold=0;this.zero=0;this.L=.95;this.R=.95;this.range=[.32,.32]
  this.turn=0;this.dive=0;this.time=-Infinity;this.open=false
  this.lastTarget=0;this.folding=false;this.samples=[];this.hint='Buscando hombros'
 }
 feed(m,now,assist=false){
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
  this.open=assist||arms&&m.left/this.L>.57&&m.right/this.R>.57
  const range=this.range[a<0?0:1],dead=Math.min(.051,range*.32)
  // Wrist trim follows an intentional tilt. Moving a hand alone cannot start a turn.
  const trim=arms&&!assist&&this.open?clamp((m.wrist-m.angle)*.14,-.026,.026)*clamp((Math.abs(a)-dead)/.086):0
  const target=Math.sign(a)*clamp((Math.abs(a+trim)-dead)/(range-dead))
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
  return {turn:age>240?0:this.turn,dive:age>180?0:this.dive,lost:age>650,
   ready:age<=200&&this.stage===3&&Math.abs(this.turn)<.15&&this.open}
 }
}
