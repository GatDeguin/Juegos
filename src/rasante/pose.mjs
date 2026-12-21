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
export class Wings {
 constructor(){
  this.stage=0;this.hold=0;this.zero=0;this.L=.95;this.R=.95;this.range=[.32,.32]
  this.turn=0;this.dive=0;this.time=-Infinity;this.open=false
 }
 feed(m,now,assist=false){
  if(!m){this.hold=0;this.open=false;return}
  const stale=now-this.time>240
  if(stale){this.hold=0;this.turn=0;this.dive=0}
  const dt=stale?1/30:clamp((now-this.time)/1000,.001,.11)
  this.time=now
  const arms=m.left!=null&&m.right!=null
  const a=m.angle-this.zero
  if(this.stage<3){
   const k=this.stage
   const valid=k===0?Math.abs(m.angle)<.21&&(assist||arms&&Math.min(m.left,m.right)>.31):
    k===1?a<-.125:a>.125
   if(!valid){this.hold=0;return}
   if(k===0){
    const r=dt/(dt+this.hold)
    this.zero+=(m.angle-this.zero)*r
    if(arms){this.L+=(m.left-this.L)*r;this.R+=(m.right-this.R)*r}
   }else this.range[k-1]=clamp(Math.abs(a)*1.07,.22,.55)
   this.hold+=dt
   if(this.hold>=(k===0?.84:.46)){this.stage++;this.hold=0}
   return
  }
  this.open=assist||arms&&m.left/this.L>.57&&m.right/this.R>.57
  this.angle=a
  // Wrist trim is limited to 1.5 degrees, and only while both arms are extended.
  const trim=arms&&!assist&&this.open?clamp((m.wrist-m.angle)*.14,-.026,.026):0
  const steer=a+trim,mag=Math.max(0,Math.abs(steer)-.041)
  this.turn=approach(this.turn,Math.sign(steer)*clamp(mag/(this.range[steer<0?0:1]-.041)),19,dt)
  const reach=arms?Math.max(m.left/this.L,m.right/this.R):1
  this.dive=assist||!arms?0:approach(this.dive,clamp((.62-reach)/.39),12,dt)
 }
 take(now){
  const age=now-this.time
  return {turn:age>240?0:this.turn,dive:age>180?0:this.dive,lost:age>650,
   ready:age<=200&&this.stage===3&&Math.abs(this.turn)<.15&&this.open}
 }
}
