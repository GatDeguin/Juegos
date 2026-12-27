import {Vector3} from 'three'
const V=(...a)=>new Vector3(...a)
const up=V(0,1,0),tau=Math.PI*2
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const {sin,cos}=Math
// Medidas del esqueleto en metros, constantes durante toda la serie.
// No escalamos la raíz: los tacos, la pelota y el piso comparten coordenadas.
export function physique(id){
 const height=sin(2.39*id+.7),build=cos(id*4.13),ratio=sin(id*3.73+.83)
 const legs=.87+.039*height+.015*ratio
 const thigh=legs*(.505+.014*cos(id*1.73))
 const reach=.56+.026*height+.013*build
 return {thigh,shin:legs-thigh,lift:legs-.87,hip:.095+.007*build+.003*height,
  spine:.52+.024*height-.014*ratio,shoulder:.20+.012*build+.005*height,
  upper:reach*.535,lower:reach*.465,foot:.2+.008*height,
  cadence:Math.sqrt(.87/legs),drive:1+.048*build-.027*height}
}

// Una proyección breve anticipa el cruce de dos carreras. El último tramo
// de un duelo conserva el espacio para disputar la pelota con el pie.
const desired=V(),away=V(),dv=V(),oldVelocity=V()
// La anticipación sola no alcanza cuando dos jugadores llegan al mismo
// punto. Sacar al corredor de la zona de contacto y anular únicamente
// la velocidad hacia el otro conserva el desplazamiento tangencial.
function separate(o,others){
 for(let pass=0;pass<3;pass++){
  let touched=false
  for(const a of others){
   if(a===o)continue
   const clear=.22+(o.shape?.shoulder||.2)+(a.shape?.shoulder||.2)
   away.subVectors(o.p,a.p).setY(0)
   if(away.lengthSq()>=clear*clear)continue
   const d=away.length()
   if(d>1e-6)away.divideScalar(d)
   else if(o.velocity.lengthSq()>.00001)away.copy(o.velocity).normalize().negate()
   else away.set(1,0,0)
   o.p.addScaledVector(away,clear-d)
   const inward=o.velocity.dot(away)
   if(inward<0)o.velocity.addScaledVector(away,-inward)
   touched=true
  }
  if(!touched)break
 }
}

// Acotar sólo la extensión del botín que va a cortar el pase. El pie de
// apoyo del defensor y los dos del rival conservan sus anclajes.
export function contestFoot(boot,owner,field){
 for(const a of field){
  if(a===owner||a.p.distanceToSquared(owner.p)>2.56)continue
  for(const foot of [a.J.la,a.J.ra]){
   away.subVectors(boot,foot)
   if(away.lengthSq()>=.18*.18)continue
   if(away.lengthSq()<1e-6)away.subVectors(owner.p,a.p).setY(0)
   boot.copy(foot).addScaledVector(away.normalize(),.18)
   boot.y=Math.max(.081,boot.y)
  }
 }
}

export function pursue(o,target,top,dt,others){
 const vel=o.velocity??=V(),body=o.shape
 const distance=desired.subVectors(target,o.p).setY(0).length()
 const speed=vel.length(),acc=(o.role==='corte'?11.2:8.65)*(body?.drive||1)
 const align=desired.normalize().dot(vel)/Math.max(.1,speed)
 const cut=clamp((.71-align)*ease(speed/4))
 const close=['rebote','despeje','corte'].includes(o.role)
 const pace=Math.min(top*(1-.46*cut),Math.sqrt(14.8*Math.max(0,distance-(close?.014:.063))))
 desired.multiplyScalar(pace)
 if(others)for(const other of others)if(other!==o){
  away.subVectors(o.p,other.p).setY(0)
  const gap=away.length()
  if(gap>3.8||gap<.001)continue
  dv.subVectors(vel,other.velocity)
  const near=clamp(-away.dot(dv)/Math.max(.01,dv.lengthSq()),0,.34)
  const min=close?.664:.81
  if(gap<min)desired.addScaledVector(away,(min-gap)*8.9/gap)
  if(near>.015){
   away.addScaledVector(dv,near)
   const len=away.length()
   if(len<min+.19){
    if(len<.04)away.set(-dv.z,0,dv.x)
    const amount=(min+.19-len)*(1-.84*near/.34)*(close?1.6:3.65)
    desired.addScaledVector(away.normalize(),amount)
   }
  }
 }
 o.cut=cut
 oldVelocity.copy(vel)
 dv.copy(desired).sub(vel)
 const stop=vel.dot(dv)<0
 vel.add(dv.clampLength(0,dt*(stop?11.8:acc))).setY(0)
 o.p.addScaledVector(oldVelocity,dt*.5).addScaledVector(vel,dt*.5)
 if(others&&dt>0)separate(o,others)
 return vel.length()
}

// Los tiempos y alturas sorteados de la barrera se conservan. Varían la
// preparación, el impulso de cada tobillo y la absorción tras el vuelo.
export function wallMotion(t,height,drive,seed,grounded){
 const duration=Math.sqrt(8*height/9.81),u=clamp(t/duration)
 const lead=sin(seed*2.1+drive*4.5)
 const prep=.23+.065*lead+.06*(drive-1)
 const load=ease((t+prep)/(prep*.54))*(1-ease(1+t/(prep*.46)))
 const landing=t-duration,settle=.215+.065*cos(seed+drive*5)
 const absorb=sin(Math.PI*clamp(landing/settle))
 const crouch=grounded?.104*ease((t+.166)/.15)*(1-ease((t-.36)/.3)):
  load*(.116-.02*lead)+absorb*(.069+.084*height)
 const tuck=grounded?0:sin(Math.PI*u)
 const heel=side=>grounded?0:
  (.026+.014*side*lead)*ease((t+.063+.024*side*lead)/.077)*(1-ease(t/.117))+
  (.022-.017*side*lead)*ease((landing+.088)/.07)*(1-ease((landing+.012)/.086))
 return {duration,crouch,tuck,up:grounded?0:4*height*u*(1-u),left:heel(-1),right:heel(1),load,absorb}
}

// Un solo salto con carga y recepción. El perfil de la carrera entrega
// posición y velocidad de la misma curva para los anclajes del paso.
export function goalMotion(t,style){
 const u=clamp(t/2),jump=style==='salto',slide=style==='rodillas'
 const launch=t-2.22,a=clamp(launch/.51)
 const kneel=slide?ease((t-1.19)/.35)*(1-ease((t-3.16)/.73)):0
 const height=jump?.5*9.81*.51*.51*a*(1-a):0
 const absorb=jump?.108*sin(Math.PI*clamp((launch+.23)/.23))+
   .124*sin(Math.PI*clamp((launch-.51)/.31)):0
 const lift=style==='avion'?.16:slide?1.15:1.63
 const spread=ease((t-lift)/.49)*(1-ease((t-(style==='avion'?2.1:2.86))/.89))
 return {u,distance:9*ease(u),speed:27*u*(1-u),height,kneel,absorb,spread}
}

function leg(s){
 return {s,contact:false,plant:V(),anchor:V(),start:V(),foot:V(),toe:V(),home:V(),hand:V()}
}
function create(p,phase){
 return {p:p.clone(),v:V(),last:V(),dir:V(),a:V(),fl:leg(-1),fr:leg(1),phase:phase%1,
  previousDir:V(),turn:0,pelvis:V(),chest:V(),hip:V(),spine:V(),speed:0,weight:0,previous:0}
}
// Un ciclo completo comprende dos pisadas. Cada apoyo queda fijo en el mundo.
// Al despegar, el tobillo parte del último apoyo y aterriza bajo el cuerpo futuro.
export function stride(o,p,fwd,r,pace,dt,clock,hands,step){
 const seed=o.ph||0,shape=o.shape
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
 // Los hombros conducen el giro, la pelvis los sigue y el pie apoya antes de pivotar.
 const yawRate=reset?0:Math.atan2(m.previousDir.z*fwd.x-m.previousDir.x*fwd.z,m.previousDir.dot(fwd))/dt
 m.previousDir.copy(fwd)
 m.turn+=(clamp(yawRate/5,-1,1)-m.turn)*(1-Math.exp(-dt*12))
 const pivot=Math.abs(m.turn),load=Math.max(o.cut||0,pivot*.62)*active
 const cross=m.dir.dot(r),sideStep=Math.abs(cross)*active
 const braking=clamp(-m.a.dot(m.dir)/8)
 const frequency=(1.62+.829*ease((v-.19)/1.44)+1.46*ease((v-1.48)/4.05)+.38*sideStep)*(1+.042*sin(seed*3.7))
 // Acortar el tiempo de apoyo cuando el avance excedería el alcance.
 const cycles=frequency*(shape?.cadence||1)*ease(v/.42)*(1+.12*load+.074*braking)
 const limit=.348-.081*sideStep-.052*load
 const duty=Math.min(.61-.301*run+.045*sideStep,limit*cycles/Math.max(.001,v))
 const stride=clamp(v*duty/Math.max(.001,cycles),0,limit)
 const old=m.phase
 m.phase=(m.phase+cycles*.5*dt)%1
 const beat=m.phase*tau,breath=sin(2.61*clock+seed)+.28*sin(3.83*clock)
 m.weight=active
 const planted=cos(beat-Math.PI*duty)
 m.pelvis.copy(p).addScaledVector(r,-.027*planted*active+.009*breath*(1-active))
 m.pelvis.y=.906+(shape?.lift??.011*sin(seed*2.27))-.045*load+.005*breath-.036*active-.033*braking-.028*sideStep
  -(.012+.031*run)*active*cos(2*(beat-Math.PI*duty))
 const twist=active*cos(beat+.22)
 m.chest.copy(fwd).applyAxisAngle(up,twist*(.102+.125*run)+.133*sin(seed)*(1-active)+.143*m.turn)
 m.hip.copy(fwd).applyAxisAngle(up,-twist*(.094+.101*run)-.11*m.turn)
 m.spine.copy(up).addScaledVector(fwd,.117+.036*sin(seed*2.4)+.018*breath)
  .addScaledVector(m.dir,.127*run).addScaledVector(m.a,.016).addScaledVector(r,-m.turn*(.062+.082*run))
  .addScaledVector(r,.031*cos(beat)*active+.039*cos(seed)*(1-active))
 const push=clamp(m.a.dot(m.dir)/8)
 for(const l of [m.fl,m.fr]){
  const s=l.s,t=(m.phase+(s>0?.5:0))%1,t0=(old+(s>0?.5:0))%1
  const swing=clamp((t-duty)/(1-duty))
  const width=.142+load*.033+(shape?shape.hip-.095:0)+.018*cos(seed*1.83)-.053*run+.058*sideStep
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
  // Mientras los tapones están clavados no arrastrar la punta con la cadera.
  l.toe.copy(m.hip).addScaledVector(r,s*(.117-.063*run))
  if(!l.contact||reset||landing||v<.095||!l.plant.lengthSq())l.plant.copy(l.toe)
  else l.toe.lerp(l.plant,1-ease((t/duty-.68)/.32))
  l.toe.y=-.222+(t<duty?run*(.14-.45*ease((t/duty-.66)/.34)):
   run*(-.31*(1-swing)-.83*sin(tau*swing)*sin(Math.PI*swing)+.16*swing))
  l.toe.normalize()
  const drive=s*active*cos(beat-.13),guard=(o.red?.052:.023)+.073*load
  l.hand.copy(m.pelvis).addScaledVector(r,s*(.256+guard*active+.051*sideStep+.029*braking))
   .addScaledVector(m.chest,.102+active*(.055+drive*(.146+.093*run)))
   .addScaledVector(r,-s*.06*run*Math.max(0,drive))
  l.hand.y+=.014+.07*load+.021*sin(seed+s+clock*2.5)+active*(.084+.177*run+drive*(.071+.097*run)+.079*braking)
  if(hands)l.hand.copy(hands[s>0?1:0])
 }
 return {pel:m.pelvis,up:m.spine,fwd:m.chest,pfwd:m.hip,
  fl:m.fl.foot,fr:m.fr.foot,tl:m.fl.toe,tr:m.fr.toe,hl:m.fl.hand,hr:m.fr.hand}
}
