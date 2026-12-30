// Pasajeros bajo la responsabilidad de Vector. La multitud lejana no
// interviene en el rescate. Mantener las decisiones en la simulación.
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
const damp=(x,to,rate,dt)=>x+(to-x)*(1-Math.exp(-rate*dt))

// Diferenciar incluso a las dos personas del mismo andén. El que cruza
// alcanza su puesto antes de que Vector pueda abrir fuego en ese sector.
const roles={
  0:'call',1:'dash/brace',5:'brace',6:'call/dash',7:'guide',8:'brace',
  12:'dash/guide',13:'call',14:'guide',16:'brace',19:'guide/dash',
  21:'call',23:'brace/dash'
}
function start(g,u){
 const index=g.sector.index
 const pair=roles[index]?.split('/')??[]
 const second=u.sign===(index%2?-1:1)?0:1
 const role=pair[second]??(second?'brace':'call')
 const seed=(index*13+u.variant*5+second*7)%17/16
 // Los índices del pelotón sólo daban cuatro pasajeros en toda la campaña.
 // Separar el reparto del tiempo de reacción y de la cápsula de rescate.
 const timing=u.variant
 // La diferencia entre los dos viajeros es impar y no repite ni el
 // accesorio (5), ni la cabeza (6), ni el tejido (8) del primero.
 u.variant=index*7+(second?14:3)
 return {role,seed,timing,side:u.sign,turn:0,pivot:0,step:0,reach:0,call:0,shock:0,fear:0,
   recoil:0,haze:0,dazzled:0,nod:0}
}

export function panic(g,u,dt){
 const p=u.panic??=start(g,u)
 const {role,seed}=p
 u.run=0
 if(g.reduced){
  u.x=u.anchor
  u.duck=role==='brace'?.42:.21
  p.call=role==='call'?.89:0
  return
 }
 if(role==='dash'&&g.phase==='travel'){
  const phase=(g.progress-.075-seed*.117)/.631,q=sat(phase)
  const length=1.29+.48*seed,done=ease(q)
  const x=u.anchor-p.side*length*(1-done)
  // El primer cuadro ya mira hacia el amparo. Al frenar vuelve a buscar
  // al jugador. El ciclo de apoyos mide distancia, no tiempo de render.
  const facing=Math.atan2(g.camera.x-x,g.camera.z-u.z)
  p.pivot=ease((phase-.758)/.51)
  p.turn=(p.side*Math.PI*.5-facing)*(1-p.pivot)
  p.step=length*done*Math.PI/.718
  u.run=dt>0?sat(Math.abs(x-u.x)/(dt*2.91)):0
  u.x=x
  u.duck=.07+.41*ease((q-.77)/.23)
  return
 }
 u.x=u.anchor
 p.turn=0
 let threat=0,shock=0,away=0
 for(const v of g.units){
  if(v.friend||v.age<.09+.29*seed||!v.hp||v.stun||g.shutdown)continue
  const near=sat(1-Math.hypot(v.x-u.x,v.z-u.z)/6.6)
  const danger=Math.max(v.warn,v.throwing,v.charge||0)
  threat=Math.max(threat,near*.31+danger*(.43+.48*near))
  const force=Math.max((v.flash||0)*near,(v.hit||0)*near*.74)
  if(force>shock){shock=force;away=Math.sign(u.x-v.x)}
 }
 // Conservar unos instantes la intensidad del susto aunque el disparo
 // atraviese el plano del pasajero entre dos cuadros de imagen.
 for(const r of g.projectiles){
  if(r.z>=u.z)continue
  const t=(u.z-r.z)/(-.43-r.z)
  const dx=r.x+(r.endX-r.x)*t-u.x
  const eta=t*r.duration-r.age
  if(eta<-.12||eta>.39)continue
  const force=sat(1-Math.abs(dx)/2.34)
  if(force>shock){shock=force;away=-Math.sign(dx)}
 }
 if(g.kick>.19){
  const head=g.head(u)
  const near=Math.hypot((g.aim.x-head.x)*16/9,g.aim.y-head.y)*head.d
  const force=sat(1-near/1.89)*g.kick
  if(force>shock){shock=force;away=Math.sign(head.x-g.aim.x)||p.side}
 }
 const mist=g.smoke
 const smoke=mist?sat(1.52-Math.hypot(mist.x-u.x,mist.z-u.z)/3.7)*ease(mist.age/.43):0
 const blind=g.dazzle?sat(1-g.dazzle.age/(.59+.34*seed)):0
 p.dazzled=damp(p.dazzled,blind,blind>p.dazzled?21:5,dt)
 p.haze=damp(p.haze,smoke,smoke>p.haze?6.5:3.7,dt)
 if(blind>shock){shock=blind;away=p.side}
 p.recoil=damp(p.recoil,away*shock,shock>.25?16:3.7,dt)
 p.shock=Math.max(shock,p.shock*Math.exp(-dt*(3.4+seed)))
 const pressure=sat(threat+p.shock)
 p.fear=damp(p.fear,pressure,pressure>p.fear?11:1.8+seed,dt)
 const held=u.held>0
 const relief=(1-ease((p.fear-.08)/.47))*(1-p.haze)
 const time=g.t+seed*.81
 // El pedido de ayuda vuelve en una pausa del fuego. Los demás buscan
 // reparo o hacen señas para que los de atrás continúen la evacuación.
 const call=role==='call'||role==='dash'
 const span=time%((role==='dash'?5.61:3.97)+seed*1.43)
 const invite=ease((span-.38)/.33)*(1-ease((span-2.38)/.42))
 p.call=damp(p.call,call&&g.progress>.21?relief*(held?1:invite):0,9,dt)
 p.reach=damp(p.reach,role==='guide'&&!held?relief*invite:0,8,dt)
 // Acusar recibo cuando Vector ofrece la evacuación. La cabeza asiente
 // una sola vez sobre el mismo eje, sin mover la zona de interacción.
 p.nod=damp(p.nod,held?Math.sin(Math.PI*sat(u.held/.48)):0,17,dt)
 const low=role==='brace'?.43:role==='dash'?.31:.125
 const duck=low+(.97-low)*sat(.89*p.fear+.39*p.shock)
 // Al comenzar el sostenido de rescate, no mover la cápsula debajo de
 // la mira. Cara, brazos y dobladillo continúan reaccionando.
 if(!held)u.duck=damp(u.duck,duck,duck>u.duck?10.8:2.4,dt)
}
