import {formationMove} from './formation.js'
import {enter} from './departure.js'
import {onPost} from './duty.js'
import {cross,relocate} from './tactics.js'
import {departBay} from './dispatch.js'
import {barrierHit} from './cover.js'
import {legDamage} from './impact.js'
// Simulación determinista en metros. Las trayectorias se deciden una vez por
// relevo y no dependen de la frecuencia a la que se dibujan los modelos.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const routes=[
  // Punto inicial, desviación en mitad del recorrido y desnivel de llegada.
  [.78, .32, .12],[-1.06,.72,-.22],[.17,-.97,.23],[-.94,-.2,.08],
  [.86,-.63,-.19],[-.23,.96,.14],[.44,-.41,.22],[-.62,.45,-.12]
]
export function approach(g){
  const {index}=g.sector
  const cam=g.camera,p=g.progress
  cam.x=cam.z=0;cam.y=1.58
  if(g.reduced)return
  cam.y-=g.shelter.drop*g.cover
  // El eje vuelve a la mira antes de que se pueda volver a disparar.
  cam.x=g.shelter.lean*smooth((g.cover-.29)/.71)
  if(p>=1)return
  if(g.entrance){enter(g);return}
  const [start,arc,rise]=routes[(index*5+Math.floor(index/8)+g.file.route)%routes.length]
  const bend=4*p*(1-p)
  cam.x+=start*(1-p)+bend*arc
  cam.y+=rise*bend
  cam.z=4*(1-p)
}

export function orders(g,group){
  const seed=g.sector.index*7+g.wave*5+g.file.route*3
  const aerial=group.split('d').length-1
  return {seed,clock:0,attackLock:0,aerial,rank:0,escort:group.includes('b'),
    formation:seed%3,nextFlank:group.length>3?1.47+seed%3*.31:2.85+seed%3*.37,flank:seed%2?-1:1}
}

export function assign(g,u,i){
  const team=g.patrol
  const seed=team.seed+i*7,entry=seed%4
  u.role=u.kind==='boss'?'command':u.kind==='hound'?'flank':u.kind==='drone'?
    (team.escort?'escort':team.aerial>1?'swarm':'scout'):'advance'
  u.entry=entry;u.slot=i;u.lane=u.sign
  // Si los dos sabuesos llegan por el mismo lado, el del centro rodea
  // por el flanco libre, sin invadir la trayectoria de su compañero.
  if(u.kind==='hound'&&Math.abs(u.anchor)<.5){
    const other=g.units.find(v=>v.kind==='hound'&&v.hp>0)
    if(other)u.lane=-other.lane
  }
  if(u.kind==='drone')u.rank=team.rank++
  u.sideStep=0;u.charge=0;u.stun=0;u.limp=0
  u.order=null;u.responseX=0;u.responseZ=0
  u.serialHit=0;u.zone=null;u.impact=null
  u.grounded=u.disarmed=false
  u.sensorBias=0
  u.collapse=u.drop=u.offlineIn=0
  u.damage={head:0,core:0,armL:0,armR:0,legL:0,legR:0,rearL:0,rearR:0,rotorL:0,rotorR:0}
  // Las entradas desde el fondo tienen más recorrido que las laterales.
  u.entryDepth=[3.45,1.14,2.68,2.21][entry]
  u.entryX=clamp(u.anchor+[.24,1.57,-1.36,-.81][entry]*u.lane,-3.55,3.55)
  if(u.kind==='hound'&&Math.abs(u.anchor)<.5)u.entryX=clamp(u.entryX,-.55,.55)
  u.entryTime=[1.16,.81,1.12,1.03][entry]
  if(u.role==='swarm'){
    // Escalones de profundidad separados por el diámetro de las hélices.
    // Incluso al cruzarse en pantalla los aparatos vuelan en calles distintas.
    u.z=u.base=-7.36-1.36*u.rank
    u.entryDepth=1.86;u.entryTime=1.12
  }
}

// Una baja cambia el cometido de los supervivientes durante una maniobra.
// El primero disponible cierra el hueco y el otro asegura el flanco. Si
// ya avisó un ataque, acaba esa maniobra antes de ejecutar la nueva orden.
export function regroup(g,lost){
  const team=g.patrol
  const survivors=g.units.filter(u=>!u.friend&&u.hp>0&&!u.disarmed)
  if(!survivors.length)return
  const lead=survivors.filter(u=>u.kind!=='boss'||!g.bossShield)
    .sort((a,b)=>a.next+a.stun-b.next-b.stun)[0]
  team.flank=lead.lane;team.nextFlank=team.clock+2.68
  for(const u of survivors){
    const counter=u===lead,dx=clamp(lost.x-u.x,-1,1)
    u.order={type:counter?'counter':'screen',loss:lost.id,
      attack:u.attacks+(u.warn>0?1:0),x:dx*(counter?.48:-.23),z:counter?.37:-.21}
    if(u.warn>0||u.inside)continue
    if(u.line){
      if(counter)u.next=Math.min(u.next,1.11)
      continue
    }
    if(counter)u.next=Math.min(u.next,1.72+Math.max(0,1.02-u.age))
    else u.next=Math.max(u.next,lead.next+.68)
  }
}

// Distancia al segmento en planta y altura de cruce. La simulación
// usa las posiciones nominales, también al jugar sin un render por paso.
export function clearPulse(g,x,y,z,X,Y,Z){
  const dx=X-x,dy=Y-y,dz=Z-z,d=dx*dx+dz*dz
  for(const p of g.units){
    if(!p.friend||p.age<0||p.leave>=1.2)continue
    const t=clamp(((p.x-x)*dx+(p.z-z)*dz)/Math.max(.001,d))
    if(y+t*dy>p.height-.41*p.duck+.09)continue
    if((x+t*dx-p.x)**2+(z+t*dz-p.z)**2<(p.r+.176)**2)return false
  }
  for(const wall of g.boxes){
    if(barrierHit(wall,x,y,z,dx,dy,dz,.026)<1)return false
  }
  return true
}

export function command(g,dt){
  const team=g.patrol
  team.attackLock=Math.max(0,team.attackLock-dt)
  if(g.squad){
    g.squad.remaining-=dt
    if(g.squad.remaining<=0||!g.squad.u.hp)g.squad=null
  }
  if(g.shutdown)return
  team.clock+=dt
  if(team.clock>=team.nextFlank){
    team.flank*=-1
    team.nextFlank+=g.sector.waves[g.wave]?.length>3?1.98+.29*team.formation:3.15+.28*team.formation
  }
  if(g.sector.index<18)return
  g.supportIn-=dt
  if(g.supportIn>0)return
  // La policía prioriza el ataque más inminente. Dispara un pulso de
  // interferencia, sin rematar unidades ni sumar bajas al jugador.
  let u,side,slot
  for(let pass=0;pass<4&&!u;pass++){
    side=pass>=2?-g.supportSide:g.supportSide
    const rear=((g.volleyNo>>1)+pass)%2
    slot=(side>0?1:0)+2*rear
    const a=g.allies[slot]
    if(!a.ready||g.inbound?.side===side)continue
    for(const v of g.units){
      if(v.friend||v.inside||v.age<.12||v.hp<=0||v.disarmed||v.stun>0||v.kind==='boss'&&g.bossShield)continue
      if(!clearPulse(g,a.x,1.35,a.z,v.x,v.y+v.weak-v.duck*.4-v.drop,v.z))continue
      if(rear){
        const lead=g.allies[slot-2],f=(lead.z-a.z)/(v.z-a.z)
        if(f>0&&f<1&&Math.abs(a.x+f*(v.x-a.x)-lead.x)<.48)continue
      }
      if(!u||v.next<u.next)u=v
    }
  }
  if(!u)return
  const duration=u.kind==='boss'?.58:1.06
  g.supportSide=-side;g.supportIn=4.6
  g.volleyNo++
  g.squad={u,side,slot,duration,remaining:duration}
  u.stun=duration
  g.emit('squad',g.head(u),{u,side,slot,duration})
}

function fly(g,u,t,dt){
  const team=g.patrol
  const n=team.clock,a=n*(1.12+.09*team.formation)
  const phase=u.rank*2*Math.PI/team.aerial
  const broken=Math.max(u.damage.rotorL,u.damage.rotorR)
  const altitude=team.formation===0?.46*Math.cos(a+phase):.33*Math.sin(a*1.63+phase)
  const movement=g.reduced?0:1
  let dx=.92*Math.sin(1.51*t+u.id),dz=0
  if(u.role==='escort'){
    // Los emisores de campo nunca se cruzan por delante del núcleo.
    dx=-u.sign*(.58+.45*Math.cos(a))
    dz=.85*Math.sin(a)*u.sign
  }else if(u.role==='swarm'){
    const orbit=a+phase
    if(team.formation===0){
      dx=2.81*Math.sin(orbit)-u.anchor
    }else if(team.formation===1){
      dx=1.27*Math.sin(orbit)
    }else{
      dx=2.23*Math.sin(a)+1.07*Math.cos(phase)-u.anchor
    }
  }
  u.limp+=(broken-u.limp)*(1-Math.exp(-3*dt))
  const thaw=(1-u.limp*.67)*movement*smooth(t/1.6)
  u.x+=dx*thaw
  u.z+=u.role==='swarm'?movement*.44*Math.sin(a)*smooth(n):dz*thaw
  u.y=2.59+movement*(altitude-.21*u.hit)-u.limp*.65
  if(u.shield&&!g.reduced){
    // Descender a la espalda del tramo más alto. Volver a ganar altura
    // antes de cruzar la línea de tiro. Al romperlo, recuperar la órbita.
    const b=u.shield
    const shelter=b.hp?smooth((u.next-1.04)/.54)*smooth((t-(u.patrolling&&g.sector.m<=5?.73:0))/.87):0
    u.dip=(u.dip??0)+clamp(shelter-(u.dip??0),-dt*1.05,dt*1.05)
    const k=u.dip
    u.x+=((b.x+b.crestX)*u.base/b.z-u.x)*k
    u.y+=(Math.max(.72,b.height-.28)-u.y)*k
    u.z+=(u.base-u.z)*k
  }
}

export function move(g,u,dt){
  if(u.grounded||u.disarmed)return
  const x=u.x,y=u.y,z=u.z
  if(!u.crossing)relocate(g,u,dt)
  if(u.crossing)cross(u,dt)
  else if(u.line&&!u.shield?.hp)formationMove(g,u,dt)
  else trajectory(g,u,dt)
  if(u.bay)departBay(u,u.age)
  if(u.patrolling&&g.phase==='travel'&&!g.reduced){
    onPost(g,u)
  }
  if(u.age<0||!dt||g.phase==='travel'&&g.t<=dt){
    u.vx=u.vz=0
    return
  }
  const dx=u.x-x,dy=u.y-y,dz=u.z-z
  const len=Math.hypot(dx,dy,dz)
  const speed=(u.kind==='guard'?5.43:u.kind==='hound'?7.2:8.94)*(1-.58*legDamage(u))
  const k=g.reduced&&!u.bay?1:Math.min(1,speed*dt/Math.max(1e-7,len))
  u.x=x+dx*k;u.y=y+dy*k;u.z=z+dz*k
  u.vx=dx*k/dt;u.vz=dz*k/dt
  u.odometer+=Math.hypot(dx,dz)*k
}
function trajectory(g,u,dt){
  const t=Math.max(0,u.age),team=g.patrol
  const arrive=u.bay||g.reduced?1:smooth(t/u.entryTime)
  const leg=legDamage(u)
  const mobile=g.reduced?0:1-leg*.76
  const swing=u.entry===3?u.lane*.78:u.entry===0?-u.lane*.36:0
  u.run=1-arrive
  u.z=u.base-(1-arrive)*u.entryDepth
  u.x=u.anchor+(u.entryX-u.anchor)*(1-arrive)+swing*4*arrive*(1-arrive)
  if(u.kind==='drone')fly(g,u,t,dt)
  else if(u.kind==='hound'){
    // Al salir de la carga el sabueso vuelve a su calle por un arco. No
    // teletransportar a su base al restablecer el reloj del siguiente ataque.
    const lunge=smooth((1.79-u.next)*.86)*mobile
    u.charge+=(lunge-u.charge)*(1-Math.exp(-dt*(lunge>u.charge?12:1.85)))
    const c=u.charge
    u.z+=c*2.19
    u.x+=mobile*(u.lane*.71*4*c*(1-c)-u.anchor*.49*c)
    if(u.shield&&!g.reduced){
      const b=u.shield
      const tuck=b.hp?smooth((u.next-1.85)/.88)*arrive*smooth(t/1.25)*smooth((.17-c)/.17):0
      u.sideStep+=clamp((b.x-u.anchor+u.lane*b.width*.16)*tuck-u.sideStep,-dt*2.1,dt*2.1)
      u.x+=u.sideStep
    }
    u.run=Math.max(u.run,c)
  }else if(u.kind==='boss'){
    u.x+=mobile*.71*Math.sin(t*.91)*arrive
  }else if(u.shield?.hp){
    const b=u.shield
    const brace=smooth((u.next-1.41)*2.65)*smooth((t-(u.patrolling?.61:0))/u.entryTime)
    u.duck+=(brace-u.duck)*(1-Math.exp(-dt*9))
    // Rampas y alas: ir del panel alto al borde bajo. En troneras se
    // alterna el hombro de apoyo y se dispara por el centro. En muretes
    // bajos se sale en vertical sin invadir el flanco del compañero.
    const side=b.tops[0]>b.tops[2]?-1:1
    const rest=b.type==='port'?(u.attacks%2?u.lane:-u.lane)*.34:b.type==='ramp'?.22*side:0
    const peek=b.type==='wing'||b.type==='ramp'?-.32*side:0
    const offset=b.x-u.anchor+b.width*(rest*u.duck+peek*(1-u.duck))*(u.line&&b.type!=='port'?.67:1)
    const goal=offset*smooth((t-.16)/1.05)*mobile
    u.sideStep+=clamp(goal-u.sideStep,-2.06*dt,2.06*dt)
    u.x+=u.sideStep
  }else{
    u.duck*=Math.exp(-10*dt)
    const flank=u.lane===team.flank
    const step=flank?-.83*u.lane:.39*u.lane
    const goal=mobile*arrive*(step+.18*Math.sin(t*1.82+u.slot))
    const shift=(goal-u.sideStep)*(1-Math.exp(-dt*3.12))
    u.sideStep+=shift
    u.x+=u.sideStep
    u.run=Math.max(u.run,clamp(Math.abs(shift)/Math.max(.001,dt)*.48))
  }
  const response=u.order&&u.order.attack===u.attacks&&!u.shield?.hp?u.order:null
  const follow=1-Math.exp(-dt*3.6)
  u.responseX+=((response?.x??0)*mobile*arrive-u.responseX)*follow
  u.responseZ+=((response?.z??0)*mobile*arrive-u.responseZ)*follow
  u.x=clamp(u.x+u.responseX,-3.54,3.54)
  u.z=clamp(u.z+u.responseZ,-12.55,-5)
  if(u.kind==='boss'||u.kind==='drone'||u.shield?.hp)return
  // Un lateral del corredor puede quedar ocupado por la barrera de un
  // compañero. Desviar la carrera antes de llegar al borde de la placa.
  for(const b of g.boxes){
    if(!b.hp||b.base<-.35)continue
    const gap=b.width*.5+.48,d=u.x-b.x
    if(Math.abs(d)>=gap)continue
    const side=Math.sign(u.anchor-b.x)||u.lane
    const avoid=smooth((1.53-Math.abs(u.z-b.z))/.84)
    u.x+=avoid*(b.x+gap*side-u.x)
  }
}
