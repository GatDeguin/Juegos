const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
export const ramp=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const plus=(a,b,k)=>a.map((x,i)=>x+b[i]*k)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const norm=a=>Math.hypot(...a)
const upper=.326,fore=.391
export const measuredElbow=(shoulder,direction)=>plus(shoulder,direction,upper)

// Cosine of the angle between the two directions towards the wrist.
// Convert measured joint flexion to the avatar's shoulder-to-glove radius.
export const bendRadius=cos=>Math.sqrt(upper*upper+fore*fore+2*upper*fore*cos)

export function shoulderAt(body,side){
  const turn=clamp(body.yaw,-.85,.85)
  return plus(body.chest,[Math.sqrt(1-turn*turn),0,turn],side*.195)
}

// Solve the elbow on the intersection circle of two anatomical segments.
// Both the glove and the elbow use metres in the same space as the ring.
export function solveArm(shoulder,target,pole,side,confidence=0){
  const line=sub(target,shoulder),raw=norm(line)
  const d=clamp(raw,.133,upper+fore-.003)
  const axis=raw>.0001?line.map(x=>x/raw):[0,0,1]
  const pivot=(upper*upper-fore*fore+d*d)/(2*d)
  const height=Math.sqrt(Math.max(0,upper*upper-pivot*pivot))
  const project=v=>plus(v,axis,-dot(v,axis))
  const natural=project([side*.105,-.195,.034])
  const actual=project(sub(pole,shoulder))
  // Do not pull a reliable, flared hook down towards a resting elbow.
  // Near full extension its plane becomes ambiguous, so keep the bias.
  const bend=plus(actual,natural,.23*(1-confidence)+.74*(1-ramp(norm(actual),.02,.15)))
  if(norm(bend)<.0001){
    const backup=project(Math.abs(axis[1])<.88?[0,-1,0]:[side,0,0])
    for(let i=0;i<3;i++)bend[i]=backup[i]
  }
  const elbow=plus(plus(shoulder,axis,pivot),bend,height/norm(bend))
  return {elbow,fist:plus(shoulder,axis,d)}
}
