import {Vector3} from 'three'
const V=(...a)=>new Vector3(...a)
const up=V(0,1,0),tau=Math.PI*2
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const {sin,cos}=Math
function leg(s){
 return {s,contact:false,anchor:V(),start:V(),foot:V(),toe:V(),home:V(),hand:V()}
}
function create(p,phase){
 return {p:p.clone(),v:V(),last:V(),dir:V(),a:V(),fl:leg(-1),fr:leg(1),phase:phase%1,
  pelvis:V(),chest:V(),hip:V(),spine:V(),speed:0,weight:0,previous:0}
}
// Un ciclo completo comprende dos pisadas. Cada apoyo queda fijo en el mundo.
// Al despegar, el tobillo parte del último apoyo y aterriza bajo el cuerpo futuro.
export function stride(o,p,fwd,r,pace,dt,clock,hands,step){
 const seed=o.ph||0
 let m=o.motion
 const reset=!m||!dt||m.p.distanceToSquared(p)>1.8||clock-m.time>.25
 if(reset)o.motion=m=create(p,.5+.47*sin(seed*1.38))
 m.time=clock
 const follow=1-Math.exp(-dt*18)
 m.last.copy(m.v)
 if(!reset){
  const delta=m.dir.subVectors(p,m.p).setY(0).divideScalar(dt).clampLength(0,8)
  m.v.lerp(delta,follow)
  m.a.lerp(m.last.subVectors(m.v,m.last).divideScalar(dt).clampLength(0,11),follow)
 }else m.v.copy(o.velocity?.lengthSq()?o.velocity:fwd).normalize().multiplyScalar(pace)
 m.p.copy(p)
 const v=m.speed=m.v.length(),run=ease((v-1.35)/3.4),active=ease(v/.78)
 m.dir.copy(v>.08?m.v:fwd).normalize()
 const cross=m.dir.dot(r),sideStep=Math.abs(cross)*active
 const braking=clamp(-m.a.dot(m.dir)/8)
 const frequency=(1.62+.829*ease((v-.19)/1.44)+1.46*ease((v-1.48)/4.05)+.38*sideStep)*(1+.042*sin(seed*3.7))
 // Acortar el tiempo de apoyo cuando el avance excedería el alcance.
 const cycles=frequency*ease(v/.42)
 const limit=.348-.081*sideStep
 const duty=Math.min(.61-.301*run+.045*sideStep,limit*cycles/Math.max(.001,v))
 const stride=clamp(v*duty/Math.max(.001,cycles),0,limit)
 const old=m.phase
 m.phase=(m.phase+cycles*.5*dt)%1
 const beat=m.phase*tau,breath=sin(2.61*clock+seed)+.28*sin(3.83*clock)
 m.weight=active
 const planted=cos(beat-Math.PI*duty)
 m.pelvis.copy(p).addScaledVector(r,-.027*planted*active+.009*breath*(1-active))
 m.pelvis.y=.906+.011*sin(seed*2.27)+.005*breath-.036*active-.033*braking-.028*sideStep
  -(.012+.031*run)*active*cos(2*(beat-Math.PI*duty))
 const twist=active*cos(beat+.22)
 m.chest.copy(fwd).applyAxisAngle(up,twist*(.102+.125*run)+.133*sin(seed)*(1-active))
 m.hip.copy(fwd).applyAxisAngle(up,-twist*(.094+.101*run))
 m.spine.copy(up).addScaledVector(fwd,.117+.036*sin(seed*2.4)+.018*breath)
  .addScaledVector(m.dir,.127*run).addScaledVector(m.a,.016)
  .addScaledVector(r,.031*cos(beat)*active+.039*cos(seed)*(1-active))
 const push=clamp(m.a.dot(m.dir)/8)
 for(const l of [m.fl,m.fr]){
  const s=l.s,t=(m.phase+(s>0?.5:0))%1,t0=(old+(s>0?.5:0))%1
  const swing=clamp((t-duty)/(1-duty))
  const width=.142+.018*cos(seed*1.83)-.053*run+.058*sideStep
  const home=l.home.copy(p).setY(.082).addScaledVector(r,s*width)
   .addScaledVector(fwd,s*.106*cos(seed+.2)*(1-active))
  const landing=t<t0
  if(v<.095){
   l.anchor.copy(home);l.foot.copy(home);l.start.copy(home)
   l.contact=true
  }else if(t<duty){
   if(reset||!l.contact||landing){
    l.anchor.copy(home).addScaledVector(m.dir,stride-v*t*2/cycles)
    if(!reset&&landing&&v>1.04)step?.(l.anchor,v,braking)
   }
   l.foot.copy(l.anchor);l.contact=true
   // La punta termina de empujar mientras el talón ya se eleva.
   l.foot.y+=.053*run*ease((t/duty-.82)/.18)
  }else{
   if(reset)l.start.copy(home).addScaledVector(m.dir,-stride)
   else if(l.contact)l.start.copy(l.foot)
   l.contact=false
   const target=l.toe.copy(home).addScaledVector(m.dir,stride+clamp((1-swing)*v*.11,0,.18))
   const through=ease((swing-.08)/.92)
   l.foot.lerpVectors(l.start,target,through)
   l.foot.addScaledVector(m.dir,-run*.19*sin(Math.PI*swing)*(1-ease(swing)))
   l.foot.addScaledVector(r,s*(.026+.056*sideStep)*sin(Math.PI*swing))
   l.foot.y+=Math.max(0,sin(Math.PI*swing))*(.068+run*(.246+.099*cos(Math.PI*swing))+.036*push)*active
  }
  // Una frenada o cambio brusco de rumbo exige un paso corto de recuperación.
  const dx=l.foot.x-home.x,dz=l.foot.z-home.z,reach=.353+.69*(l.foot.y-.08)
  const excess=1-reach/Math.max(reach,Math.hypot(dx,dz))
  l.foot.x-=dx*excess;l.foot.z-=dz*excess
  l.toe.copy(m.hip).addScaledVector(r,s*(.117-.063*run))
  l.toe.y=-.222+(t<duty?run*(.14-.45*ease((t/duty-.66)/.34)):
   run*(-.31*(1-swing)-.83*sin(tau*swing)*sin(Math.PI*swing)+.16*swing))
  l.toe.normalize()
  const drive=s*twist,guard=o.red?.052:.023
  l.hand.copy(m.pelvis).addScaledVector(r,s*(.256+guard*active+.051*sideStep+.029*braking))
   .addScaledVector(m.chest,.102+active*(.11+drive*(.19+.17*run)))
   .addScaledVector(r,-s*.06*run*Math.max(0,drive))
  l.hand.y+=.014+.021*sin(seed+s+clock*2.5)+active*(.072+.148*run+drive*(.082+.135*run)+.079*braking)
  if(hands)l.hand.copy(hands[s>0?1:0])
 }
 return {pel:m.pelvis,up:m.spine,fwd:m.chest,pfwd:m.hip,
  fl:m.fl.foot,fr:m.fr.foot,tl:m.fl.toe,tr:m.fr.toe,hl:m.fl.hand,hr:m.fr.hand}
}
