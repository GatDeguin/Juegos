import {muzzlePoint} from './volleys.js'

// Cuatro puestos para Vector. Los dos de cada flanco comparten un corredor
// de retirada. Simular la réplica y la baja aunque el render saltee cuadros.
const sat=x=>Math.max(0,Math.min(1,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
const mix=(a,b,t)=>a+(b-a)*t
const stages=[[.92,'grip'],[1.18,'drag'],[3.13,'safe'],[3.72,'return'],[4.27,'relief']]
function notify(g,e,step){
 const a=g.allies[step==='grip'||step==='drag'||step==='return'?e.helper:e.casualty]
 const y=step==='hit'?e.y:step==='return'||step==='relief'?1.17:.46
 g.emit('medevac',g.project(a.x,y,a.z),{step,side:e.side,slot:a.slot,x:a.x,y,z:a.z})
}
export function roster(g){
 if(g.sector.index<17)return
 g.allies=[-1,1,-1,1].map((side,slot)=>{
   const front=slot<2
   const n=g.file.reliefs?.[slot]
   return {slot,front,side,generation:Number.isSafeInteger(n)&&n>0?n:0,ready:true,
     x:side*(front?3.18:2.84),y:0,z:front?-4.54:-3.09,space:0}
 })
 g.replySide=g.supportSide
 g.replyIn=1.24+.28*((g.sector.index+g.file.route)%4)
 g.evac=null
 g.volleyNo=0
}
function down(g,p){
 const a=g.allies[p.slot],b=g.allies[p.slot+2]
 const e=g.evac={side:a.side,time:0,stage:0,casualty:a.slot,helper:b.slot,y:p.to.y,
   x:a.x,z:a.z,hx:b.x,hz:b.z,crowded:g.units.some(u=>u.friend&&u.sign===a.side&&u.z<.25)}
 // El cambio queda en el próximo control de la campaña, incluso si Vector
 // despeja la sala mientras el equipo todavía lleva al herido a retaguardia.
 const record=g.allies.map(v=>v.generation)
 record[a.slot]++
 g.file.reliefs=record
 g.replySide=-a.side
 a.ready=b.ready=false
 if(g.squad?.side===a.side)g.squad=null
 notify(g,e,'hit')
}
function movePair(g,dt){
 const e=g.evac
 if(!e)return
 const a=g.allies[e.casualty],b=g.allies[e.helper],s=e.side
 const t=e.time+=dt
 const join=smooth((t-.08)/.75),stride=sat((t-1.18)/1.95)
 const drag=smooth(stride*(.49+.51*stride))
 const backup=smooth((t-3.72)/.95),relief=smooth((t-4.27)/.95)
 // La pareja sale hacia la retaguardia, fuera del cono visible. El primero
 // vuelve por fuera para dejarle una calle libre al nuevo agente.
 const wall=e.crowded?3.26:2.69
 const x=mix(mix(e.x,s*wall,.72*smooth((t-.15)/.78)+.28*smooth((t-.93)/.91)),s*3.13,smooth((t-2.03)/1.1))
 const z=mix(e.z,-1.03,drag)
 const reach=.91+.08*smooth((t-.93)/.28)
 const lane=s*(e.crowded?3.07:2.74)
 a.x=mix(mix(x,lane,smooth((t-4.27)/.36)),a.homeX,smooth((t-4.93)/.34))
 a.z=mix(z,a.homeZ,relief)
 const outside=s*3.89
 b.x=mix(mix(mix(e.hx,x+.041*s,join),outside,smooth((t-3.28)/.64)),b.homeX,smooth((t-5.1)/.36))
 b.z=mix(mix(e.hz,z+reach,join),b.homeZ,backup)
 a.ready=t>=5.22
 b.ready=t>=4.67
 while(e.stage<stages.length&&t>=stages[e.stage][0]){
   const step=stages[e.stage++][1]
   if(step==='relief')a.generation=g.file.reliefs[a.slot]
   notify(g,e,step)
 }
 if(t>=5.46){
   g.evac=null
   g.replyIn=.91+.38*((a.generation+g.sector.index)%4)
 }
}
function positions(g,dt){
 const c=g.camera,inspect=g.sector.index===17,walk=g.exit&&!g.reduced
 const advance=walk?smooth(g.transition/1.25):0
 for(const a of g.allies){
   const {side:s,front}=a
   // Una pareja adelanta el reconocimiento, la otra protege el
   // repliegue. Mantener el corredor del herido y una mira despejada.
   const point=s===((g.sector.index+g.file.route)%2?1:-1)
   const base=front?(point?4.97:4.36):(point?3.29:3.12)
   const depth=base+(inspect?.53:0)
   const enter=g.phase==='travel'&&!g.reduced?smooth((g.progress-(front?.02:.2)-.06*s)/.65):1
   let room=0,civil=0
   if(!inspect&&!walk)for(const u of g.units){
     if(!u.hp||u.age<0||u.inside||u.z>=.35||s*u.x<.45)continue
     if(u.friend){
       if(u.z>-(base+1.85)&&u.z<.21)civil=1
       continue
     }
     if(u.y>2.11)continue
     const edge=(s*(u.x-c.x)+u.r*.89)/Math.max(.8,c.z-u.z)
     room=Math.max(room,smooth((edge-.55)/.18))
   }
   const space=Math.max(room,civil)
   a.yield=(a.yield||0)+(civil-(a.yield||0))*(1-Math.exp(-dt*11))
   a.space+=Math.min(dt*5.2,(space-a.space)*(1-Math.exp(-dt*(space>a.space?14:4.4))))
   const stride=(1-enter)*.84
   const lateral=front?(point?3.16:3.01)+a.space*.64:(point?2.87:2.69)+a.space*.39+.08*a.yield
   const sideX=inspect?lateral+.42:lateral+c.x*s*(front?.61:.8)
   a.homeX=s*mix(Math.min(4.12,sideX+stride),front?3.53:2.55,advance)
   a.homeZ=Math.max(-9.4+(front?0:1.16),c.z-depth+stride+(front?.46*a.space:0)-advance*1.26)
   if(g.evac?.side===s||g.inbound?.slot===a.slot)continue
   a.x=a.homeX;a.z=a.homeZ
 }
}
function release(g){
 const {u}=g.lockOn
 u.drawOn=null;u.draw=0
 g.lockOn=null
 g.replyIn=1.04+.19*(u.id%5)
}
// Réplica independiente de la ráfaga contra Vector. Al enfriar el emisor
// se puede perder la ventana por una avería, otro blanco o una obstrucción.
export function escort(g,dt,clear){
 if(!g.allies)return
 positions(g,dt)
 movePair(g,dt)
 const p=g.inbound
 if(p){
   p.age+=dt
   if(p.age>=p.duration){
     g.inbound=null
     if(g.phase==='fight'){
       g.armorContact=p.slot
       g.deflection={slot:p.slot,side:p.side}
       down(g,p)
     }
   }
 }
 if(g.phase!=='fight'||g.sector.index<18||g.shutdown||g.relay>.001||p||g.evac){
   if(g.lockOn)release(g)
   return
 }
 g.replyIn-=dt
 if(g.replyIn>0)return
 const side=g.replySide,a=g.allies[side>0?1:0]
 if(g.squad?.side===side){if(g.lockOn)release(g);return}
 const y=1.196-.12*g.cover
 const lock=g.lockOn
 let source,from,best=Infinity
 for(const u of g.units){
   if(lock&&lock.u!==u)continue
   if(!u.hp||u.disarmed||u.inside||u.friend||u.age<.56||u.stun||u.jammed>g.t||u.throwing||u.warn>.57||u.salvo||u.hit>.1)continue
   if(u.kind==='guard'&&u.duck>.52||u.damage.head>=1||u.damage.core>=1||u.scanning?.planted)continue
   const {x,y:Y,z}=u.kind==='boss'&&(u.grounded||u.damage.armL>=1||u.damage.armR>=1)?
     muzzlePoint(u):{x:u.x,y:u.y+u.weak-(u.kind==='guard'?.23:0),z:u.z+.12}
   if(z>=a.z-.25||!clear(g,x,Y,z,a.x,y,a.z))continue
   const d=Math.abs(x-a.x)+.28*(u.kind==='boss')+.27*Math.abs(z-a.z)+(u.kind==='hound'?.64:0)
   if(d<best){best=d;source=u;from={x,y:Y,z}}
 }
 if(!source){
   if(lock)release(g)
   return
 }
 if(!lock){
   // Trazador sobre el chaleco. El jugador puede romper el seguimiento
   // dañando al tirador hasta el último paso previo al fogonazo.
   g.lockOn={u:source,slot:a.slot,elapsed:0,duration:.56+.092*((g.wave+source.id)%4)}
   source.drawOn=a
   return
 }
 lock.elapsed+=dt
 source.draw=1-(1-sat(lock.elapsed/.31))**2
 if(lock.elapsed<lock.duration)return
 const u=source
 u.flash=1
 release(g)
 g.inbound={slot:a.slot,side,age:0,duration:.224,from,to:{x:a.x,y,z:a.z},source:u}
 g.returnCue=g.inbound
}
