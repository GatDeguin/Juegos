import {legDamage} from './impact.js'
// Tres calles de guardias, un puesto elevado, dos flancos, centro y vuelo.
// El orden del guion determina el puesto final de cada unidad.
const limit=(a,l,h)=>Math.max(l,Math.min(a,h))
const sat=x=>limit(x,0,1)
const smooth=x=>sat(x)**2*(3-2*sat(x))
export function layout(g,group,wave,i){
 const kind=group[i],rank=group.slice(0,i).split(kind).length-1
 const mirror=(g.shelter.slot+wave)%2?-1:1
 if(kind==='g')return rank===3?1.07:[0,1.61,-1.61][rank]*mirror
 if(kind==='h'&&rank===2)return 0
 return (kind==='d'?-1:1)*(rank?-1:1)*mirror*(kind==='h'?2.95:2.38)
}
export function post(g,u){
 const rank=u.slot
 u.line=true
 const side=Math.sign(u.anchor)
 u.post=side
 u.gallery=u.kind==='guard'&&u.anchor===1.07
 u.point=u.kind==='hound'&&side===0
 u.base=u.z=u.kind==='drone'?(u.rank?-8.42:-7.16):
   u.kind==='hound'?-7.19:side?-7.72+.34*((rank+g.wave)%2):-7.24
 // El grupo se comunica por el reloj de patrulla y se adelanta de a uno.
 if(u.gallery)u.z=u.base=-12.03
 if(u.point)u.z=u.base=-4.1
 // El perro de vanguardia explora el flanco abierto. El humanoide
 // contrario toma la delantera. Conservar el centro y la pasarela.
 if(side&&!u.gallery){
   const scout=side===g.patrol.flank
   // El orden de cruce de la puerta se resuelve antes de abrir
   // las alas. En reserva conservar la distancia de la fila de acceso.
   if(u.kind==='hound')u.stagger=scout?.71:-.77
   if(u.kind==='guard')u.stagger=scout?-.41:.39
   if(u.kind==='drone')u.arc=scout?.16:-.21
 }
 u.advance=0
 u.stepSide=side||g.patrol.flank
}
export function stage(g,u){
 const n=u.slot,m=g.sector.m
 const pattern=g.patrol.seed%3
 // Preparan el arma mientras avanzan. El primero en asomar permite
 // reconocer al tirador, los siguientes no esperan a quedarse solos.
 const early=Math.max(.96,1.94-(m-4)*.189-.13*(g.level-1))
 u.next=Math.max(u.patrolling?0:u.entryTime-(m>=7?.23:0),early+.137*((n+pattern)%3))
 if(u.shield)u.next=Math.max(u.next,u.shield.type==='port'?2.98:2.49)
}
// Al perder al del centro, un apoyo puede recuperar la cobertura que
// sigue en pie. Primero retraer el pie adelantado, luego cruzar detrás.
export function takePost(g,lost){
 if(!lost.line||g.reduced||!lost.shield?.hp||lost.shield.recovered)return false
 const mate=g.units.find(u=>u.line&&u.hp&&u.kind==='guard'&&u.post&&!u.gallery&&!u.inside&&
   u.age>u.entryTime&&!u.warn&&!u.stun&&!u.salvo&&!u.damage.legL&&!u.damage.legR)
 if(!mate)return false
 const b=lost.shield
 b.recovered=true
 mate.shield=b;mate.post=0;mate.base=lost.base
 mate.crossing={dest:b,age:0,duration:1.23,x0:mate.x,z0:mate.z,x:b.x}
 mate.next=Math.max(mate.next,2.86)
 g.emit('relocate',g.head(mate),{u:mate})
 return true
}

export function formationMove(g,u,dt){
 const t=Math.max(0,u.age),team=g.patrol
 const turn=team.clock,sign=u.post
 const pace=(1-legDamage(u)*.77)*(g.reduced||u.stun?0:1)
 const ready=smooth((t-u.entryTime+.33)/.74)
 const from=u.patrolling?smooth(t/u.entryTime):1
 u.x=u.anchor+(u.entryX-u.anchor)*(1-from)
 u.z=u.base-u.entryDepth*(1-from)
 const offset=(u.stagger||0)*(u.patrolling?1:smooth((t-u.entryTime)/1.53))
 u.z+=offset
 u.run=1-from
 const order=u.order?.attack===u.attacks?u.order:null
 const rush=order?.type==='counter'||g.cover>.77&&u.stepSide===team.flank
 const active=ready*pace
 if(u.gallery){
   u.x+=.204*active*Math.sin(turn*1.86)
   u.y=u.platform.deck
   u.duck+=((.14+.36*smooth(u.next-.7))*active-u.duck)*(1-Math.exp(-dt*8))
 }else if(u.kind==='drone'){
   const intact=1-Math.max(u.damage.rotorL,u.damage.rotorR)*.71
   const s=turn*(1.23+.146*team.formation)+u.rank*2.71+u.arc
   const sweep=active*intact
   u.y=2.91+(.29*Math.cos(s*1.21)+u.arc)*sweep-.55*(1-intact)-.08*u.hit
   u.x+=sign*((rush?-.76:-.41)+.91*Math.sin(s))*sweep
   u.z+=sweep*(.47*Math.cos(s)+.63*smooth(1.6-u.next))
   u.run=Math.max(u.run,.54*sweep)
 }else if(u.kind==='hound'){
   const p=smooth((1.76-u.next)/1.24)
   // Amagar con la cabeza de la formación antes de acelerar. Evitar
   // que ambos perros pivoteen de perfil al mismo tiempo en reposo.
   const feint=.086+.082*Math.sin(turn*2.39+sign*1.57)
   const want=active*Math.max(rush?.31+feint:feint,p)
   u.charge+=(want-u.charge)*(1-Math.exp(-dt*(want>u.charge?7.7:2.7)))
   const c=u.charge
   u.z+=c*(u.point?1.17:Math.min(2.46,-5.04-u.base-offset))
   if(u.point)u.x=.46*active*Math.sin(turn*1.43)*(.24+.76*c)
   // Si el humanoide avanza por el mismo lateral, mantener la calle
   // exterior. Cuando cae o toma el centro, se abre la diagonal de carga.
   const wing=g.units.some(v=>v.line&&v.kind==='guard'&&v.hp&&v.post===sign)
   u.corridor??=wing?1:0
   u.corridor+=((wing?1:0)-u.corridor)*(1-Math.exp(-dt*3))
   u.x-=sign*((.75-.62*u.corridor)*c*c+active*.104*c*Math.sin(2.47*turn))
   u.run=Math.max(u.run,c)
 }else{
   const moving=team.flank===sign||rush
   const goal=active*(moving?1:.08)*smooth((u.next-.41)/.73)
   const step=limit(goal-u.advance,-dt*1.36,dt*1.63)
   u.advance+=step
   u.z+=u.advance*(sign?1.64:1.07)
   u.x+=sign*(active*.133*Math.sin(turn*1.48+sign*1.26)-.051*u.advance)
   u.duck+=((moving?.05:.43)*active*smooth((u.next-.65)/.72)-u.duck)*(1-Math.exp(-dt*6))
   u.run=Math.max(u.run,sat(Math.abs(step)/dt*.62)||0)
 }
 u.x=limit(u.x,-3.45,3.45)
 u.z=limit(u.z,-12.52,u.point?-2.92:-5)
}
