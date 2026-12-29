// Fold the elbows and rotate the shoulder girdle during the champion's
// salute. All lengths are metres in the actor's frame. At full elevation,
// the scapula moves up with the humerus instead of leaving a fixed socket.
const ramp=(t,a,b)=>{
  const k=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
export const lift={rise:.062,inset:.058,reach:.018,back:-.012,out:.9342,bend:.2454,
  lateral:.5376,wave:.48,sweep:.061,fold:.181}
export const arc=[0.1174,0.25142,2.38678,-0.092,-0.47346,-0.04904,6.19903,7.28254]
export function salute(t,i,rock,fit=lift,route=arc){
  const s=i?-1:1,a=ramp(t,1.93+i*.42,3.34+i*.58)
  const drop=ramp(t,route[6],route[7])
  const sigh=Math.sin(t*4.2+.74*i)*.029
  const h=a*(1-(i?.952:.36)*drop)
  const mid=Math.sin(Math.PI*h)
  // Keep the near glove in Vega's lane. It clears the coach on both the
  // upswing and the turn towards her, without snapping the elbow pole.
  const inside=i?(route[0]*h+route[1]*mid):0
  const span=.386+(fit.lateral-.386)*h+fit.bend*mid-inside
  const elevation=ramp(h,.32,.98)
  return {x:rock+s*span,y:1.214+(1.044+fit.reach)*h+sigh,z:.304-fit.fold*h+.088*mid+.052*s+i*(route[3]*mid+route[5]*h),
    pole:[s*(fit.out+.32*h-route[2]*inside),-1+.51*h,-fit.sweep-fit.wave*h+i*route[4]*mid],
    glide:[-s*fit.inset*elevation,fit.rise*elevation,-fit.back*elevation]}
}
