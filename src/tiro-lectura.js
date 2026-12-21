// Decisiones sin acceso a la mira, la guía de vuelo o el resultado del tiro.
const limit=(n,a,b)=>Math.max(a,Math.min(b,n))
const unit=n=>limit(n,-1,1)
const level=d=>d==='facil'?0:d==='crack'?2:1
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

// Profundidad y ángulo se eligen juntos. La distancia al arco se adapta
// a la dificultad y la barrera puede proteger el primer palo o el rasante.
const chances=[
 ['En la medialuna',.04,.09,3,'salto'],
 ['Perfil abierto',.42,.25,4,'mixta'],
 ['Por afuera',.63,.44,2,'corta'],
 ['Al segundo palo',.36,.54,4,'salto'],
 ['Al borde del área',.17,.03,5,'baja'],
 ['En diagonal',.54,.73,3,'mixta'],
 ['De frente',0,.59,5,'salto'],
 ['Palo del arquero',.27,.37,4,'baja'],
 ['Ángulo cerrado',.69,.79,2,'corta'],
 ['Desde lejos',.18,1,4,'mixta'],
 ['A contrapié',.48,.62,3,'baja'],
 ['Potencia y comba',.29,.95,5,'salto']
]
export const freeKickNames=chances.map(([label])=>label)
const flank=[[18.5,19.5,2],[21.4,12.6,2],[16.9,22.7,3],[25.3,8.4,1],[20.1,17.3,3],[23.8,20.4,2]]
const deep=[[6.2,32.5,5],[.6,30.4,4],[11.7,31,4],[4.6,34.2,3],[14.7,29.4,3],[1.8,32.6,5]]
export function setPiece(kind,index,cycle,diff,side){
 const tier=level(diff),i=Math.max(0,index-1)
 const slot=i+cycle*5
 if(kind==='lateral'||kind==='larga'){
  const [x,z,n]=(kind==='lateral'?flank:deep)[slot%6]
  return {x:x*side,z,n,scheme:n<3?'corta':i%3===1?'baja':'mixta',
   label:kind==='larga'?(x<3?'Larga frontal':'Larga en diagonal'):(z<14?'Cerca del córner':'Falta lateral')}
 }
 if(kind!=='libre')return null
 const [label,slope,depth,count,scheme]=chances[slot%chances.length]
 const z=Math.max(17.4,18.15+tier*.66+depth*(6.3+tier*2.5))
 return {x:side*Math.min(16.3,slope*z),z,n:limit(count+tier-1,2,5),scheme,label}
}

// La memoria pertenece al pateador actual y a esta serie. Una tanda de
// práctica conserva la disposición para poder repetir el mismo experimento.
export function tendency(history=[]){
 const tail=history.slice(-4)
 let weight=0,x=0,low=0
 for(const e of tail){
  weight=weight*.76+1
  x=x*.76+unit(e.x/2.5)
  low=low*.76+Number(e.low)
 }
 return {side:x/Math.max(2,weight),low:weight>1.5&&low/weight>.63}
}
export function wallRole(scheme,i,n,bias){
 if(n<2)return 'salto'
 if((scheme==='baja'||bias.low)&&i===Math.floor(n/2))return 'suelo'
 if(scheme==='mixta'&&i===n-1)return 'cierre'
 if(scheme==='corta'&&i===0)return 'cierre'
 return 'salto'
}

// Un observador estima la curva midiendo la aceleración transversal entre
// dos lecturas. No conoce el vector de giro del motor ni los próximos rebotes.
export function watchFlight(memory,p,v,t,gravity,air,rad){
 const prev=memory.sample
 memory.sample={p:p.clone(),v:v.clone(),t}
 const spin=memory.spin??=v.clone().setScalar(0)
 if(!prev)return spin
 const h=t-prev.t,speed=v.length()
 if(h<=.015||h>.22||speed<5||p.y<rad+.08||v.distanceTo(prev.v)>8){
  spin.setScalar(0);return spin
 }
 const dir=v.clone().add(prev.v).normalize()
 const a=v.clone().sub(prev.v).divideScalar(h)
 a.y+=gravity
 a.addScaledVector(dir,-dir.dot(a))
 const load=limit(a.length()/Math.max(.1,air*speed*speed*.38),0,.84)
 const w=dir.cross(a).normalize().multiplyScalar(Math.atanh(load)*speed/(3.1*rad))
 spin.lerp(w,prev.p.y<rad+.025?.37:.72)
 return spin
}
export function goalRead(diff,kind,screen,prior,age,drifting){
 const i=level(diff),penalty=kind==='penal',cross=kind==='remate'
 const delay=[.315,.225,.166][i]*(penalty?.48:cross?.47:1)+screen+(drifting?.042:0)
 return {delay,interval:[.105,.075,.054][i],
  uncertainty:(drifting?1.65:1)*(1+screen*2.35)*Math.max(.41,1.1-Math.max(0,age-delay)*1.55),
  step:prior.side*(penalty?.49:.265)*[.52,.82,1][i]}
}
export function chooseSave(dx,y,remaining,speed,wet){
 const gap=Math.abs(dx),settle=.14+.026*Number(wet)
 if(gap<.49&&y<1.82)return remaining<.34?'set':'track'
 if(gap<.75&&y>=1.82)return remaining<.39?'jump':'track'
 if(gap<1.74&&y<.59)return remaining<.29?'collapse':'track'
 // Cuando hay tiempo para llegar con pasos cortos, no quemar la estirada.
 const commit=limit(.264+gap/speed*.39+Math.max(0,y-1.67)*.073+settle*.34,.305,.565)
 return remaining<commit?'dive':'track'
}

// Cerrar el ángulo del atacante, sin cruzar el área a ciegas por un centro
// que viaja por encima del alcance de los guantes.
export function defendCross(p,v,runner,x,diff){
 const t=limit((runner.x-p.x)/(Math.abs(v.x)>.4?v.x:.4),0,.72)
 const toward=limit(1-t/.68,0,1)
 const receiver=runner.x+limit((p.x+v.x*t-runner.x)*.26,-.75,.75)
 const near=limit(p.x*.183,-1.89,1.89)
 const high=p.y+v.y*t-4.905*t*t>2.63
 const open=limit(1-Math.abs(x-receiver)/6,0,1)
 const step=toward*open*(high?.24:1)
 return {x:near*(1-toward)+receiver*.36*toward,
  z:1.15+step*(.86+.23*level(diff)),prepare:t<.31}
}

// Si no puede embolsar, orientar la palma hacia la banda menos ocupada.
// Sólo desvía un contacto real y nunca aumenta la energía del rebote.
export function parryAway(p,v,hit,players,diff,wet){
 if(hit.part!=='hand'||hit.vn<6||hit.normal.z<.22||v.z<-.9||v.length()<1.7)return false
 let side=unit(p.x/1.83)
 for(const o of players){
  if(o.red||o.p.z>12)continue
  side-=unit((o.p.x-p.x)/2)*limit(1-distance(o.p,p)/10,0,1)
 }
 const dir=Math.sign(side)||Math.sign(v.x)||1
 const angle=(.14+.071*level(diff))*(hit.finger?.47:1)*(wet?.72:1)
 const speed=v.length(),q=v.clone().normalize()
 const out=q.clone().set(dir,p.y>1.92?.85:.19,.41).normalize()
 const tangent=out.addScaledVector(q,-out.dot(q))
 if(tangent.lengthSq()<.03)return false
 v.copy(q).multiplyScalar(Math.cos(angle)).addScaledVector(tangent.normalize(),Math.sin(angle)).multiplyScalar(speed)
 return true
}

// Cada defensor marca a un rival distinto. El cuarto guarda el espacio
// libre. La asignación inicial se mantiene hasta que se cruzan las carreras.
export function assignMarks(players){
 const free=players.map((o,i)=>o.red?i:-1).filter(i=>i>=0)
 const assignments=players.map(()=>-1)
 for(const a of [1,0,2]){
  free.sort((i,j)=>distance(players[i].p,players[a].p)-distance(players[j].p,players[a].p))
  assignments[free.shift()]=a
 }
 return assignments
}
// Leer las carreras con algo de anticipación. Cada relevo exige una
// mejora clara y un intervalo sin cambios, para evitar idas y vueltas.
export function handoff(players,marks,age,previous){
 if(age<.38||age-previous<.56)return false
 const cost=(i,a)=>{
  const defender=players[i],r=players[a],lead=.22
  const x=r.p.x+lead*(r.velocity?.x||0),z=r.p.z+lead*(r.velocity?.z||0)-.82
  return Math.hypot(x-defender.p.x,z-defender.p.z)+.48*Math.max(0,defender.p.z-z)
 }
 let best=2.1,pair
 for(let i=0;i<marks.length;i++)for(let j=0;j<i;j++){
  const a=marks[i],b=marks[j]
  if(a<0||b<0||distance(players[a].p,players[b].p)>6.4)continue
  const benefit=cost(i,a)+cost(j,b)-cost(i,b)-cost(j,a)
  if(benefit>best){best=benefit;pair=[i,j]}
 }
 if(!pair)return false
 const [i,j]=pair
 ;[marks[i],marks[j]]=[marks[j],marks[i]]
 return true
}

// Disputar un rebote según el tiempo hasta la pelota, teniendo en cuenta
// si el futbolista ya va lanzado o debe cambiar de dirección.
export function looseBall(f){
 return !f.crossed&&!f.goal&&!f.caught&&!!(f.saved||f.post||f.wall||f.block)
}

// Ventana móvil con tope. Sólo un contacto real o una disputa alcanzable
// prolongan la jugada. Un rebote contra el mismo botín no la renueva.
export function inContest(f,players,p,speed,age){
 if(!looseBall(f)||p.z<.26||p.z>19||Math.abs(p.x)>18||age>=7.6)return false
 const near=players.some(o=>o.p.distanceToSquared(p)<(speed<1?3.6:4.6)**2)
 if(speed<1)return near&&age-(f.stillAt??age)<1.24
 return near||age-(f.contactAge??0)<1.9
}
export function canPlay(f,o,age){
 return !f.goal&&!f.crossed&&!f.caught&&(f.touches||0)<5&&
  age-(f.lastTouch??-1)>.095&&age-(o.playedAt??-1)>.41
}
export function race(players,red,b,v,tier,age=Infinity){
 let best=Infinity,winner,point
 for(const [i,o] of players.entries()){
  if(!!o.red!==red)continue
  const vx=o.velocity?.x||0,vz=o.velocity?.z||0
  const top=red?4.69+.46*tier:5.43
  for(let n=1;n<=13;n++){
   const t=n*.073,k=t/(1+.32*t),x=b.x+v.x*k,z=b.z+v.z*k
   const dist=Math.hypot(x-o.p.x,z-o.p.z)
   const along=((x-o.p.x)*vx+(z-o.p.z)*vz)/Math.max(.1,dist)
   const arrival=t+Math.max(0,dist-.49-top*t+.17*(top-along))/top
   if(b.y+v.y*t-4.905*t*t>1.15&&n<13)continue
   const recovery=Math.max(0,(o.playedAt??-1)+.41-age)
   const cost=Math.max(0,-along)*.047+recovery
   const score=arrival+cost-(o.role===(red?'despeje':'rebote')?.125:0)
   if(score<best){best=score;winner=i;point={x:limit(x,-16,16),z:limit(z,.83,17)}}
   if(arrival===t)break
  }
 }
 return {winner,point}
}
export function fieldPlan(players,marks,b,v,kind,side,diff,delivery,age,saved){
 const tier=level(diff),pressure=.34+.27*tier
 const cross=!!delivery&&!delivery.done&&delivery.valid
 const eta=limit((b.z-1.1)/Math.max(1,-v.z),0,.48)
 const ahead={x:limit(b.x+v.x*eta,-6,6),z:limit(b.z+v.z*eta,1.9,14)}
 const shot=kind==='penal',m=players[1].p
 const center=cross?{x:m.x,z:m.z}:ahead
 const run=side*(kind==='pase'?-1:1)
 const near={x:run*(3.03+.38*unit(center.x*run)),z:cross?Math.max(3,center.z-2.75):3.6}
 const far={x:-run*3.45,z:cross?Math.max(4,center.z-.75):5.34}
 const loose=(saved||!cross&&v.z>1.2)&&b.z<18&&b.z>0
 const clear=loose?race(players,true,b,v,tier,age):null
 const follow=loose?race(players,false,b,v,tier,age):null
 return players.map((o,i)=>{
  const match=marks[i],opponent=players[match],target=o.home.clone()
  let role='espera'
  if(loose&&(i===clear.winner||i===follow.winner)){
   const hunt=(o.red?clear:follow).point
   // Llegar por detrás del balón para poder rematar o despejar.
   target.set(hunt.x,0,hunt.z+(o.red?-.34:.34));role=o.red?'despeje':'rebote'
  }else if(loose&&!o.red){
   // Mantener dos líneas de pase distintas sin amontonar a los atacantes.
   const outlet=players.findIndex((mate,j)=>!mate.red&&j!==follow.winner)===i
   const dir=Math.sign(follow.point.x||side||1)
   if(outlet){
    target.set(-dir*2.56,0,limit(follow.point.z-.86,2.65,7.8))
    role='segundo palo'
   }else{
    target.set(dir*.96,0,limit(follow.point.z+2.24,5.64,12.94))
    role='apoyo'
   }
  }else if(loose&&o.red&&match===follow.winner){
   target.set(limit(follow.point.x*.52,-3,3),0,limit(follow.point.z-1.64,.95,6))
   role='cobertura'
  }else if(!o.red){
   const attacksNear=(cross?kind!=='pase':run>0)?i===2:i===0
   const runner=attacksNear?near:i!==1?far:{x:ahead.x*.64,z:shot?7.3:5.3}
   target.set(runner.x,0,runner.z)
   role=attacksNear?'primer palo':i!==1?'segundo palo':'segunda jugada'
  }else if(opponent){
   const rival=opponent.p
   const reach=match===1&&cross?1.62-.57*pressure:.89
   // Ubicarse del lado del arco, con el cuerpo orientado al envío.
   const sx=Math.sign(o.home.x-rival.x)||side
   const anticipate=match===1&&cross?0:.098+.078*pressure
   target.set(rival.x+sx*reach*.77+(opponent.velocity?.x||0)*anticipate,0,rival.z-reach+(opponent.velocity?.z||0)*anticipate)
   if(cross&&match===1){
    // Ganar el lado de la portería antes del salto, sin abandonar
    // la marca para perseguir cada amague del nueve.
    target.x-=.31*side
    target.z-=(kind==='corner'?1.56:1.17)-.52*pressure
   }
   role='marca'
  }else{
   target.set(limit(center.x*.77,-3.4,3.4),0,cross?Math.max(2.4,center.z-3.37):3.15)
   role='cobertura'
  }
  // Interceptar sólo si el balón llegará al alcance del jugador. La colisión
  // se calcula después con el cuerpo animado, nunca se adjudica a distancia.
  if(o.red&&!loose&&age>.11&&b.y<3.45&&b.z>.4){
   const t=limit(((o.p.x-b.x)*v.x+(o.p.z-b.z)*v.z)/Math.max(1,v.x*v.x+v.z*v.z),0,.34)
   const x=b.x+v.x*t,z=b.z+v.z*t,y=b.y+v.y*t-4.905*t*t
   if(t>.156-.068*pressure&&y<2.02&&Math.hypot(x-o.p.x,z-o.p.z)<.32+t*(1.24+1.74*pressure)){
    target.set(x,0,z);role='corte'
   }
  }
  target.x=limit(target.x,-32,32);target.z=limit(target.z,.52,43)
  return {role,target,speed:(o.red?4.62+.52*tier:5.43)+(role==='corte'||loose?.79:0)}
 })
}

// En un centro el nueve compara las líneas de remate desde su posición.
// Un arquero que ya se desplaza deja una opción a contrapié.
export function finishLane(ball,keeper,players,accuracy){
 const goal=1.67+accuracy*.99,depth=Math.max(1,ball.z)
 let best=-Infinity,choice=0
 for(const tx of [-goal,goal,-1.18,1.18,0]){
  const at=z=>tx+(ball.x-tx)*z/depth
  const distance=Math.abs(at(keeper.z)-keeper.x-limit(keeper.vx*.16,-.57,.57))
  let score=Math.min(2.85,distance)-.052*Math.abs(ball.x-tx)-.14*(1-accuracy)*Math.abs(tx)
  for(const o of players){
   if(!o.red||o.p.z>=ball.z||o.p.z<0)continue
   const gap=Math.abs(o.p.x-at(o.p.z))
   score-=2.8*Math.max(0,1-gap/.71)
  }
  if(score>best){choice=tx;best=score}
 }
 return choice
}

// Si cierran el ángulo, buscar un pase atrás a un compañero de cara.
// Evaluar el tramo entero, incluido el recorrido previsto de los marcadores.
export function cutBack(player,ball,players,normal){
 const b=ball.p
 if(Math.abs(b.x)<3.25||b.z>9||b.z>Math.abs(b.x)*1.28)return null
 let best=null,minCost=Infinity
 for(const mate of players){
  if(mate===player||mate.red||mate.p.z<b.z+.42||mate.p.z>11||Math.abs(mate.p.x)>3.7)continue
  const target=mate.p.clone()
  if(mate.velocity)target.addScaledVector(mate.velocity,Math.min(.32,b.distanceTo(mate.p)/12))
  if(target.z<b.z||Math.abs(target.x)>Math.abs(b.x)-1)continue
  const aim=target.sub(b).setY(0),d=aim.length()
  if(d<2.1||d>10.5||aim.dot(normal)<.32*d)continue
  const blocked=players.some(r=>{
   if(!r.red)return false
   const x=r.p.x-b.x+.19*(r.velocity?.x||0),z=r.p.z-b.z+.19*(r.velocity?.z||0)
   const u=limit((x*aim.x+z*aim.z)/(d*d),0,1)
   return Math.hypot(x-u*aim.x,z-u*aim.z)<.72+.32*u
  })
  const cost=Math.abs(mate.p.x)+.41*d
  if(!blocked&&cost<minCost){
   const v=aim.normalize().multiplyScalar(6.9+.55*d).setY(.64+.058*d)
   // El pie puede amortiguar la velocidad entrante antes de redirigirla.
   const impulse=v.sub(ball.v).clampLength(0,14*player.reach)
   if(impulse.dot(normal)<1)continue
   best={impulse,label:'Pase atrás',mate};minCost=cost
  }
 }
 return best
}

// El impulso adicional sólo es posible si el pie alcanza la cara útil
// del balón. Un roce desde el lado opuesto conserva el rebote calculado.
export function secondBall(player,hit,ball,keeper,players,allowPass=true){
 const clear=player.role==='despeje'
 if((!clear&&player.role!=='rebote')||hit.part!=='foot'||player.reach<.31||
    hit.vn>13||ball.p.y>.67||ball.p.z<.35||ball.p.z>17||ball.v.length()>15)return null
 if(!clear&&allowPass){
  const pass=cutBack(player,ball,players,hit.normal)
  if(pass)return pass
 }
 const tx=clear?Math.sign(ball.p.x||player.p.x||1)*21:finishLane(ball.p,keeper,players,.7)
 const aim=ball.p.clone().set(tx-ball.p.x,clear?6.2:Math.min(2.3,.36+.12*ball.p.z),clear?15:-ball.p.z).normalize()
 const alignment=aim.dot(hit.normal)
 if(alignment<.16)return null
 const power=(clear?17.4:15.6)*player.reach*(.46+.54*alignment)
 const impulse=aim.lerp(hit.normal,.16).normalize().multiplyScalar(power)
 return {impulse,label:clear?'Despeje':'Contrarremate'}
}

// La cámara frontal entrega una estimación, no una medición de fuerza.
// Si los dedos o el talón no son fiables se conserva el gesto de tobillo.
export function footSample(lm,world,side,ratio,scale,base=null){
 const right=side==='R',sign=right?1:-1
 const a=right?28:27,h=a+2,t=a+4,other=right?27:28
 const ok=i=>lm[i]&&Number.isFinite(lm[i].x+lm[i].y)&&(lm[i].visibility??1)>.55&&(lm[i].presence??1)>.45
 const A=world?.[a],H=world?.[h],T=world?.[t],support=world?.[other]
 const reliable=ok(h)&&ok(t)&&ok(a)&&H&&T&&A
 const length=reliable?Math.hypot(T.x-H.x,T.y-H.y,T.z-H.z):0
 const directed=length>.082&&length<.42
 const hip=(lm[23].y+lm[24].y)*.5
 const supported=ok(other)&&Number.isFinite(hip)
 const raised=supported&&base!=null?limit(base-(lm[other].y-hip)/scale-.055,0,1):0
 const plant=supported&&Number.isFinite(support?.z)?unit(-support.z/.25):0
 const span=ok(a)&&supported?Math.abs(lm[a].x-lm[other].x)*ratio/scale:.47
 const depth=directed&&supported&&support&&Number.isFinite(support.z-A.z)?limit(support.z-A.z,-.73,.96):0
 return {
  visible:!!directed,depth,raised,span,plant,
  open:directed?unit(sign*(H.x-T.x)/length):0,
  tilt:directed?unit((H.y-T.y)/length):0
 }
}
export function interpretKick(c,threshold,selected,automatic){
 const sign=c.side==='R'?1:-1
 const samples=c.samples||[],valid=samples.filter(s=>s.visible)
 const mean=(a,key)=>a.reduce((n,s)=>n+s[key],0)/Math.max(1,a.length)
 const reliable=valid.length>=2
 const turn=reliable?mean(valid,'open'):0,tilt=reliable?mean(valid,'tilt'):0
 const support=mean(samples,'raised'),span=mean(samples,'span')
 const plant=reliable?mean(valid,'plant'):0
 const balance=1-limit(.57*support+.29*Math.max(0,span-1.29),0,.6)
 const sweep=unit(c.swing/Math.max(c.peak,threshold))
 const advance=limit(Math.max(0,...samples.map(s=>s.depth))-(c.startDepth||0),0,.66)
 const effort=limit((c.peak-threshold*.76)/(threshold*2.03),.11,1)
 const power=limit((effort+.087*advance)*(.61+.39*balance),.1,1)
 let kind=selected
 if(automatic&&reliable){
  if(turn>.36)kind='interior'
  else if(turn<-.31)kind='exterior'
  else if(tilt>.27&&power<.8)kind='picada'
  else if(tilt<-.39&&c.lift<.79)kind='rasante'
  else if(power>.8&&Math.abs(sweep)<.1&&Math.abs(tilt)<.15)kind='nudillos'
  else if(c.lift>1.02&&tilt<-.12)kind='caida'
  else kind='empeine'
 }
 const bend=1.54*sweep+sign*turn*.72
 const side=Math.abs(bend)<.075?0:unit(bend)
 const dip=limit((c.lift-.65)*.52-tilt*.86,-.5,1)
 const quality=limit((c.ankle?(reliable?.965:.85):.66)*balance-.09*Math.abs(sweep),.35,1)
 return {kind,side,dip,power,quality,turn,tilt,sweep,balance,advance,plant,reliable}
}
