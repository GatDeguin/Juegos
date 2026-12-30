import {stray} from './breakables.js'

// Con imagen, manda la boca del arma animada. En simulación pura,
// conservar el lado de la torreta intacta cuando falta su gemela.
export function muzzlePoint(u){
 if(u.muzzle)return u.muzzle
 const single=u.kind==='boss'&&(u.damage.armL>=1||u.damage.armR>=1)
 const dx=single?(u.damage.armL>=1?1.365:-1.365):0
 return {x:u.x+dx,y:u.y+u.weak-.2-u.drop,z:u.z+(single?1.1:.14)}
}

// Un aviso da paso a una unidad o una ráfaga corta. Las demás preparan
// la entrada sin amontonar anillos en el visor. La tercera deja un hueco.
export function warnTime(g,u,dt){
 const m=g.sector.m,team=g.patrol
 const span=1.46-g.level*.125-Math.max(0,m-3)*.057
 u.next-=dt
 if(m>=3&&u.next<span&&!u.alert){
   if(!team.queue)team.queue=[]
   const waiting=team.queue
   if(!waiting.includes(u)){
     if(u.shield?.hp&&!u.attacks)waiting.unshift(u)
     else waiting.push(u)
   }
   while(waiting.length&&(!waiting[0].hp||waiting[0].disarmed||waiting[0].stun||waiting[0].next>span+.025))waiting.shift()
   const wait=(team.cue??0)-team.clock
   if(waiting[0]!==u||wait>0&&team.caller?.hp&&!team.caller.stun){
     // El relevo ya ha encarado el arma al ver caer al compañero.
     // Conservar una ventana de aviso incluso si el flanco estaba listo.
     u.next=u.line&&m>=6&&g.level>0?Math.max(span*.73,u.next):span
     return u.next
   }
   waiting.shift()
   team.caller=u
   u.span=Math.min(span,u.next+dt)
   team.count=(team.count||0)+1
   const interval=.73+(9-m)*.042+(1-g.level)*.104
   const paired=u.line&&m>=7&&g.level>0
   // Un segundo atacante puede cubrir la entrada del primero. Después
   // ambos dejan tiempo para descubrirse, responder o cambiar el arma.
   const gap=paired?(team.count%2?.32:1.24+(9-m)*.09):interval
   team.cue=team.clock+gap+(team.count%(paired?4:3)===0?.54:0)
 }
 return u.alert||u.next<span?u.span??span:span
}

// Durante la irrupción los tiradores barren los equipos del extremo
// libre del pasillo. El tiro recorre la escena y no puede herir a Vector.
export function coveringShot(g,u){
 if(u.disarmed||u.swept||u.kind==='hound'||u.shield||u.damage.head||u.damage.core||u.attacks)return
 const team=g.patrol
 if(g.t<(team.rake||0)||u.age<.29||u.warn||u.bay&&u.z-u.bay.z<1.09)return
 if(!g.units.some(p=>p.line&&p.hp&&p!==u&&(p.inside||p.run>.2||p.advance>.3)))return
 const p=stray(g,u)
 if(p&&u.kind==='guard')p.loadout=u.loadout
 u.swept=true
 if(!p)return
 team.rake=g.t+.249
 u.flash=1
 g.projectiles.push(p)
 g.emit('throw',g.project(p.x,p.y,p.z),{p})
}

// Una sola ventana de riesgo por aviso de un humanoide. Las restantes
// trazadoras rodean al jugador. Las dos ráfagas de triple se oyen separadas.
const gaps=[
 [.189,.171,.227,.194],
 [.094,.094,.298,.094,.094],
 [.094,.094,.094,.094,.094,.094],
 [.236,.261,.244]
]
// El primer centinela ya puede hostigar durante el acercamiento al andén.
// Los demás anticipan parte del mismo ciclo mientras encaran al jugador.
// Si Vector corta la maniobra, el guardia no repite los tiros ya realizados.
export function leadFire(g,u,throwing){
 if(u.disarmed||u.kind!=='guard'||u.salvo||u.led===u.attacks||u.damage.head||
    Math.max(u.damage.armR,u.damage.armL,u.damage.core)>=1||u.duck>.53||u.drawOn)return
 const platform=!g.sector.index&&!g.wave&&!u.attacks&&g.sector.waves[0]==='g'
 if(platform){
    if(u.age<.57||u.next<2.52)return
 }else if(throwing||u.warn<.41||u.next<.39)return
 const rhythm=gaps[u.loadout]
 const count=platform?rhythm.length:[2,3,3,1][u.loadout]
 u.led=u.attacks;u.sent=0;u.salvo={rhythm,left:count,delay:platform?.17:.035,opening:true}
}
export function volley(g,u,p){
 if(u.disarmed)return
 if(u.kind==='guard'&&!p.thrown){
   p.loadout=u.loadout
   p.dangerous=true
   if(!u.damage.head&&Math.max(u.damage.armR,u.damage.armL,u.damage.core)<1){
     const rhythm=gaps[u.loadout]
     const left=rhythm.length-(u.led===u.attacks?u.sent||0:0)
     u.salvo=left?{rhythm,left,delay:rhythm[rhythm.length-left]}:null
   }
   return
 }
 const m=g.sector.m
 if(m<2||p.thrown||u.damage.head>=1||u.damage.core>=1||u.damage.armL>=1||u.damage.armR>=1)return
 const code=g.shelter.slot+u.id+u.attacks+g.wave
 const boss=u.kind==='boss'
 // El tren enseña las ráfagas de a dos. En ARGOS las escoltas alternan
 // fuego y avance. Los sabuesos conservan la carga como ataque principal.
 const support=boss||u.kind==='guard'||u.kind==='drone'
 const double=boss||m>=4&&support||m>=6||code%3===0
 if(!double)return
 const triple=(boss&&m>=6||m>=7&&support&&(code%3||g.level===2))&&g.level!==0
 const wide=m>=4&&support&&(triple?code%3===1:code%3===0)
 const rounds=triple?2:1
 u.salvo={left:rounds,wide,interval:boss?.115:.098,delay:.098,endX:p.endX}
}

export function follow(g,u,dt){
 const v=u.salvo
 if(!v)return
 if(u.disarmed||!u.hp||u.inside||u.jammed>g.t||g.shutdown||u.stun||u.damage.head>=1||u.damage.core>=1||Math.max(u.damage.armR,u.damage.armL,u.damage.rotorR,u.damage.rotorL)>=1){
   u.salvo=null;return
 }
 // La recámara tarda en recuperar presión y el afuste en estabilizarse.
 // Se mantiene el número de disparos mientras quede articulación.
 v.delay-=dt/(1+.31*u.damage.core+.42*Math.max(u.damage.armR,u.damage.armL))
 if(v.delay>0)return
 if(v.rhythm){
   const i=v.opening?u.sent++:v.rhythm.length-v.left
   const a=muzzlePoint(u)
   const side=(u.id+i+u.attacks)%2?1:-1
   const spread=Math.sin(i*4.23+u.id*7+g.wave+u.attacks+1.31*g.plate.serial)
   const p={x:a.x,y:a.y,z:a.z,age:0,duration:.31,source:u.id,kind:u.kind,loadout:u.loadout,
    thrown:false,pressure:true,dangerous:false,followup:true,
    endX:side*(.62+.15*spread),endY:1.58+.36*Math.cos(i*2.55+u.id),strikeX:.427*spread}
   u.flash=1
   g.projectiles.push(p)
   g.emit('throw',g.project(a.x,a.y,a.z),{p})
   if(--v.left===0)u.salvo=null
   else v.delay+=v.rhythm[i+1]
   return
 }
 v.delay+=v.interval
 const drift=v.left===1&&v.wide
 const source=muzzlePoint(u)
 const p=drift&&stray(g,u)||{
  x:source.x,y:source.y,z:source.z,age:0,thrown:false,duration:.31,
  endX:v.left===1?-v.endX:v.endX*.45,kind:u.kind,source:u.id,followup:true
 }
 u.flash=1
 g.projectiles.push(p)
 g.emit('throw',g.project(p.x,p.y,p.z),{p})
 if(--v.left===0)u.salvo=null
}
