import {layout,stage} from './formation.js'
import {portal} from './portal.js'
const cap=x=>Math.max(0,Math.min(1,x))
const ease=x=>cap(x)**2*(3-2*cap(x))
export function laneOf(g,lanes,group,wave,i){
 if(group.length>3)return layout(g,group,wave,i)
 const x=lanes[(g.sector.index+wave)%4][i]
 if(group.includes('b'))return [0,-3.35,3.35][i]
 return group.length===1?(g.sector.index===0?-.77:x*.51):x
}
export function serviceDocks(g){
 const {m,s,waves}=g.sector
 const p=portal(m,s,g.file.route===2)
 g.access={...p,open:0,lit:0,live:false,arrivals:[],clock:0}
 // El puente de mando sólo transporta al tirador que llegó caminando.
 // No hay máquinas ocultas bajo sus pies.
 g.platform=waves.some(group=>group.split('g').length>4)?
   {x:1.07,z:-12.03,w:1.23,deck:2.14,open:0,gallery:true}:null
 return g.platform?[g.platform]:[]
}

export function dispatch(g,units){
 const door=g.access
 const boss=units.some(u=>u.kind==='boss')
 const p=g.platform
 if(p){p.unit=null;p.open=0}
 Object.assign(door,{arrivals:[],clock:0,live:false,tripped:false,held:0,lit:0,open:0,started:false,closedAt:null})
 for(const u of units){
  u.odometer=u.vx=u.vz=0
  if(u.gallery){u.platform=p;p.unit=u}
  if(!g.wave){
   u.patrolling=true;u.age=0
   u.entryX=u.gallery||u.point||u.line||u.kind==='boss'?u.anchor:Math.max(-3.26,Math.min(3.26,u.anchor-u.lane*.39))
   u.entryDepth=u.gallery||u.point?0:u.line?.87:Math.min(1.71,10.13+u.base)
   u.entryTime=Math.max(.85,u.entryTime)
   u.x=u.entryX;u.z=u.base-u.entryDepth
   if(u.gallery){u.y=p.deck;p.open=1}
   if(u.kind==='drone')u.y=2.59
   if(u.line)stage(g,u)
   continue
  }
  door.arrivals.push(u)
 }
 if(!g.wave||!units.length)return
 // Dos filas en el pasillo existente. Salen antes los que tienen más
 // camino por delante. Los rotores circulan en un plano superior.
 const row=[0,0],air=[0,0]
 for(const u of [...units].sort((a,b)=>b.base-a.base)){
  const drone=u.kind==='drone',heavy=u.kind==='boss',hound=u.kind==='hound'
  const ranks=drone?air:row
  const side=Math.sign(u.anchor)||(ranks[0]<=ranks[1]?-1:1)
  const file=side>0?1:0
  const order=ranks[file]++
  const width=Math.min(.66,door.w*.5-.78)
  u.bay=door
  u.launchY=drone?2.255:0
  u.entryX=door.x+(heavy?0:side*width)
  u.startZ=door.z-(heavy?2.94:boss?5.53:(g.sector.m===9?2.3:1.24)+1.36*order)
  if(u.point){
   const panel=units.find(v=>v.shield)?.shield
   if(panel)u.detour={x:panel.x+side*(panel.width/2+.51),z:panel.z}
  }
  u.entryDepth=u.base-u.startZ
  u.x=u.entryX;u.z=u.startZ;u.y=u.launchY
  u.inside=true;u.started=false
  const speed=heavy?3.45:drone?5.83:hound?5.41:4.68
  u.speedIn=speed
  u.age=-(.73+(boss&&drone?1.24:0))
  const extra=u.gallery?.87:0
  u.walkTime=Math.max(.83,Math.hypot(u.entryDepth,u.anchor-u.entryX)/speed+.27)
  u.entryTime=u.walkTime+extra
  if(u.line)stage(g,u)
  const after=u.kind==='guard'?1.05:.67
  u.next=Math.max(u.entryTime+after,u.line?u.next:u.next-(u.slot?.58+u.slot*.18:0))
 }
}

// La animación y la simulación comparten la apertura física. El cierre
// retiene a toda la fila una sola vez y sólo antes del primer cruce.
export function doors(g){
 const d=g.access,p=g.platform
 if(p?.unit){
  const u=p.unit
  p.open=u.hp?cap(u.y/.14):1-ease((u.fall-.26)/.71)
  if(!u.hp&&u.fall>=1)p.unit=null
 }
 if(g.phase==='clear'&&g.exit?.passage&&g.sector.m===9){
   d.open=Math.max(d.open,ease(g.transition/.97))
   return
 }
 if(!d.arrivals.length||g.phase==='travel')return
 if(!d.started){
  d.started=true
  g.emit('dispatch',g.project(d.x,1.65,d.z),{bay:d,kind:d.arrivals[0].kind})
 }
 if(g.t>=d.held&&!g.shutdown)d.clock+=g.dt
 let done=true
 for(const u of d.arrivals){
  if(!u.hp){if(u.fall<.98&&u.z<d.z+2.3)done=false;continue}
  u.inside=u.z<d.z+.6
  if(u.z<d.z+Math.max(1.96,u.r+.94))done=false
 }
 const sealAtExit=!d.canLock&&g.sector.m!==9&&g.wave===g.sector.waves.length-1
 if(done&&!sealAtExit)d.closedAt??=g.t
 d.live=d.canLock&&!d.tripped&&d.clock>0&&d.clock<.7&&!done
 d.lit=d.live?1:0
 d.open=ease(d.clock/.69)*(1-ease((g.t-(d.closedAt??g.t))/.68))
}

export function departBay(u,t){
 const d=u.bay
 if(t>=u.entryTime)return
 const p=cap(t/u.walkTime),distance=u.entryDepth
 // Rampa de aceleración y frenado, con el tramo central a velocidad constante.
 const k=Math.min(.23,.21/u.walkTime)
 const f=(p<k?p*p/(2*k):p>1-k?1-k-(1-p)*(1-p)/(2*k):p-k*.5)/(1-k)
 const z=u.startZ+distance*f
 const turn=ease((z-d.z-1.13)/Math.max(.66,u.base-d.z-1.13))
 u.x=u.entryX+(u.x-u.entryX)*turn
 u.z=z+(u.z-u.base)*turn
 // El explorador de punta rodea la barrera antes de cerrar al centro.
 if(u.detour){
  const dz=u.z-u.detour.z
  const side=ease((dz+5.1)/3.84)*(1-ease((dz-.7)/1.86))
  u.x+=(u.detour.x-u.x)*side
 }
 if(u.gallery)u.y=u.platform.deck*ease((t-u.walkTime)/.87)
 else u.y=u.launchY+(u.y-u.launchY)*turn
 u.run=p<=0?0:Math.min(1,p/k,(1-p)/k)
}
