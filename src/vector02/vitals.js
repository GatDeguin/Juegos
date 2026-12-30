// El soporte y la cara de puntería comparten el centro en metros.
// El índice límite es inclusivo: la reserva sigue a Vector hasta el jefe.
const supply={
  9:[-2.62,1.36,-3.53,10],
  28:[-1.99,2.02,-3.26,29]
}
const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x))
export function fitKit(g,custom){
 const index=g.sector.index
 const spot=supply[index]
 if(custom||g.mode==='practice'||!Object.entries(supply).some(([start,[,,,end]])=>g.file.aidUntil===end&&index>Number(start)&&index<=end))delete g.file.aidUntil
 if(!spot||custom||g.mode==='practice'||g.file.aidUntil)return null
 const [x,y,z,end]=spot
 return {x,y,z,end,age:0,broken:false}
}
export function kitTarget(g,aim){
 const kit=g.kit
 if(!kit||kit.broken)return null
 const q=g.project(kit.x,kit.y,kit.z)
 const edge=g.prefs.assist?.046:.006
 // La dispersión del arma no amplía la zona de recogida sobre personas.
 const x=(aim.x-q.x)*16/9*q.d,y=(q.y-aim.y)*q.d
 if(Math.abs(x)>.345+edge||Math.abs(y)>.27+edge)return null
 return {kit,q,at:{x:kit.x+x,y:kit.y+y,z:kit.z}}
}
export function openKit(g,target){
 const {kit,q,at}=target
 kit.broken=true
 g.burst=0;g.hit=1;g.file.hits++
 const stored=g.hp===g.maxHP
 if(stored)g.file.aidUntil=kit.end
 else g.hp++
 g.recovery={age:0,stored}
 g.emit('medkit',q,{stored,at})
 g.say(stored?'Zero · Guardé una cura para el próximo impacto':'Botiquín · +1 de vida',1.58)
}
export function hurtVector(g,p){
 const side=clamp((p.x-g.camera.x)/Math.max(1,Math.abs(p.z)*.29),-1,1)
 const high=p.kind==='drone'||p.y>1.86
 const heavy=!!p.thrown||p.kind==='boss'||p.loadout===3
 const low=!high&&!heavy&&(p.kind==='hound'||p.y<.96)
 const reserve=g.file.aidUntil>=g.sector.index
 const loss=g.hp-1
 const impact=g.injury={age:0,side,heavy,high,low,leavingCover:g.cover>.001,critical:loss===1&&!reserve,lost:loss}
 g.hurt=1;g.chain=0;g.hp=loss
 g.emit('damage',{x:.5+.45*side,y:high?.25:low?.72:.5},{impact})
 if(reserve){
   delete g.file.aidUntil
   g.hp++
   g.recovery={age:0,stored:false,automatic:true}
   g.emit('heal')
   g.say('Zero · Usé el botiquín   +1 de vida',1.38)
 }else if(!g.hp){
   g.fallSide=side||.26
   g.fail('Blindaje agotado')
 }
 else g.say(g.hp===1?'Última barra de vida · Cubrite':heavy?'Impacto pesado · Cubrite':'Cubrite al cerrarse el anillo',1.1)
}
export function tickVitals(g,dt){
 if(g.kit?.broken)g.kit.age+=dt
 if(g.injury&&(g.injury.age+=dt)>1.24)g.injury=null
 if(g.recovery&&(g.recovery.age+=dt)>1.56)g.recovery=null
}
// Un solo reloj de simulación para el golpe, la respiración y el visor.
// Dejar quieto el eje óptico. El desplazamiento entra en project() y trace().
export function recoil(g){
 const r=g.injury
 if(g.reduced||g.phase!=='fight')return
 const strain=clamp((.62-g.hp/g.maxHP)*1.85)
 const c=g.camera,f=1-g.cover
 const breath=strain*Math.sin(3.96*g.t+.24*Math.sin(g.t*6.3))
 c.y+=.0065*breath*f
 if(!r)return
 const t=r.age/(r.heavy?.84:r.low?.69:.56)
 if(t>=1){r.drive=r.roll=0;return}
 const gain=(r.heavy?1.32:r.low?1.07:.88)*(r.critical?1.15:1)
 const strike=(1-Math.exp(-34*t))*Math.exp(-4.6*t)*(1-t)*gain
 const rock=strike*Math.cos(t*10.2)
 r.drive=strike;r.roll=rock
 // Al salir de cobertura manda el recentrado. Evitar sumar otro vaivén.
 if(!r.leavingCover&&g.cover<=.001)c.x-=.113*r.side*rock*f
 c.y-=strike*(r.low?.145:r.high?.058:.091)*f
 c.z+=strike*.11*f
}
