// Rigid hair at the crown, skinweights transferred from the actual nape.
const step=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export const fit=[.09872,.04455,-.03622,1.19844,1.32961,.00982,1.14017,1.32653,.01628,.06365]
export function rootLine(x,y,z,profile=fit){
  const rear=(1-step(y,1.283,1.34))*(1-step(z,.012,.063))
  if(!rear)return [1,1]
  const d=Math.hypot(x,z-.067)
  const u=Math.abs(x)/Math.max(.001,d)
  const h=step(y,profile[3],profile[4])
  const scalp=profile[0]+h*(profile[1]+profile[2]*u*u)+profile[5]*step(1.2-y,0,.081)
  const layer=.0029+.0052*step(y,1.226,1.321)
  const width=1+rear*((scalp+layer)/d-1)
  const skull=step(y+profile[8]*u**3,profile[6],profile[7])+profile[9]*step(1.22-y,0,.045)
  return [width,1-rear*(1-Math.min(1,skull))]
}

// In the short cut, restore the stand-off at the temples. In the longer
// one, bring the overhanging ends closer to the roots without compressing
// the whole fringe or moving the back of the head.
export const combFit=[.004164,.068312,1.370783,.050432,.04106,.245469,.877515,.135,.008505,0]
export function cutProfile(cut,x,y,z,fit=combFit){
  if(cut===1){
    const r=((z-fit[1])/fit[4])**2+((y-fit[2])/fit[3])**2
    x+=Math.sign(x)*fit[0]*Math.exp(-r)*step(Math.abs(x),.072,.103)
  }
  if(cut===2&&z>fit[5]){
    const t=z-fit[5],u=Math.min(t/fit[8],1)
    const ease=t*u*(1-.5*u)
    z-=fit[6]*(t-ease*.47)*Math.exp(-(x*x)/(fit[7]**2))
    y+=fit[9]*step(t,0,.014)*(1-step(y,1.38,1.424))
  }
  return [x,y,z]
}
