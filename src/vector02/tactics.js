// Una posición de repliegue compartida por la patrulla. Se reserva al
// decidir el cruce, no al encarar el blanco ni al apuntar por primera vez.
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const ease=n=>clamp(n)**2*(3-2*clamp(n))
export function positions(g,team){
 const point=team.find(u=>u.shield)
 if(!point)return
 const b=point.shield
 b.wave=g.wave
 if(g.wave){
   b.elevate=g.t
   b.base=-b.height-.035
 }
 if(point.kind!=='guard'||point.line)return
 const wide=b.width>1.7,dir=b.x>0?-1:1
 const options=Math.abs(b.x)<.6?[dir,-dir]:[dir]
 for(const side of options){
  const w=wide?1.33:1.19
  const dx=(b.width+w)*.5+.58
  const x=b.x+side*dx
  if(Math.abs(x)>3.18)continue
  // Reservar el pasillo de carga, la trayectoria de los pasajeros y las
  // otras calles. No vale atravesar un compañero para llegar al refugio.
  if(team.some(v=>v!==point&&v.kind!=='drone'&&Math.abs(v.anchor-x)<1.32))continue
  if(g.units.some(v=>v.friend&&Math.abs(v.x-x)<1.22&&Math.abs(v.z-b.z)<.96))continue
  const tall=1.18+.056*(g.shelter.slot%4),low=.75+.064*(g.shelter.slot%3)
  const panels=[{x:-w*.29*side,z:.052,w:w*.42,h:low},{x:w*.21*side,z:-.083,w:w*.58,h:tall}]
  const max=Math.max(2,b.max-1)
  const spare={...b,owner:64+point.id,spare:true,x,z:b.z+.13,width:w,height:tall,panels,
    type:'wing',tops:side<0?[tall,tall,low]:[low,tall,tall],max,hp:max}
  if(g.wave)spare.base=-tall-.035
  point.reserve=spare;point.home=b;g.boxes.push(spare)
  break
 }
}

export function raiseShields(g){
 for(const b of g.boxes){
   if(b.elevate!=null&&b.hp){
    const k=ease((g.t-b.elevate-(b.spare?.22:.04))/(g.reduced?.22:.73))
    b.base=-(b.height+.035)*(1-k)
    if(k===1)b.elevate=null
   }
   if(b.retract!=null)b.base=-(b.height+.035)*ease((g.t-b.retract)/.64)
 }
}
export function retire(g,u){
 if(!u.home)return
 for(const b of [u.home,u.reserve]){
  if(!b.hp)continue
  b.retract=g.t;b.hp=0;b.breakAge=0
 }
}
export function pressure(g,aim=g.aim){
 for(const u of g.units){
  if(!u.hp||u.friend||u.inside||u.age<0)continue
  const pt=g.head(u)
  const d=Math.hypot((aim.x-pt.x)*16/9,(aim.y-pt.y)*.74)*pt.d
  if(d>1.19)continue
  u.incoming=g.t
  // Si un compañero está fijado, otro toma la iniciativa. Nunca acortar
  // la señal que ya avisa de un ataque.
  if(g.t<(g.patrol.screenAt??0)||u.warn||u.age<.75)continue
  const partner=g.units.find(v=>v!==u&&!v.friend&&v.hp&&!v.inside&&v.age>v.entryTime*.87&&!v.stun&&!v.warn&&v.next>2.05)
  if(!partner)continue
  g.patrol.screenAt=g.t+3.28
  partner.next=Math.max(1.79,partner.next-.45)
  u.next=Math.max(u.next,partner.next+.67)
 }
}

function free(g,u,x){
 for(const v of g.units){
  if(v===u||v.friend||!v.hp||v.kind==='drone'||v.inside)continue
  if(Math.abs(v.z-u.base)<1.07&&v.x>Math.min(x,u.x)-.91&&v.x<Math.max(x,u.x)+.91)return false
 }
 return true
}
export function relocate(g,u,dt){
 if(!u.reserve||g.reduced||u.age<u.entryTime||u.stun||u.warn||u.damage.legL>=1||u.damage.legR>=1)return
 const dest=u.shield===u.home?u.reserve:u.home
 if(!dest.hp||dest.base<-.02||g.t<(u.restUntil??0))return
 const underFire=g.t-u.incoming<1.13||u.shield.hp<(u.lastIntegrity??u.shield.max)
 const watched=g.cover>.85&&u.age>u.entryTime+1.22
 if(!underFire&&!watched&&u.shield.hp&&u.attacks<1)return
 if(u.attacks===u.crossed&&!underFire&&u.shield.hp)return
 if(u.next<1.67||!free(g,u,dest.x))return
 const old=u.shield
 const x=dest.x+(dest.tops[0]>dest.tops[2]?-1:1)*.12
 const duration=.31+Math.abs(u.x-x)/3.14
 u.crossing={old,dest,age:0,duration,x0:u.x,x}
 u.next=Math.max(u.next,duration+1.56)
 u.lastIntegrity=dest.hp
 u.crossed=u.attacks;u.restUntil=g.t+duration+2.06
 // El compañero continúa cubriendo la carrera desde su calle.
 const mate=g.units.find(v=>v!==u&&!v.friend&&v.hp&&!v.inside&&!v.stun&&v.age>v.entryTime)
 if(mate&&mate.next>2.13)mate.next=Math.max(1.7,mate.next-.53)
 g.emit('relocate',g.head(u),{u})
}

export function cross(u,dt){
 const r=u.crossing
 if(!r)return
 if(!u.stun)r.age+=dt
 const k=clamp(r.age/r.duration)
 if(r.z0!=null){
   u.z=r.z0+(u.base-.11-r.z0)*ease(k/.46)+.11*ease((k-.82)/.18)
   u.x=r.x0+(r.x-r.x0)*ease((k-.38)/.62)
 }else{
   u.x=r.x0+(r.x-r.x0)*ease(k)
   u.z=u.base-.19*Math.sin(k*Math.PI)
 }
 u.run=Math.sin(k*Math.PI)
 u.duck+=((.43+.32*Math.cos(k*2*Math.PI))-u.duck)*(1-Math.exp(-dt*12))
 if(k>=1){
   u.anchor=r.x;u.sideStep=0
   u.shield=r.dest;u.crossing=null
   u.lane=u.sign=Math.sign(r.x)||u.sign
 }
}
