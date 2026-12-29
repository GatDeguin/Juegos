// The rear boot gets tucked under the pelvis, not back into a lunge
// abandoned several seconds ago. The count and the first frame after
// the bell use these same two marks. There is no call to the AI or RNG.
export function standingGuard(f,p){
  const lead=f.duel?.lead||1
  const card=f.duel?.card
  const live=f.opts?.distancia===1&&!!f.ring
  const centre=.884-(live?.081:0)
  const x=p.hip[0]*.16,z=centre+.16*(p.hip[2]-centre)
  const hip=[x,p.hip[1],z]
  const chest=[x,p.chest[1],z]
  const head=[x,p.head[1],z-.046]
  const yaw=-(card?.turn??.32)*lead
  const steps=[-1,1].map(side=>({side,x:x+.158*side,z:z-.134*side*lead,lift:0}))
  const arms=steps.map(({side})=>{
    const front=side===lead,width=card?.width||0
    const height=(card?.guard||0)*(front?1:.24)
    const reach=front?card?.reach||0:0
    return {
      fist:[x+side*((live?.136:.115)+width),chest[1]+.046+height,
        z-.171-(front?.042:0)-reach+side*.07*yaw+(live?.026:0)],
      elbow:[x+side*(.207+.67*width),chest[1]-.173+.58*height,z-.067-.54*reach]
    }
  })
  return {...p,hip,chest,head,yaw,steps,arms,fold:0,face:[0,0,0]}
}
