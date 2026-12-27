// Metres in course coordinates. The renderer and the simulation sample the same surface.
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,f)=>a+(b-a)*f
const smooth=t=>t*t*(3-2*t)
function profile(points,linear=false){
  return s=>{
    let i=1
    while(i<points.length-1 && s>points[i][0])i++
    const [a,x]=points[i-1],[b,y]=points[i]
    const t=clamp((s-a)/(b-a))
    return mix(x,y,linear?t:smooth(t))
  }
}
export const end=1280, lip=744, catchAt=758, split=-1.45
export const center=profile([[-15,0],[42,0],[92,16],[142,4],[230,4],[274,21],[315,-2],[365,17],[402,6],[442,-7],[490,3],[533,-10],[572,2],[623,17],[685,0],[805,0],[855,22],[918,4],[966,7],[1010,-11],[1060,-5],[1130,22],[1195,8],[1310,8]])
export const half=profile([[0,3.4],[24,5],[110,4.6],[134,3.25],[225,3.25],[248,4.7],[342,4],[386,2.65],[420,2.55],[443,3.1],[466,2.75],[496,4.4],[521,5.3],[560,4.5],[605,3.6],[665,3.6],[706,4.7],[777,4.7],[800,4],[916,4],[1032,4.6],[1072,5.25],[1172,5.25],[1210,4.3],[1310,4.3]])
export const elevation=profile([[-20,165],[0,162],[13,159],[135,138],[222,111],[270,106],[365,93],[415,89],[469,74],[535,67],[570,64],[621,61],[690,54],[736,46],[762,42],[795,34],[882,19],[1010,10],[1150,4],[1280,0],[1340,0]],true)
export const stairs=s=>s>=135&&s<222||s>=415&&s<469
export const roof=s=>s>=570&&s<795
export const berm=s=>smooth(clamp((s-1050)/30))*smooth(clamp((1158-s)/32))
export const bank=(s,x)=>berm(s)*Math.max(0,-x-1)*.63
export const heading=s=>Math.atan((center(s+2)-center(s-2))/4)
export const grade=s=>Math.atan((elevation(s+2)-elevation(s-2))/4)
export const gap=(s,x)=>s>=lip&&s<catchAt&&x>=split
export const ramps=[90,239,345,480,550,650,846,1016,1198]
export const deck=s=>roof(s)||s<14
export function surface(s,x){
  let y=elevation(s)+bank(s,x)
  if(s>736&&s<=lip&&x>=split)y+=(s-736)*.225
  for(const r of ramps)if(s<=r&&s>r-5)y+=(s-r+5)*.19
  return y
}
// centre of each barricade relative to the course, half-width and height
export const blocks=[
 [72,-2.8,1.65,1.1],[116,2.7,1.9,.9],[260,2.5,2,1.15],[307,-2.5,1.8,.85],
 [357,2.2,1.55,1],[407,-1.8,1.1,1.15],[501,2.8,1.8,1],[527,0,1.4,1.35],
 [586,-2.6,1.7,1],[633,2.5,1.55,.89],[692,-2.65,1.8,1],[817,2.1,1.65,.92],
 [894,-2.7,1.7,1],[945,2.3,1.9,.95],[994,-2.5,1.8,1],[1067,2.9,2.25,1],
 [1176,-2.9,1.95,.88],[1227,2.55,2.05,.9]
]
export const gates=[0,125,233,372,477,566,672,794,883,1030,1168]
export const sector=s=>s<372?0:s<883?1:2
export const zones=['MIRADOR','TEJADOS','RIBERA']
export const drill={start:698,end:794,speed:15}
export function createRace(practice=false){
  const s=practice?drill.start:0
  return {practice,s,x:0,v:practice?drill.speed:0,vx:0,y:elevation(s),vy:0,t:0,lean:0,steer:0,tuck:0,air:false,
    falls:0,best:0,max:0,impact:0,shock:0,nod:0,gate:s,cool:0,reset:0,hold:0,flight:0,jumpAt:0,
    bestAt:0,tram:false,warning:'',hint:0,splits:[],done:false,brake:0,transfer:0,load:0,crank:0}
}
export function cue(r,txt,duration=1.3){r.warning=txt;r.hint=duration}
export function recover(r){
  delete r.fall
  delete r.graze
  delete r.takeoff
  delete r.touchdown
  Object.assign(r,{s:r.gate,x:0,y:elevation(r.gate),v:r.practice?drill.speed:5,vx:0,vy:0,air:false,lean:0,
    steer:0,tuck:0,brake:0,transfer:0,hold:0,load:0,flight:0,cool:.28,reset:0,impact:0,shock:0,nod:0,tram:false})
}
export const fallTime=1.15
function crash(r,reason,kind,side,height=0){
  // Guardar la entrada del golpe. El reloj de carrera también gobierna
  // la caída al pausar, cambiar de cámara o recorrer la repetición.
  delete r.graze
  const hit=kind==='block'?.68:kind==='wall'?.49:kind==='drop'?.96:.48
  r.fall={kind,side:side||1,height,at:r.t,hit}
  r.falls++
  r.reset=fallTime
  cue(r,reason,fallTime)
  return 'fall'
}
// Outside elbow, sleeve and rail radius at rest. Project the outside arm
// at rail height, converting the clearance back to track X on bends.
export function railReach(s,lean,side){
  const outward=Math.max(0,side*lean)
  return (.575*Math.cos(outward)+1.12*Math.sin(outward))/Math.cos(heading(s))
}
export function step(r,u,dt){
  if(r.done)return
  r.t+=dt
  r.hint-=dt
  if(r.reset>0){
    r.reset-=dt
    if(r.reset<=0)recover(r)
    else if(r.t>=r.fall.at+r.fall.hit&&r.t-dt<r.fall.at+r.fall.hit)return 'slide'
    return
  }
  if(r.graze&&r.t-r.graze.at>.32)delete r.graze
  let event
  const prev=r.s, v0=r.v
  const approach=prev>725&&prev<lip&&r.x>=split
  const brake=clamp(u.brake), tuck=brake>.1?0:clamp(u.go)
  r.tuck=mix(r.tuck,tuck,dt*6)
  r.brake=brake
  r.steer=mix(r.steer,clamp(u.turn,-1,1),dt*10)
  const hill=-Math.sin(grade(prev))
  // Rolling resistance, gradient, pedalling, aerodynamic drag and brakes.
  if(!r.air){
    // Power builds as cadence rises. Braking and cornering share grip.
    const cadence=smooth(clamp(r.v/11))
    const drive=(.54+1.56*r.tuck)*(1+cadence*.96)*(1-brake)
    const grip=(deck(prev)?7.9:stairs(prev)?5.4:6.75)*(1-.2*r.steer*r.steer)
    r.v=clamp(r.v+dt*(hill*9.81+drive-(.021-.008*r.tuck)*r.v*r.v-grip*brake-(stairs(prev)?.75:0)),0,19.8)
  }
  const curve=heading(prev+6)-heading(prev-2)
  const slide=r.v*r.v*curve*.019
  const target=r.steer*Math.min(7.2,r.v*.62)-slide
  r.vx=mix(r.vx,target,dt*(r.air?1.8:6.6))
  const turn=clamp(.48*r.steer+curve*.85,-.81,.81)
  const room=half(prev)-Math.sign(turn)*r.x
  r.lean=mix(r.lean,turn*smooth(clamp((room-.575)/1.05)),dt*6)
  const ds=(v0+r.v)*.5*dt*Math.cos(heading(prev))*Math.cos(grade(prev))
  const goal=r.practice?drill.end:end
  r.s=Math.min(goal,prev+ds)
  const bridgeSide=r.x<split
  r.x+=r.vx*dt
  // Past the first metre the ramp and the bridge have separate decks.
  // Do not snap the rider up or down through the side wall.
  if(!r.air&&prev>=737&&prev<lip&&bridgeSide!==(r.x<split)){
    r.x=split+(bridgeSide?-.01:.01)
    r.vx=0
  }
  const side=Math.sign(r.x)
  const limit=half(r.s)-railReach(r.s,r.lean,side)
  if(Math.abs(r.x)>limit){
    // Iniciar la caída en el primer contacto, no al otro lado del borde.
    r.x=side*limit
    if(Math.abs(r.vx)>4.45&&r.v>10&&r.cool<=0){
      if(!r.air)r.y=surface(r.s,r.x)
      return crash(r,'CHOQUE · VOLVÉS AL CONTROL','wall',-side)
    }
    const strike=Math.max(0,side*r.vx)
    if(r.cool<=0&&r.v>3){
      r.graze={at:r.t,force:side*clamp(.23+strike*.19)}
      cue(r,'ROCE · SOLTÁ EL GIRO',.75)
    }
    r.vx=side*Math.min(side*r.vx,-.42*strike)
    r.v*=r.cool>0?Math.exp(-dt*.7):1-clamp(.055+.029*strike,0,.2)
    r.cool=.35
  }
  r.impact*=Math.exp(-9*dt)
  r.cool-=dt
  r.hold=Math.max(0,r.hold-dt)
  if(u.jump&&!r.air&&r.cool<=0){
    if(approach){
      if(!r.hold){r.hold=2.7;event='preload'}
    }
    else{r.air=true;r.vy=4.7+r.v*Math.sin(grade(prev))*.36;r.jumpAt=prev;event='jump'}
  }
  if(prev<lip&&r.s>=lip&&r.x>=split){
    if(r.hold>0&&!r.air){r.air=true;r.jumpAt=lip;r.vy=4.4;r.y=surface(lip,r.x);event='jump'}
    if(!r.air)return crash(r,'SALTÁ EN LA RAMPA O ANDÁ POR LA IZQUIERDA','drop',r.x>1.4?-1:1)
    r.tram=true
  }
  if(!r.air&&ramps.some(d=>prev<d&&r.s>=d)){
    r.air=true;r.vy=1.4+r.v*.13;r.jumpAt=prev;event='jump'
  }
  if(event==='jump'){
    delete r.touchdown
    r.takeoff={at:r.t,kind:r.tram?'tram':u.jump?'manual':'ramp'}
  }
  if(!r.air&&gap(r.s,r.x))return crash(r,'TE SALISTE DEL PUENTE','drop',1)
  const ground=surface(r.s,r.x)
  if(r.air){
    r.vy-=12.8*dt
    r.y+=r.vy*dt
    r.flight=r.s-r.jumpAt
    if(gap(r.s,r.x)&&r.y<elevation(catchAt)-.16)return crash(r,'FALTÓ VELOCIDAD · ACELERÁ ANTES','short',r.x>1.4?-1:1)
    if(!gap(r.s,r.x)&&r.y<=ground&&r.vy<=0){
      if(r.tram&&r.y<ground-.25)return crash(r,'SALTO CORTO · TOMÁ MÁS IMPULSO','short',r.x>1.4?-1:1)
      // Closing speed relative to the supporting surface, not the horizon.
      const rise=(ground-surface(prev,r.x-r.vx*dt))/dt
      r.touchdown={at:r.t,load:clamp((rise-r.vy)*.14)}
      r.air=false;r.impact=clamp(-r.vy*.11);r.cool=.21;r.vy=0;event='land'
      if(r.flight>r.best){r.best=r.flight;r.bestAt=r.t}
      if(r.flight>5)cue(r,'SALTO   '+r.flight.toFixed(1).replace('.',',')+' m')
      r.tram=false
    }
  }
  // Fork compression peaks after contact. The rider's head settles more slowly.
  const transfer=r.air?0:brake*clamp(r.v/9)*(stairs(r.s)?.74:deck(r.s)?1:.88)
  r.transfer=mix(r.transfer,transfer,1-Math.exp(-dt*(transfer>r.transfer?17:9)))
  r.shock=mix(r.shock,r.impact,1-Math.exp(-dt*23))
  const tilt=r.air?clamp(r.vy*.011,-.067,.046):-.068*r.shock
  r.nod=mix(r.nod,tilt,1-Math.exp(-dt*(r.air?23:12)))
  // Compress as soon as the jump is requested and keep the pedals level in flight.
  const preparing=r.hold>0&&!r.air&&prev<lip&&r.x>=split
  r.load=mix(r.load,preparing?1:0,1-Math.exp(-dt*(preparing?23:31)))
  if(!r.air){
    r.y=ground
    if(preparing)r.crank+=Math.atan2(-Math.sin(2*r.crank),Math.cos(2*r.crank))*.5*(1-Math.exp(-dt*14))
    else r.crank+=dt*Math.min(9.1,r.v*1.73)*(1-r.brake)
  }else r.hold=0
  for(const [d,x,w,h] of blocks){
    if(Math.abs(d-r.s)<.88&&Math.abs(r.x-x)<w+.28&&r.y<ground+h-.14)
      return crash(r,'OBSTÁCULO · VOLVÉS AL CONTROL','block',-Math.sign(x)||Math.sign(r.x)||Math.sign(r.vx),h)
  }
  if(r.s>=lip&&r.s<catchAt&&r.x<split&&!r.air)r.v=Math.min(9,r.v)
  for(const g of gates)if(prev<g&&r.s>=g){
    r.gate=g
    if(g===372||g===883)r.splits.push(r.t)
    event='gate'
  }
  r.max=Math.max(r.max,r.v)
  if(r.s>=goal){r.done=true;return 'finish'}
  return event
}
export function guidance(r){
  if(r.reset>0)return r.warning
  if(r.s>696&&r.s<lip){
    if(r.x<split)return 'DESVÍO · SEGUÍ A LA IZQUIERDA'
    if(r.v<10&&r.s<734)return '← PUENTE   /   ACELERÁ PARA SALTAR'
    if(r.hold)return 'SALTO LISTO'
    return r.s>725?'¡SALTÁ AHORA!':'← PUENTE   /   SALTÁ EN '+Math.max(1,Math.ceil(725-r.s))+' M'
  }
  if(r.s>489&&r.s<526)return 'ESQUIVÁ LA FUENTE'
  if(r.s>1240)return 'META   '+Math.ceil(end-r.s)+' m'
  return r.hint>0?r.warning:''
}
