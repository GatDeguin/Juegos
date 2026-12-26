import heights from './flanks.json'
import {blend,clamp,lerp,path,wall} from './flight.mjs'
import {noise} from './range.js'

// A cross-section of the south or north bank. The two sampled heights
// come from different sides of the Río Fitz Roy (tools/rasante-relieve).
// Keep the launch, ice, waterfall and the opening onto the lake as built.
export function rockFlank(s,j){
 const weight=blend(s,300,340)*(1-blend(s,817,900))
             +blend(s,2200,2290)*(1-blend(s,3550,3640))
 if(!weight)return null
 const i=Math.floor(s/10),t=s/10-i
 const sample=k=>lerp(heights[i][2*j+k],heights[i+1][2*j+k],t)
 const foot=sample(0),shoulder=sample(1)
 const steep=blend(foot+.36*shoulder,118,340)
 const ridge=noise(s/76,11+57*j)
 const dip=(j?-.36:.19)+.35*(ridge-.5)
 const cap=12+.11*shoulder+.067*foot+45*(ridge-.45)
 const sign=j?1:-1,base=path(s)
 return (p,h,b)=>{
  // The exact contact mesh and the collision queries stay together.
  const rise=Math.abs(h)-3.5
  if(rise<=0)return
  const y=h<0?h:3.5+rise/Math.hypot(1,rise/Math.max(9,cap))
  const u=s+dip*y+7*noise(s/43,y/47+j*84)
  const strata=noise(u/22,47*j+y/60)
  const step=noise(u/8,33*j+y/29)
  const fault=blend(strata,.36,.56)
  const recess=blend(step,.33,.51)
  const talus=1-blend(steep+.29*(strata-.5)+.32*(ridge-.5),.08,.61)
  // Oblique joints let a spur extend upwards on one face while a
  // neighbouring chute cuts down to the talus on the opposite bank.
  const joint=noise(.18*u+.026*y,j*23+.042*y)
  const chute=blend(joint,.44,.57)
  const toe=5+14*fault+10*ridge
  const apron=blend(y,toe-3,toe+9)
  const ramp=blend(rise,0,9+13*ridge)
  const groove=ramp*(.35+4*fault+2.5*recess+1.6*step+chute*2.7)
  const slope=h>0?(y-3.5)*(.045+apron*talus*(.69+.94*ridge)):0
  const crown=blend(h,42+39*steep,233)
  const ledge=blend(h,6,36)*(.7+talus)
  const relief=ledge*(5*(step-.5)+12*(strata-.5)+3*(recess-.5)+2*(joint-.5))
  const belt=wall(s,j,clamp(h,-19,3.5),b)
  const tilted=wall(s+dip*rise*.68,j,clamp(h,-21,0),b)
  const rib=lerp(belt,tilted,blend(rise,0,9+strata*12))
  p[0]=lerp(p[0],rib+sign*(slope+groove+crown*118),weight)
  p[1]=lerp(p[1],base+y+relief,weight)
 }
}
