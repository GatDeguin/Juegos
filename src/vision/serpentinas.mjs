// One independent clock per ribbon. Flight follows linear drag towards a
// terminal speed. Fold onto the nearest flat angle at contact without
// unwinding the previous revolutions in the last few frames of flight.
const {max,min,sin,cos,exp,PI,round}=Math
export function paperShower(count){
 let seed=1003
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 return Array.from({length:count},(_,i)=>{
   const side=i%2?1:-1,spin=(5.8+random()*9)*(random()<.52?-1:1)
   const l=.036+.043*random()
   const x=side*(.073+random()*2.69)
   const z=random()*3.9-3.17
   // Some pieces land by the ropes. Keep the lane in front of the two
   // faces clear even at the closest camera position.
   const near=i%4===2||i%5===0
   const depth=near?-.86+random()*.74:z
   const v=1.11+.81*random(),drag=.157+.166*random()
   return {l,w:l*(.27+.35*random()),x,z:Math.abs(x)<1.36?min(-.56,depth):depth,spin,v,
     drop:1.46+random()*2.96,drag,rest:4.33/v+drag,phase:random()*2*PI}
 })
}
export function flutter(p,t,o){
 const age=t-p.drop
 if(age<0)return false
 const time=min(p.rest,age),d=1-min(1,max(0,(p.rest-time)/.18))
 const contact=d*d*(3-2*d),angle=p.phase+time*p.spin
 const face=p.phase+p.rest*p.spin
 const roll=p.phase*.71+angle*.42
 const faceRoll=p.phase*.71+face*.42
 const flat=PI*(round(face/PI-.5)+.5),flatRoll=PI*round(faceRoll/PI)
 o.x=p.x+.164*sin(time*3.7+p.phase)+.082*cos(angle*.43)
 o.z=p.z+.144*cos(angle*.32)+.058*sin(time*2.4)
 o.y=.014+max(0,4.33-p.v*(time-p.drag*(1-exp(-time/p.drag))))
 o.pitch=angle+(flat-angle)*contact
 o.yaw=p.phase+angle*.71
 o.roll=roll+(flatRoll-roll)*contact
 return true
}
