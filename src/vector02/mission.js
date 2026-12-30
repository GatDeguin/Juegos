import {complete,getSector,guns,jobs,loadouts,cycleSlot,armoryRank,equipped,validSlot} from './case.js'
import {escort,roster} from './escort.js'
import {newPlate,scramble,shift,sweep} from './cover-run.js'
import {departure,walk} from './departure.js'
import {approach,orders,assign,command,move,regroup,clearPulse} from './patrol.js'
import {coverPlan,defend,makeBarricade,barrierHit} from './cover.js'
import {positions,pressure,raiseShields,retire} from './tactics.js'
import {serviceDocks,dispatch,doors,laneOf} from './dispatch.js'
import {post,takePost} from './formation.js'
import {warnTime,volley,follow,coveringShot,leadFire,muzzlePoint} from './volleys.js'
import {fixtures,sightline,strikeFixture} from './breakables.js'
import {panic} from './panic.js'
import {loadCapsule,launchCapsule,deploy,clearAir} from './disruption.js'
import {fitKit,kitTarget,openKit,hurtVector,tickVitals,recoil} from './vitals.js'
import {currentPose,impactPoint,registerImpact,settle} from './impact.js'
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const codes={g:'guard',h:'hound',d:'drone',b:'boss'}
const spec={
 guard:[1.64,.49,1.84,4],hound:[.67,.57,.87,3],drone:[0,.48,.46,2],boss:[2.36,1.53,3.54,23],
 civil:[1.2,.36,1.72,1],suspect:[1.18,.36,1.72,1]
}
const dist=(a,b)=>Math.hypot((a.x-b.x)*16/9,a.y-b.y)
const screenH=2*Math.tan(29*Math.PI/180)
const lanes=[[-2.95,.22,2.9],[2.35,-2.44,.14],[-1.98,2.65,-.11],[2.96,-.42,-2.7]]
export function panels(count){
 return Array.from({length:count},(_,j)=>({x:.5+(j-(count-1)*.5)*.238,y:.635}))
}
export class Mission{
 constructor(file,prefs={},mode='campaign',custom=null){
   this.file={...file};this.prefs=prefs;this.mode=mode
   this.sector=getSector(file.index,file.route)
   this.shelter=coverPlan(file.index,file.route)
   this.plate=newPlate()
   this.shoulder=.5;this.brace=this.blindQueue=0
   if(custom)Object.assign(this.sector,custom)
   this.events=[];this.units=[];this.projectiles=[];this.boxes=[];this.wave=-1
   this.t=0;this.dt=0;this.actionTime=0;this.progress=0;this.phase='travel'
   this.reduced=!!prefs.reduced;this.level=prefs.level??1;this.maxHP=[7,5,3][this.level];this.hp=this.maxHP
   this.injury=this.recovery=null;this.kit=fitKit(this,custom)
   this.armory=armoryRank(prefs.armory)
   this.slot=equipped(file,prefs,this.armory)
   this.triggerHeld=false
   this.ammo=guns.map(g=>g.cap)
   this.cool=0;this.cover=0;this.reload=0;this.kick=0;this.hurt=0;this.chain=0;this.hit=0
   this.serial=0;this.transition=0;this.aim={x:.5,y:.5};this.relay=0
   const extra=this.sector.waves.reduce((n,s)=>n+Math.max(0,s.length-3),0)
   this.seconds=mode==='attack'?18+this.sector.waves.length*5+extra*2.6:Infinity
   this.camera={x:0,y:1.58,z:4};this.signed=0;this.focus=-1;this.focusTime=0;this.hold=0;this.free=false
   this.nextSpawn=0;this.lastAlert=-9;this.choice=0;this.message='';this.messageTime=0
   this.burst=0;this.squad=null;this.supportIn=.85+this.sector.s*.4;this.supportSide=this.sector.index%2?1:-1
   roster(this)
   this.docks=serviceDocks(this)
   this.signals=file.mistakes;this.danger=0;this.spawn()
   // Una oportunidad por sector. Luz ámbar abre la compuerta de salida,
   // turquesa frena las máquinas y blanco dispara la defensa de Zero.
   const resource={1:'exit',4:'shock',6:'exit',8:'pulse',10:'shock',12:'exit',13:'pulse',16:'shock',
     18:'pulse',19:'exit',21:'shock',22:'pulse',23:'exit',24:'pulse',27:'shock',29:'pulse'}[this.sector.index]
   this.aux=!custom&&resource?{resource,x:this.sector.index%2?4.08:-4.08,y:2.16,z:-5.21,used:false}:null
   this.shutdown=0
   this.fixtures=fixtures(this)
 }
 emit(name,point={},more={}){this.events.push({name,point:{x:point.x??.5,y:point.y??.5},weapon:this.weapon,...more})}
 say(text,seconds=1.7){this.message=text;this.messageTime=seconds}
 get loadout(){return loadouts[this.slot]}
 get weapon(){return this.loadout.weapon}
 get gun(){return guns[this.weapon]}
 get endDelay(){
   if(this.phase!=='clear')return 1.72
   if(this.file.finished&&this.sector.job==='off')return 3.55
   return this.exit&&!this.reduced?this.exit.duration:this.task?1.65:.9
 }
 get task(){return jobs[this.sector.job]}
 // Zero ejecuta las órdenes de paso que no tienen alternativa, sin
 // apoderarse de decisiones, identificaciones ni maniobras físicas.
 get handoff(){
   return ({doors:'Abriendo las puertas del andén',start:'Dando vía libre a Soto',seal:'Abriendo el mamparo',
     uncouple:'Separando el vagón vacío',copy:'Leyendo la memoria del taller',proof:'Enviando pruebas a fiscalía'})[this.sector.job]
 }
 get terminal(){return ['vera','orsini'].includes(this.sector.job)}
 // Todas las modalidades apuntan al mismo mecanismo que dibuja el HUD.
 get caseTurn(){return this.reduced?0:.077*Math.sin(.96*this.t)+.16*(this.aim.x-.5)}
 get tracking(){
   const job=this.sector.job
   return job==='board'||job==='relay'||(job==='brake'&&this.signed===1)
 }
 targets(){
   const job=this.sector.job
   if(this.terminal)return [this.head(this.units.find(u=>u.friend))]
   const t=this.reduced?0:Math.max(0,this.actionTime-.39)*(this.prefs.assist?.63:1)
   // El bulón y la aguja se dibujan con estos mismos centros en instruments.js.
   if(job==='board')return [{x:.5+.198*Math.sin(1.08*t-.95),y:.552}]
   if(job==='brake'){
     const a=-2.47+.96*(1+Math.sin(t*1.41-.92))
     return [{x:.366,y:.53},{x:.612+.078*Math.cos(a),y:.53+.139*Math.sin(a)}]
   }
   if(job==='relay')return [{x:.5+.111*Math.cos(.86*t+.5),y:.51+.152*Math.sin(.86*t+.5)}]
   if(job==='locks'||job==='case'||job==='deliver'){
     const ca=Math.cos(this.caseTurn),sa=Math.sin(this.caseTurn)
     const lock=x=>this.project(x*ca+.277*sa,1.825,-2.26+.277*ca-x*sa)
     if(job==='locks')return [lock(-.4),lock(.4)]
     const chip=this.project(.254*sa,1.58,-2.26+.254*ca)
     return job==='case'?[chip]:[chip,{x:.5,y:.657}]
   }
   if(job==='off')return [{x:.5,y:.65},this.project(0,3.138,-13.942)]
   return panels(this.task[1].length)
 }
 get bossShield(){return this.units.some(u=>u.kind==='drone'&&u.hp>0&&!u.disarmed)}
 get beacon(){return this.aux?this.project(this.aux.x,this.aux.y,this.aux.z):null}
 spawn(){
  const {waves,index,people,m}=this.sector
  this.wave++
  const group=waves[this.wave]||''
  this.patrol=orders(this,group)
  this.patrol.blockCredit=group.length*2
  const spawnOne=(kind,x,z,i,friend=false)=>{
   const [weak,r,height,health]=spec[kind]
   const hp=health+(m>5&&!friend&&kind!=='drone'?1:0)+(kind==='boss'?m-3:0)
   const sign=x<0?-1:1
   const delay=friend?0:i*.41
   const period=3.32-.109*m-.35*(this.level-1)+(kind==='drone'?-.12:kind==='boss'?-.44:0)
   const u={kind,friend,id:this.serial++,variant:kind==='boss'?(m===3?0:m===7?1:2):(index*3+i+this.wave)%6,sign,r,height,weak,hp,max:hp,anchor:x,x,z,base:z,y:0,
     age:-delay,next:period+i*.94+(this.wave===0&&index===0?1.8:.42),period,attacks:0,
     duck:0,warn:0,run:0,fall:0,throwing:0,rescued:0,hit:0,leave:0,held:0,shield:null}
   if(kind==='guard')u.loadout=(index+this.wave*3+group.slice(0,i).split('g').length-1)%4
   if(kind==='civil')panic(this,u,0)
   if(!friend){
    assign(this,u,i)
    if(group.length>3)post(this,u)
    u.period=Math.max(1.48,u.period-.048*Math.max(0,m-2))
    if(defend(this,group,i)){
     u.shield=makeBarricade(this,u)
     this.boxes.push(u.shield)
     if(kind==='guard')u.role='bunker'
    }
   }
   this.units.push(u)
  }
  const first=this.units.length
  for(let i=0;i<group.length;i++){
   const kind=codes[group[i]]
   const x=laneOf(this,lanes,group,this.wave,i)
   const z=kind==='boss'?-8.9:kind==='hound'?-7.3:kind==='drone'?-8.45-i*.28:-6.1-((i+index)%3)*1.25
   spawnOne(kind,x,z,i)
  }
  const team=this.units.slice(first)
  dispatch(this,team)
  // Conservar la primera intervención de los pasajeros y el tutorial.
  for(const u of team)if(u.shield&&u.slot>0&&m>=4)u.next=Math.min(u.next,4.37)
  if(m>=3&&group.length<=3&&(this.wave||![13,16,23].includes(index))){
   for(const u of team){
     const lead=2.59-.131*(m-3)-.09*(this.level-1)
     const arrival=u.patrolling?0:u.entryTime+.38
     u.next=Math.max(arrival,lead+u.slot*.29,u.shield?2.67:0)
   }
  }
  if(!this.wave)for(let i=0;i<people;i++){
   const sign=(index+i)%2===0?1:-1
   // Vera y Orsini se refugian a los lados de sus puestos. Con movimiento
   // reducido los guardias se quedaban quietos detrás de sus antiguos sitios.
   const lateral=this.terminal?3.33:people===2?3.39:2.79
   spawnOne(this.terminal?'suspect':'civil',sign*lateral,i?-5.3:-4.93,i+3,true)
  }
  positions(this,team)
 }
 project(x,y,z){
   const d=Math.max(.1,(this.camera.z-z)*screenH)
   return {x:.5+(x-this.camera.x)/(d*16/9),y:.5-(y-this.camera.y)/d,d}
 }
 head(u){
   const pose=u.kind!=='boss'&&currentPose(u)
   if(pose?.optic)return this.project(pose.eye.x,pose.eye.y,pose.eye.z)
   return this.project(u.x,u.y+u.weak-u.duck*(u.friend?.39:.40)-(u.drop||0),u.z)
 }
 boxPoint(b){return this.project(b.x,b.height*.5+(b.base??0),b.z)}
 locate(u,dt,active){
   u.hit=clamp(u.hit-dt*5)
   if(!u.hp){u.fall=clamp(u.fall+dt*(this.reduced?6:1/1.7));return}
   if(active&&!(u.jammed>this.t))u.age+=dt
   u.flash=clamp((u.flash||0)-dt*(u.kind==='guard'?13:7))
   const t=Math.max(0,u.age)
   if(u.friend){
     if(u.rescued){
       // Salir hacia Vector, por dentro de los postes de SOS y delante
       // del pasaje de fondo. La salida lateral atravesaba la pared.
       u.leave+=dt
       const t=u.leave,r=Math.min(1,t/.56),from=u.departX??u.anchor
       const lane=u.sign*(this.sector.index>=17?2.46:3.38)
       const pace=Math.min(1,t*5)
       u.run=this.reduced?0:pace
       u.x=from+(lane-from)*r*r*(3-2*r)
       u.z=u.base+4.06*(t*pace-.1*pace*pace)
       const yaw=Math.atan2((lane-from)*6*r*(1-r)/.56,4.06*pace)
       const head=Math.atan2(-from,-u.base)
       u.heading=head+(yaw-head)*Math.min(1,t*6)
       u.duck*=Math.exp(-9*dt)
     }else if(u.kind==='civil')panic(this,u,dt)
     else{
       u.duck=this.reduced?.21:clamp(.24+.26*Math.sin(t*2.7+u.id)+.5*this.danger)
       u.x=u.anchor+(this.reduced?0:.104*Math.sin(t*1.78))
     }
     return
   }
   if(u.grounded||u.disarmed){
     settle(u,dt)
     if(u.disarmed&&!u.offlineIn){
       // El último apoyo puede romperse detrás de una chapa o al salir
       // por una puerta. La baja no depende de acertar un remate invisible.
       const y=u.kind==='drone'?0:u.height*.55-u.drop-.31*u.duck
       const impact={x:0,y,z:.09}
       u.hp=0
       this.defeat(u,this.project(u.x,u.y+y,u.z),{u,impact,zone:'core',offline:true})
     }
     return
   }
   if(!this.shutdown)move(this,u,dt)
   else u.vx=u.vz=0
 }
 attack(u,dt){
   if(u.disarmed)return
   if(u.salvo)follow(this,u,dt)
   if(u.age<0||u.friend||u.hp<=0||u.jammed>this.t)return
   if(u.inside){
     // El tiempo de entrada ya está incluido en la preparación del arma.
     // Reservar el aviso completo al salir, incluso si se demoró el paso.
     // Las patrullas pesadas de ARGOS preparan incluso al escudero
     // en marcha. El resto primero toma su posición de resguardo.
     if(!this.shutdown&&(!u.shield||u.kind==='guard'&&this.sector.m>=6))u.next=Math.max(1.51,u.next-dt)
     return
   }
   if(this.shutdown>0||u.stun>0){
     u.stun=Math.max(0,u.stun-dt);u.next=Math.max(u.next,1.13)
     u.warn=u.throwing=0;u.alert=false;return
   }
   if(u.line&&this.sector.m>=5)coveringShot(this,u)
   // Sin telemetría sólo el segundo barrido logra una fijación. El
   // primero pasa de largo y no debe disparar la alarma de tiro certero.
   const blind=u.damage.head>=1&&(u.attacks-u.blindAt)%2===0
   if(blind){u.next-=dt;u.warn=0}
   else{
     const time=warnTime(this,u,dt)
     u.warn=clamp(1-u.next/time)
   }
   const counter=u.order?.type==='counter'&&u.order.attack===u.attacks
   const throwing=u.kind==='guard'&&Math.max(u.damage.armL,u.damage.armR,u.damage.head,u.damage.core)<1&&
     (counter||(u.id+u.attacks+this.sector.m)%(u.line?4:2)===0)
   leadFire(this,u,throwing)
   u.throwing=throwing?u.warn:0
   if(!u.throwing)u.payload=null
   else if(!u.alert)u.payload=loadCapsule(this,u)
   if(u.warn>0&&!u.alert){
     u.alert=true
     if(this.t-this.lastAlert>.3){this.emit('danger',this.head(u));this.lastAlert=this.t}
   }
   this.danger=Math.max(this.danger,u.warn)
   if(u.next>0)return
   // Separar ataques para que cada señal tenga una respuesta posible.
   if(this.patrol.attackLock>0){u.next=this.patrol.attackLock;return}
   this.patrol.attackLock=throwing?.64:.43
    const p={x:u.x,y:u.y+u.weak-.2,z:u.z+.14,age:0,thrown:throwing,duration:throwing?1.32+.15*(1-this.level):.31,
    endX:(u.id%2?1:-1)*.12,source:u.id}
   if(throwing){
    p.x+=u.sign*.34
    if(u.orientation)p.orientation=u.orientation.clone()
    if(!u.payload&&u.shield?.hp){p.sourceBox=u.shield;this.breakBox(u.shield)}
   }
   // El controlador aporta el último punto visible de salida de la mano
   // o del emisor antes del disparo. El simulador puro usa la pose nominal.
   const anchor=throwing?u.grip:muzzlePoint(u)
   if(anchor&&Number.isFinite(anchor.x)&&anchor.z<-1.5){
     p.x=anchor.x;p.y=anchor.y;p.z=anchor.z
   }
   if(throwing&&u.payload)launchCapsule(this,u,p)
   u.payload=null
   if(blind){
     p.blind=p.pressure=true;p.dangerous=false
     p.endX=.89*u.sensorBias;p.endY=1.78
     if(u.kind==='guard')p.loadout=u.loadout
   }else volley(this,u,p)
   p.kind=u.kind;this.projectiles.push(p);this.emit('throw',this.head(u),{p})
   const impairment=Math.max(u.damage.armL,u.damage.armR,u.damage.head,u.damage.rotorL,u.damage.rotorR,.72*u.damage.core)
   u.next=u.period+(u.id%3)*.28+.89*impairment;u.attacks++;u.alert=false;u.warn=u.throwing=0
   if(u.order&&u.attacks>u.order.attack)u.order=null
   u.flash=throwing?0:1
   if(u.kind==='hound')u.next+=.44
 }
 breakBox(b){b.hp=0;this.emit('break',this.boxPoint(b),{b})}
 strikeBox(b,x,y,z,power){
   b.hitX=x-b.x;b.hitY=y-(b.base??0);b.hitZ=z-b.z
   b.hp=Math.max(0,b.hp-power)
   if(!b.hp)this.breakBox(b)
   else this.emit('hit',this.project(x,y,z),{b})
 }
 // La boca del arma depende de la pose animada. Comprobar también los
 // tiros de las máquinas, incluso si una avería les cambió la puntería.
 obstructed(p,dt){
   const start=this.flight(p)
   p.age+=dt
   const end=this.flight(p),dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z
   let first=Infinity,wall
   for(const b of this.boxes){
     const t=barrierHit(b,start.x,start.y,start.z,dx,dy,dz)
     if(t<=1&&t<first){first=t;wall=b}
   }
   const prop=sightline(this,null,start,end)
   if(prop&&prop.t<first){strikeFixture(this,prop,1,true);return true}
   if(!wall)return false
   this.strikeBox(wall,start.x+first*dx,start.y+first*dy,start.z+first*dz,1)
   return true
 }
 rescue(u){
  if(u.rescued)return
  u.rescued=1;u.departX=u.x;this.file.saved++;this.file.score+=250
  this.emit('rescue',this.head(u));this.say('Civil a salvo   +250',1.15)
 }
 flight(p){
   const t=clamp(p.age/p.duration)
   if(p.stray)return {x:p.x+(p.target.x-p.x)*t,y:p.y+(p.target.y-p.y)*t,z:p.z+(p.target.z-p.z)*t}
   // Las cargas detonan en el plano de la defensa. Al llevar la caja
   // hasta el ojo ocupaba el visor entero durante el último fotograma.
   if(p.payload)return {
    x:p.x*(1-t)+p.endX*t,y:p.y*(1-t)+p.endHeight*t+p.arc*t*(1-t),z:p.z*(1-t)-p.stop*t
   }
   // Al bajar, el borde intercepta también los tiros que pasarían de largo.
   // Mantener la misma trayectoria desde la boca hasta la rotura visible.
   if(!p.thrown&&this.cover>.54){
     const x=p.strikeX??clamp(.13*p.x+.86*p.endX,-.49,.49)
     const h=this.camera.y+.098-(this.shelter.drop-.37)*.33-.173
     return {x:p.x*(1-t)+(this.plate.to+x)*t,y:p.y*(1-t)+h*t,z:p.z*(1-t)-this.shelter.depth*t}
   }
   if(p.pressure)return {x:p.x*(1-t)+(this.plate.x+p.endX)*t,y:p.y*(1-t)+p.endY*t,z:p.z*(1-t)+.75*t}
   const stop=p.thrown?this.shelter.depth:.43
   return {x:p.x*(1-t)+(this.plate.x+p.endX)*t,y:p.y*(1-t)+1.51*t+(p.thrown?3.8*t*(1-t):0),z:p.z*(1-t)-stop*t}
 }
 mark(p){const a=this.flight(p);return this.project(a.x,a.y,a.z)}
 damage(p){
   if(p.stray)return
   if(p.payload)return deploy(this,p)
   if(p.pressure&&this.cover<=.54)return
   if(p.thrown)this.emit('blast',this.mark(p),{kind:'charge',distance:this.shelter.depth,at:this.flight(p)})
   if(this.cover>.54||this.relay>.001){
    const hit=this.cover>.54,b=this.plate
    const shatter=hit&&--b.left===0
    this.emit('block',this.mark(p),{surface:hit?this.shelter.surface:'field',sourceX:p.x,endX:p.endX,
      strikeX:p.strikeX,shatter,pressure:!!p.pressure,left:b.left,post:b.serial})
    if(hit){
      b.shock=Math.min(1,b.shock+(p.pressure?.5:.91))
      b.side=Math.sign(p.strikeX||p.x-b.x)||1
    }
    if(shatter){
      const at=this.mark(p)
      scramble(this)
      this.emit('reinforce',at,{surface:this.shelter.surface,covered:true,side:Math.sign(b.to-b.from),duration:b.duration})
    }
    if(!p.followup&&!p.pressure&&this.patrol.blockCredit>0){
      this.patrol.blockCredit--;this.file.score+=30
    }
    return
   }
   if(this.hurt>.38)return
   hurtVector(this,p)
 }
 fail(reason){this.burst=0;this.squad=null;this.phase='failed';this.message=reason;this.transition=0;this.emit('lost')}
 trace(aim){
   const radius=this.gun.spread+(this.prefs.assist?.023:0)
   const pick=[]
   // El cierre encendido puede sobrecargarse desde que se oye el aviso.
   const gate=this.access
   if(gate.live){
     const q=this.project(gate.x,3.372,gate.z+.62)
     if(Math.abs(q.x-aim.x)*q.d*16/9<.36&&Math.abs(q.y-aim.y)*q.d<.164)pick.push({gate,q})
   }
   if(this.aux&&!this.aux.used&&dist(this.beacon,aim)<.048+radius)pick.push({aux:this.aux,q:this.beacon})
   for(const p of this.projectiles){
    if(!p.thrown)continue
    const q=this.mark(p)
    if(dist(q,aim)<radius+.34/q.d)pick.push({p,q})
   }
   for(const b of this.boxes)if(b.hp){
    const {x,y,z}=this.camera
    const t=barrierHit(b,x,y,z,(aim.x-.5)*screenH*16/9,(.5-aim.y)*screenH,-1)
    if(Number.isFinite(t)&&y+(.5-aim.y)*screenH*t>=0)pick.push({b,q:this.project(b.x,b.height*.5,z-t),depth:z-t-b.z})
   }
   for(const u of this.units){
    if(!u.hp||u.age<0||u.inside||u.leave>1.2)continue
    const q=this.project(u.x,u.y+u.weak-u.duck*(u.friend?.39:.40)-(u.drop||0),u.z)
    const dx=(aim.x-q.x)*16/9*q.d
    const height=u.height-(u.drop||0)
    const cy=u.kind==='drone'?u.y:u.y+height*.5-u.duck*.295
    const dy=(aim.y-this.project(u.x,cy,u.z).y)*q.d
    const r=u.r+radius*q.d,hei=(height-u.duck*.49)*.51+radius*q.d
    const nominal=Math.abs(dx)<r&&Math.abs(dy)<hei&&((dx/r)**2+(dy/hei)**2<1.42||dist(q,aim)<radius+.22/q.d)
    if(nominal||u.hitRig&&Math.abs(dx)<r+.78&&Math.abs(dy)<hei+.47){
      const point=u.friend?null:impactPoint(this,u,q,aim,nominal)
      if(u.friend||point)pick.push({u,q,point,critical:point?.optic||dist(q,aim)<.015+(u.kind==='boss'?.45:.205)/q.d})
    }
   }
   const kit=kitTarget(this,aim)
   if(kit)pick.push(kit)
   const prop=sightline(this,aim)
   if(prop)pick.push(prop)
   return pick.sort((a,b)=>a.q.d-b.q.d)[0]
 }
 shoot(blind=false){
   const g=this.gun
   if(!this.ammo[this.weapon]){this.burst=0;this.say('Cubrite para recargar',.7);return}
   const aim=blind?sweep(this):this.aim
   const target=this.trace(aim)
   // El seguro de Zero también comprueba el disparo disperso. No corregir
   // la trayectoria ni premiar el tiro si hay un pasajero en la línea.
   if(blind&&target?.u?.friend){this.burst=0;this.cool=.19;this.say('Zero · Civil en la línea de tiro',.58);return}
   // Cada bala vuelve a consultar la profundidad. Si una persona cruza la
   // mira, cancelar todo el resto de la ráfaga antes de gastar munición.
   if(this.burst&&target?.u?.friend){this.burst=0;this.cool=.24;return}
   pressure(this,aim)
   this.kick=1;this.cool=g.cool;this.file.shots++;this.ammo[this.weapon]--
   if(this.slot===0)this.cool=.19
   if(this.slot===1){
    this.burst=Math.min(this.ammo[0],this.burst?this.burst-1:2)
    if(!this.burst)this.cool=.235
   }
   if(blind){
     this.blindAim=aim
     this.brace=1
     if(!this.burst)this.cool=Math.max(this.cool,g.cool*1.26)
   }
   this.emit('shot',aim,{blind,range:target?Math.hypot((aim.x-.5)*16/9,aim.y-.5,1/screenH)*target.q.d:12})
   if(!target){this.chain=0;return}
   if(target.kit){openKit(this,target);return}
   if(target.fixture){strikeFixture(this,target,g.damage,false);return}
   const {u,p,q,b,aux,gate}=target
   if(gate){
     gate.tripped=true;gate.live=false;this.burst=0
     gate.held=this.t+1.13
     for(const arriving of gate.arrivals)if(arriving.inside){
       arriving.jammed=gate.held;arriving.next+=.36
     }
     this.emit('snap',q,{aux:{x:gate.x,y:3.372,z:gate.z+.62}})
     this.file.score+=85;this.file.hits++;this.hit=1
     this.say('Zero · Retuve la compuerta',.88)
     return
   }
   if(u?.friend){
     this.chain=0;this.file.mistakes++;this.file.score=Math.max(0,this.file.score-500)
     this.emit('wrong',q);this.say('Alto el fuego · Persona protegida   −500')
     u.duck=1;this.cool=.41;this.burst=0
     if(this.file.mistakes-this.signals>=3)this.fail('Tres disparos a personas protegidas')
     return
   }
   this.hit=1;this.file.hits++
   if(aux){
     aux.used=true;aux.usedAt=this.t;this.emit('gate',q,{aux})
     if(aux.resource==='exit'){
       for(const u of this.units)if(u.friend&&!u.rescued)this.rescue(u)
       this.say('Salida abierta · Paso seguro')
     }else if(aux.resource==='shock'){
       this.shutdown=3.25
       for(const b of this.boxes)if(b.hp)this.breakBox(b)
       this.say('Circuito interrumpido · Tres segundos')
     }else{
       this.relay=4;this.say('Zero · Escudo desplegado')
     }
     return
   }
   if(p){
     this.projectiles.splice(this.projectiles.indexOf(p),1);this.file.intercepts++;this.file.score+=160
     this.emit('intercept',q,{p})
     this.say((p.payload==='smoke'?'Humo neutralizado':p.payload==='flash'?'Cegadora neutralizada':'Intercepción')+'   +160',.86)
     return
   }
   if(b){
     this.strikeBox(b,b.x+(aim.x-q.x)*16/9*q.d,b.height*.5+(q.y-aim.y)*q.d,b.z+target.depth,g.damage)
     return
   }
   if(u.kind==='boss'&&this.bossShield){
    this.say('Drones activos · Cortá el campo primero',1.23);this.emit('block',q,{u});return
   }
   const power=registerImpact(this,u,q,target.point)
   const critical=target.critical&&(u.zone==='head'||u.zone==='core')
   const detail={u,critical,impact:u.impact,zone:u.zone,detached:u.breakSerial===u.serialHit}
   this.chain++
   if(u.disarmed&&u.disableChain==null)u.disableChain=this.chain
   u.hp=Math.max(0,u.hp-power-(critical?1:0))
   this.file.score+=critical?60:25
   if(u.hp){this.emit('hit',q,detail);return}
   this.defeat(u,q,detail)
 }
 defeat(u,q,detail){
   u.warn=u.throwing=u.flash=0
   u.salvo=u.payload=null
   regroup(this,u)
   const chain=detail.offline?u.disableChain:this.chain
   this.file.kills++;this.file.score+=120+Math.min(8,chain)*20
   if(u.home)retire(this,u)
   else if(u.shield?.hp&&!takePost(this,u))this.breakBox(u.shield)
   this.emit('kill',q,detail)
   if(chain===5){this.relay=2.8;this.say('Zero · Te cubro tres segundos')}
 }
 operate(dt,input){
   const labels=this.task[1],job=this.sector.job
   this.actionTime+=dt
   if(this.handoff){
     if(this.actionTime<.62)return
     this.signed=1;this.lastAction={k:0,at:this.actionTime,stroke:0}
     this.emit('gate',this.targets()[0],{job,action:0,done:true})
     this.win();return
   }
   const points=this.targets()
   const expanded=job==='route'||job==='verify'||job==='local'
   const k=points.findIndex((q,i)=>{
     if(job==='off')return i===this.signed&&dist(q,this.aim)<(i?.096:.079)
     if(this.tracking){
       // Una vez sujeto, dejar un margen corto al borde del blanco.
       const margin=i===this.focus&&this.hold>.11&&input.cam&&!input.lost&&!input.covered?.012:0
       return i===this.signed&&dist(q,this.aim)<(this.prefs.assist?.108:.079)+margin
     }
     if(job==='deliver'&&i===1)return Math.abs(q.x-this.aim.x)<.066&&Math.abs(q.y-this.aim.y)<.046
     if(['case','locks','deliver'].includes(job))return dist(q,this.aim)<.078
     if(job==='brake')return i===0&&dist(q,this.aim)<.09
     if(expanded)return Math.abs(q.x-this.aim.x)*1600<=157.01&&
       this.aim.y*900>=(job==='route'?332:422)&&this.aim.y*900<=643
     return Math.abs(q.x-this.aim.x)<(this.terminal?.07:.098)&&Math.abs(q.y-this.aim.y)<(this.terminal?.124:.079)
   })
   // Opcional con palma o permanencia. Agarrar la palanca y arrastrar
   // hacia abajo la libera antes. Un temblor, una oclusión o cambiar de
   // pestillo nunca trasladan la fuerza ni la permanencia al otro seguro.
   const tactile=job==='locks'&&k>=0&&k===this.signed&&(input.cam||input.dwell)
   if(!tactile||k!==this.focus||input.lost||input.covered||this.entry||!this.free)this.pull=null
   else if(this.hold>.14&&!this.pull&&this.aim.y<=points[k].y+.012)this.pull={k,y:this.aim.y,value:0}
   if(this.pull)this.pull.value=clamp((this.aim.y-this.pull.y-.014)/.046)
   if(k!==this.focus){this.focus=k;this.hold=0;this.focusTime=0}
   if(job==='locks'&&k>=0&&k<this.signed){this.hold=0;if(!input.fire)this.free=true;return}
   if(k>=0&&!input.lost)this.focusTime+=dt
   else this.focusTime=0
   if(!input.fire)this.free=true
   // Sólo una entrada nueva puede iniciar la permanencia. La posición de
   // tiro anterior no debe seleccionar una ruta ni identificar a nadie.
   if(input.lost)this.entry=this.aim
   else if(input.cam&&input.covered&&!this.terminal){this.hold=0;this.pull=null;this.focusTime=0;return}
   else if(this.entry&&dist(this.entry,this.aim)>.037)this.entry=null
   if(input.lost||this.actionTime<.38||k<0||!this.free){this.hold=0;return}
   if(this.terminal&&input.fire){this.say('Bajá el arma. Sostené la mira.',.8);this.hold=0;return}
   const confirm=(input.fire||this.pull?.value===1)&&!this.terminal&&!this.tracking
   // Todo el plano acepta clic o pinza. La permanencia requiere apuntar
   // hacia la etiqueta para que una mano centrada no confirme el folio.
   if(expanded&&!confirm&&this.aim.y<=.556){this.hold=0;return}
   if(!confirm&&this.entry&&!input.fire){this.hold=0;return}
   if(!confirm&&(this.terminal||this.tracking||input.cam||input.dwell)){
    this.hold+=dt*(this.tracking&&input.fire?1.34:1)
    if(this.hold<.92)return
   }else if(!confirm)return
   const stroke=this.pull?.value||0
   this.free=false;this.hold=0;this.pull=null
   if(job==='verify'&&k!==1||job!=='verify'&&job!=='route'&&k!==this.signed){
     this.say(job==='verify'?'Ese número no coincide':'Seguí el orden indicado',1);this.emit('wrong');return
   }
   const done=job==='route'||job==='verify'||this.signed+1===labels.length
   this.lastAction={k,at:this.actionTime,stroke}
   this.emit('gate',points[k],{job,action:k,done});this.signed++
   if(done){
    this.choice=k;this.win()
   }
 }
 win(){
   this.burst=0;this.squad=null;this.phase='clear';this.transition=0
   this.file=complete(this.file,this.sector.job,this.choice)
   if(this.file.index>this.file.aidUntil)delete this.file.aidUntil
   this.file.slot=this.slot
   this.file.weapon=this.weapon
   this.file.score+=this.hp*50
   this.exit=departure(this)
   this.emit(this.file.finished?'win':'clear')
 }
 update(dt,input){
  clearAir(this,dt);tickVitals(this,dt)
  if(['failed','clear'].includes(this.phase)){
    this.transition+=dt
    if(this.phase==='clear'&&this.exit){
      this.t+=dt
      this.kick=this.hurt=this.hit=0
      for(const b of this.boxes)if(!b.hp)b.breakAge+=dt
      raiseShields(this);doors(this)
      walk(this)
    }
    if(this.phase==='clear')escort(this,dt)
    for(const u of this.units)if(!u.hp&&u.fall<1||u.rescued&&u.leave<1.2)this.locate(u,dt,false)
    return
  }
  this.dt=dt;this.t+=dt
  this.shutdown=Math.max(0,this.shutdown-dt)
  this.aim={x:clamp(input.aim.x),y:clamp(input.aim.y)}
  for(const k of ['cool','kick','hurt','hit','relay','messageTime'])this[k]=Math.max(0,this[k]-dt*({kick:5.7,hit:6,hurt:1.86}[k]||1))
  this.progress=ease(this.t/(this.reduced?.26:1.96))
  if(this.phase==='travel'&&this.progress>=1)this.phase='fight'
  const action=this.phase==='task'
  const moving=this.plate.age+dt<this.plate.duration
  const clearLane=this.wave===this.sector.waves.length-1&&this.transition>.29
  const covered=!action&&!clearLane&&(moving||input.covered||this.prefs.auto&&!this.ammo[this.weapon])
  if(!covered&&this.cover<.29)this.shoulder=this.aim.x
  this.cover+=(Number(!!covered)-this.cover)*(1-Math.exp(-dt*21))
  approach(this);shift(this,dt);recoil(this)
  const active=this.phase==='fight'
  if(!active||moving||!!covered!==!!this.wasCovered||input.lost)this.burst=0
  this.blindQueue=Math.max(0,this.blindQueue-dt)
  this.brace=Math.max(0,this.brace-3.5*dt)
  const pick=input.swap===cycleSlot?(this.slot+1)%(this.armory+1):input.swap
  if(active&&pick!==this.slot&&validSlot(pick,this.armory)){
    this.slot=pick;this.cool=.19;this.reload=0;this.burst=this.blindQueue=this.brace=0;this.emit('switch')
  }
  // Un clic, gatillo o pinza sostenido sólo inicia un tiro de la V-9.
  // El resto de la ráfaga conserva su cronómetro y sus protecciones.
  const pull=(input.fire||input.blind)&&(this.weapon!==0||!this.triggerHeld)
  this.triggerHeld=!!(input.fire||input.blind)
  if(covered&&!this.wasCovered)this.emit('cover',{},{surface:this.shelter.surface})
  if(!covered&&this.wasCovered)this.emit('uncover',{},{surface:this.shelter.surface})
  this.wasCovered=covered
  // Distinguir el gesto deliberado de disparo a ciegas del gatillo
  // apretado al entrar en la recarga automática con el cargador vacío.
  const hold=active&&covered&&input.covered&&!moving&&!input.lost&&!!this.ammo[this.weapon]
  if(!hold)this.blindQueue=0
  else if(pull&&(input.blind??input.fire))this.blindQueue=.23
  if(this.blindQueue||this.burst&&hold)this.brace=Math.min(1,this.brace+dt*13)
  if(covered&&!this.blindQueue&&!this.burst&&this.brace<.12&&this.ammo[this.weapon]<this.gun.cap){
    this.reload+=dt/this.gun.reload
    if(this.reload>=1){this.reload=0;this.ammo[this.weapon]=this.gun.cap;this.emit('reload')}
  }else this.reload=0
  this.danger=0
  doors(this)
  raiseShields(this)
  escort(this,dt,clearPulse)
  if(active)command(this,dt)
  for(const b of this.boxes)if(!b.hp)b.breakAge+=dt
  for(const u of this.units){this.locate(u,dt,active&&(!this.shutdown||u.friend));if(active)this.attack(u,dt)}
  if(action){this.operate(dt,input);return}
  if(!active)return
  this.seconds-=dt
  if(this.seconds<=0){this.fail('Se agotó el tiempo');return}
  if(hold&&(this.blindQueue||this.burst)&&this.brace>.77&&this.cover>.76&&this.cool<=0){
    this.blindQueue=0;this.shoot(true)
  }
  if((pull&&input.fire||this.burst)&&!input.lost&&this.cool<=0&&!covered&&this.cover<.29)this.shoot()
  if(this.phase==='failed')return
  for(let i=this.projectiles.length-1;i>=0;i--){
   const p=this.projectiles[i]
   if(this.obstructed(p,dt)){this.projectiles.splice(i,1);continue}
   if(p.age>=p.duration){this.projectiles.splice(i,1);this.damage(p);if(this.phase==='failed')return}
  }
  for(const u of this.units)if(u.friend&&!this.terminal&&!u.rescued){
    const near=dist(this.head(u),this.aim)<.067
    u.held=near&&!input.fire&&!covered&&!input.lost?u.held+dt:0
    if(u.held>.57)this.rescue(u)
  }
  if(this.units.some(u=>!u.friend&&u.hp>0)||this.projectiles.length){this.transition=0;return}
  this.transition+=dt
  if(this.transition>.59&&this.wave<this.sector.waves.length-1){
    // Esperar que la hoja y la plataforma queden libres para el relevo.
    if(this.access.open>.001||this.platform?.open>.001)return
    this.spawn();this.transition=0;return
  }
  if(this.wave<this.sector.waves.length-1)return
  const wait=this.sector.people&&!this.terminal
  if(wait&&this.transition>.29)for(const u of this.units)if(u.friend)this.rescue(u)
  if(this.transition>(wait?1.55:.87)){
    this.burst=0;this.squad=null
    if(this.task){this.entry=this.aim;this.phase='task';this.transition=0;this.messageTime=0}
    else this.win()
  }
 }
}
