// Una sola preparación especial por patrulla a la vez. No cambiar el
// cartucho que ya se mostró en mano, aunque cambie la cobertura del jugador.
export function loadCapsule(g,u){
 if(g.sector.m<2||u.damage.head||g.t<(g.utilityReady||0)||g.smoke||g.dazzle)return null
 if(g.units.some(v=>v!==u&&v.hp&&v.throwing&&v.payload))return null
 const count=g.devices||0
 // Primero se aprende a reconocer el humo en el tren. En las salas
 // vigiladas, los guardias alternan la ocultación con el deslumbramiento.
 const obscure=g.sector.m===2||((g.sector.index+count)%2===0)
 return obscure?'smoke':'flash'
}
export function launchCapsule(g,u,p){
 const smoke=u.payload==='smoke'
 p.payload=u.payload
 p.duration+=smoke?.09:.17
 const side=Math.sign(u.x)||g.patrol.flank
 p.endX=side*(smoke?1.18:.47)
 p.stop=smoke?3.65+.21*(u.id%3):2.38
 // Describir un arco que nunca lleve la cápsula hasta la cámara.
 p.endHeight=smoke?.16:1.31
 p.arc=Math.max(0,Math.min(smoke?5.27:3.78,4*(3.32-p.y)))
 g.devices=(g.devices||0)+1
 g.utilityReady=g.t+p.duration+8.4-1.12*g.level
}
export function deploy(g,p){
 const at=g.flight(p),point=g.mark(p)
 const shield=g.relay>.001,guard=g.cover>.54
 const flash=p.payload==='flash'
 const blocked=flash&&(guard||shield)
 const label=shield?'Escudo':'Cobertura'
 if(flash){
   g.dazzle={age:0,duration:blocked?.61:1.48,power:blocked?0:1,x:point.x,y:point.y}
   if(blocked)g.say(label+' · Destello bloqueado',.74)
   else g.say('Destello · Cubrite',.83)
 }else{
   g.smoke={...at,age:0,duration:4.45}
   g.say('Humo · Seguí los visores',1.03)
 }
 g.emit('deploy',point,{payload:p.payload,protected:blocked,at})
 // Corte de visión, sin quitar blindaje ni secuestrar los controles.
 // La formación cambia su ala activa mientras sube la cortina.
 if(!flash){
   g.patrol.flank=Math.sign(at.x)
   g.patrol.nextFlank=g.patrol.clock+2.35
 }
}
export function clearAir(g,dt){
 if(g.smoke&&(g.phase!=='fight'||(g.smoke.age+=dt)>=g.smoke.duration))g.smoke=null
 if(g.dazzle&&(g.phase!=='fight'||(g.dazzle.age+=dt)>=g.dazzle.duration))g.dazzle=null
}
