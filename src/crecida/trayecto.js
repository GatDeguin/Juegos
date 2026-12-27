// El mismo eje en metros para terreno, agua, camino, ida y vuelta.
export const FIN=384, RIO=192, LIMITE=2.08
export const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export const mix=(a,b,t)=>a+(b-a)*t
export const approach=(x,y,rate,dt)=>mix(x,y,1-Math.exp(-rate*dt))
export function seed(i){
  return ()=>{i=(Math.imul(i,1664525)+1013904223)>>>0;return i/4294967296}
}
const {abs,sin,cos}=Math
export const delta=s=>abs(s-RIO)
export function center(s){
  const f=smooth((delta(s)-12)/40)*smooth(Math.min(s,FIN-s)/38)
  return f*(6.5*sin(s*.052)+2.9*sin(s*.107+1)+1.2*cos(s*.15))
}
export function grade(s){
  const f=smooth((delta(s)-10)/58)
  return f*(3.85+smooth(Math.min(s,FIN-s)/55)*(1.63*sin(.084*s)+.55*cos(.143*s)+.22*cos(s*.22)))
}
export const yaw=s=>-Math.atan((center(s+1)-center(s-1))/2)
export const slope=s=>Math.atan((grade(s+1)-grade(s-1))/2)
export function ground(s,x){
  const edge=smooth((abs(x)-2.5)/6)
  return grade(s)-2.25*smooth((10-delta(s))/3.5) +
    edge*smooth((delta(s)-9)/12)*smooth(Math.min(s,FIN-s)/22)*
    (1.06+sin(x*.58+s*.07)*1.3+cos(s*.26+x*.11)*.63+.17*sin(x*1.7+s*.83)+2.3*smooth((abs(x)-7)/10))
}
export const obstacles=[
  // El signo indica el lado físico bloqueado en el camino, sin importar el sentido del viaje.
  [35,1,'tronco'],[71,-1,'roca'],[108,0,'rama'],[138,1,'roca'],
  [242,-1,'tronco'],[277,1,'roca'],[313,0,'rama'],[350,-1,'tronco']
].map(([s,side,kind])=>({s,side,kind}))
export const lamps=[5,48,87,125,163,180,204,221,259,296,335,372]
export const DESIERTO=640
export const dryObstacles=[56,-101,155,-211,-288,336,-420,462,522,-592].map(n=>({s:abs(n),side:Math.sign(n),kind:'roca'}))
export const titles={botiquin:'Medicinas',rescate:'Rescate'}
export function ride(mission='rescate'){
  const dry=mission==='botiquin'
  return {mission,dry,finish:dry?DESIERTO:FIN,stage:'viaje',dir:1,s:0,x:0,speed:0,pace:0,effort:1,clock:0,phase:0,
    limit:dry?148:202,duck:0,hold:0,needLift:false,wait:0,turn:0,boarding:0,
    guide:null,committed:false,roll:0,load:0,impact:0,push:0,steps:beats(0),skips:0,clear:0,stalled:false,blocked:false,exhausted:false,passed:0,tip:'',notice:'',until:0}
}
export const left=g=>Math.max(0,g.limit-g.clock)
export const water=g=>-1.53+1.65*clamp(g.clock/g.limit)
export const ended=g=>['ganada','perdida'].includes(g.stage)
export const destination=g=>g.dir>0?g.finish-g.s:g.s
export function next(g){
  let target=null
  for(const ob of g.dry?dryObstacles:obstacles){
    const d=(ob.s-g.s)*g.dir
    if(d> -1.45&&d<34&&(!target||d<target.d))target={...ob,d}
  }
  return target
}
// Mismos cuatro apoyos para animación, mezcla y huellas. Orden de patas en el GLB.
export function stride(speed){
  const trot=smooth((speed-2.58)/1.26),fast=smooth((speed-5.7)/1.9)
  // Al acelerar el caballo alarga el tranco. La frecuencia deja de crecer tan rápido.
  return {trot,fast,length:mix(mix(1.36+.46*speed,2.32+.23*speed,trot),2.16+.273*speed,fast)}
}
export function beats(speed){
  // Delantera izq., delantera der., trasera izq., trasera der.
  const {trot,fast}=stride(speed)
  return [.25,.75,.01,.51].map((walk,i)=>mix(mix(walk,[.48,.98,.01,.51][i],trot),[.37,.55,.01,.19][i],fast))
}
export function footing(g,s=g.s,x=g.x){
  if(g.dry)return (s>235&&s<275||s>358&&s<397)?'arena':'polvo'
  if(delta(s)<10)return 'madera'
  return depth(s,x)>.45?'charco':'barro'
}
export function depth(s,x){
  const rut=abs(abs(x+.19*sin(-s*1.8))-1.17)
  return puddle(s,x)+.32*(1-smooth((rut-.12)/.6))
}
export function puddle(s,x){
  return .36*sin(.92*s+.8*x)+.28*cos(.73*s-2.1*x)+.18*sin(.27*s+3.3*x)
}
function notice(g,text,duration=2){
  g.notice=text;g.until=g.clock+duration
}
function finish(g,result,emit){
  g.stage=result;g.speed=0;g.tip='';emit(result)
}
export function tick(g,input,dt,emit=()=>{}){
  if(ended(g))return
  g.clock+=dt
  g.phase+=dt
  g.tip='';g.guide=null
  g.impact*=Math.exp(-dt*17)
  g.push*=Math.exp(-dt*8)
  g.roll=approach(g.roll,0,5,dt)
  g.load=approach(g.load,0,5,dt)
  if(left(g)<=0){finish(g,'perdida',emit);return}
  const dx=clamp(input.x??0,-1,1)
  g.duck=approach(g.duck,+!!input.down,11,dt)
  if(g.stage==='casa'){
    if(g.needLift){
      g.tip='Levantá la cabeza antes de ayudar'
      if(!input.down)g.needLift=false
      return
    }
    g.tip=g.mission==='botiquin'?'Bajá la cabeza para entregar el botiquín':'Bajá la cabeza para ayudar a subir'
    g.hold=clamp(g.hold+dt*(input.down?.95:-1.8))
    if(g.hold>=1){
      g.stage=g.mission==='botiquin'?'entrega':'sube'
      g.phase=0;emit(g.stage)
    }
    return
  }
  if(g.stage==='entrega'){
    g.tip='Reciben las medicinas'
    if(g.phase>=1.65)finish(g,'ganada',emit)
    return
  }
  if(g.stage==='sube'){
    g.boarding=clamp(g.phase/5)
    g.tip=g.boarding<.62?'Esperá junto a la casa':'Sube a la grupa'
    if(g.boarding===1){g.stage='giro';g.phase=0;emit('pasajero')}
    return
  }
  if(g.stage==='giro'){
    g.tip='Ya somos dos. Volvamos al puesto.'
    g.turn=smooth(g.phase/3.5)
    if(g.turn===1){g.dir=-1;g.stage='viaje';g.phase=0;g.hold=0;g.passed=0;g.warning=null;emit('regreso')}
    return
  }
  if(g.stage==='baja'){
    g.tip='Llegamos al puesto'
    if(g.phase>3.1)finish(g,'ganada',emit)
    return
  }

  const d=destination(g), river=(RIO-g.s)*g.dir, ob=next(g)
  const nearBridge=!g.dry&&river<27&&river> -12
  const width=g.dry?LIMITE:LIMITE-(LIMITE-1.08)*smooth((19-delta(g.s))/8)
  if(!ob)g.committed=false
  if(ob&&ob.d<2.4&&(ob.side?g.x*ob.side<=-.68:g.duck>.59))g.committed=true
  let aim=dx*width*g.dir*smooth(d/9)
  if(g.committed){
    if(ob.side)aim=-ob.side*Math.max(.74,-aim*ob.side)
    else g.duck=Math.max(.64,g.duck)
  }
  const prevX=g.x
  g.x=clamp(approach(g.x,aim,6.6,dt),g.x-dt*4.1,g.x+dt*4.1)
  g.roll+=clamp((g.x-prevX)*g.dir,-dt*4,dt*4)*1.28
  // Agotar el galope exige unos segundos de recuperación, incluso manteniendo el gesto.
  if(g.exhausted&&g.effort>.43)g.exhausted=false
  const gallop=input.fast&&!input.slow&&!g.exhausted&&!nearBridge&&d>11
  const speed=input.slow?2.18:gallop?(g.dir>0?12.8:10.6):g.dir>0?5.2:4.82
  let target=speed,stop=Infinity
  g.blocked=false
  const sand=g.dry&&footing(g)==='arena'
  if(g.dry&&!sand){
    const bank=[235,358].find(v=>v>=g.s&&v-g.s<17)
    if(bank){g.guide={d:bank-g.s,kind:'arena',safe:input.slow}
      g.tip=input.slow?'Arena · Mantené el paso':'Arena suelta · Alejate un poco'}
  }
  if(sand){
    g.tip=input.slow?'Pisada firme sobre la arena':'Arena suelta · Alejate para ir al paso'
    if(!input.slow){target=1.68;g.effort=clamp(g.effort-.115*dt)}
  }
  if(nearBridge){
    target=Math.min(target,4.15)
    g.guide={kind:'puente',side:0,d:river-10,safe:abs(g.x)<=.83}
    if(river>10){
      g.tip=input.slow?'Puente · Mantené el centro':'Puente · Alejate para ir al paso'
      if(abs(g.x)>.83){
        stop=river-11.4
        g.tip='Centrate para entrar al puente'
      }
    }else{
      g.tip='Madera mojada · Echate atrás para ir al paso'
      if(input.slow)g.tip='Al paso · Mantené el centro'
      // El caballo conserva el apoyo al cruzar una junta. Una medida aislada no es un resbalón.
      g.hurry=input.slow?0:(g.hurry||0)+dt
      if(g.hurry>.38&&river<8&&river> -9&&g.passed===0){g.wait=.72;g.passed=1;g.skips++;emit('patina')}
      if(g.wait>0)g.tip='Resbalón · Aflojá el ritmo'
    }
  }else g.hurry=0
  if(ob){
    const branch=ob.side===0
    const safe=g.committed||(branch?g.duck>.59:ob.side*g.x<=-.68)
    g.guide={kind:ob.kind,d:ob.d,safe,side:-ob.side*g.dir}
    const toLeft=ob.side*g.dir>0
    g.tip=branch?'Rama baja · Bajá la cabeza':toLeft?'← Pasá por la izquierda':'Pasá por la derecha →'
    if(safe)g.tip=branch?'Seguí agachado':toLeft?'← Mantené la izquierda':'Mantené la derecha →'
    if(!safe)stop=ob.d-2.34
    if(!safe&&ob.d>2.4&&ob.d<13&&g.warning!==ob.s){
      g.warning=ob.s;emit('aviso',branch?0:-ob.side*g.dir)
    }
  }
  if(stop<Infinity){
    target=Math.min(target,Math.sqrt(Math.max(0,11*stop)))
    if(stop<.06){
      g.blocked=true
      if(!g.stalled){g.skips++;emit('alto')}
    }
  }
  if(g.stalled&&!g.blocked){emit('retoma');notice(g,'Camino libre · Seguimos',1.15)}
  g.stalled=g.blocked
  if(d<14)target=Math.min(target,Math.sqrt(6*d))
  g.wait=Math.max(0,g.wait-dt)
  if(g.wait>0)target=.9
  const oldSpeed=g.speed
  g.speed+=clamp(target-g.speed,-8.3*dt,4.6*dt)
  const advance=Math.min(g.speed*dt,d,Math.max(0,stop))
  if(g.blocked)g.speed=advance/dt
  g.load+=clamp(g.speed-oldSpeed,-dt*9,dt*5)*.81
  g.s+=advance*g.dir
  if(ob&&ob.d-advance<=-1.45){g.clear++;emit('libre');g.committed=false}
  g.effort=clamp(g.effort+dt*(gallop&&g.speed>6?-0.083:input.slow?.155:.060))
  if(g.effort===0&&!g.exhausted){g.exhausted=true;notice(g,'Dejá que recupere el aliento');emit('resopla')}
  const before=g.pace,step=stride(g.speed)
  g.pace+=advance/step.length
  // Cruzar un apoyo una sola vez, aun cuando cambia la duración de la zancada.
  const newStride=Math.floor(before)!==Math.floor(g.pace)
  const beatsNow=newStride?beats(g.speed):g.steps
  for(let j=0;j<4;j++){
    if(Math.floor(before-g.steps[j])<Math.floor(g.pace-beatsNow[j])){
      g.impact=Math.min(1,g.impact+(.36+.37*step.fast+.23*step.trot)*(j<2?1:.66))
      g.push=j%2?1:-1
      emit('casco',j)
    }
  }
  g.steps=beatsNow
  if(destination(g)<.012){
    g.s=g.dir>0?g.finish:0;g.x=0;g.speed=0;g.phase=0
    g.stage=g.dir>0?'casa':'baja';g.needLift=!!input.down;emit('llega')
  }
}
