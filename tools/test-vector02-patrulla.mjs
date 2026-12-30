import assert from 'node:assert/strict'
import {checkpoint,guns,getSector} from '../src/vector02/case.js'
import {Mission} from '../src/vector02/mission.js'
import {clearPulse} from '../src/vector02/patrol.js'
import {mooring} from '../src/vector02/estuary.js'
import {fracture} from '../src/vector02/fracture.js'
import {Group,Object3D} from 'three'

const idle={aim:{x:.02,y:.03},fire:false,covered:false,lost:false,swap:-1}
const tick=(g,input={},hz=120)=>g.update(1/hz,{...idle,...input})
function wait(g,predicate,seconds=8,input={},hz=120){
  for(let n=0;n<seconds*hz&&!predicate();n++)tick(g,input,hz)
  assert.ok(predicate(),[g.sector.title,g.phase,g.t,g.message].join(' · '))
}
function station(index=0,wave='g',weapon=0,people=0,reduced=false){
  const g=new Mission(checkpoint(index),{armory:3,slot:weapon+1,reduced},'campaign',{waves:[wave],people,job:''})
  wait(g,()=>g.phase==='fight')
  return g
}
function event(g,name){return g.events.filter(e=>e.name===name)}

// Un aliado nunca dispara a través del pasajero o del metal entero.
// La apertura de la chapa devuelve la línea de visión.
{
  const g=station(18,'g',0,1),person=g.units.find(u=>u.friend)
  Object.assign(person,{x:2.7,z:-5.2,duck:0})
  const clear=()=>clearPulse(g,2.7,1.4,-3.9,2.7,.87,-7.64)
  assert.equal(clear(),false)
  person.x=3.64
  g.boxes=[{hp:1,height:1.13,width:1.69,x:2.7,z:-6.65}]
  assert.equal(clear(),false)
  g.boxes[0].hp=0
  assert.equal(clear(),true)
}
for(const hz of [30,60,120]){
  const g=station(0,'g',0,2)
  for(const p of g.units.filter(u=>u.friend)){
    g.rescue(p)
    let z=p.z
    for(let i=0;i<hz;i++){
      g.locate(p,1/hz,false)
      assert.ok(p.z>=z&&Math.abs(p.x)<3.56&&Number.isFinite(p.heading))
      assert.ok(Math.hypot(p.x-4.53,p.z+5.61)>.85)
      z=p.z
    }
    assert.ok(p.z>-1.71)
  }
}
for(const low of [false,true]){
  let prior
  for(const hz of [30,60,120]){
    const root=new Group(),b={owner:1,width:1.69,max:3,hp:3,breakAge:0}
    const wall=fracture(root,b),geo=root.children[0].geometry
    b.hitX=.44;b.hitY=.39;b.hp=1;wall.update(b,low)
    b.hp=0
    for(let i=0;i<=Math.ceil(hz*1.4);i++){
      b.breakAge=i/hz;wall.update(b,low)
      const a=geo.attributes.position.array
      for(let j=1;j<a.length;j+=3)assert.ok(a[j]>=0&&a[j]<4)
    }
    const p=geo.attributes.position
    if(prior)assert.deepEqual(p.array,prior)
    prior=p.array.slice()
    const version=p.version
    wall.update(b,low);assert.equal(p.version,version)
    wall.dispose();assert.equal(root.children.length,0)
  }
}
{
  const buoy=new Object3D()
  for(let j=0;j<600;j++){
    mooring(buoy,6.2,-5.15,j/30)
    assert.ok(Math.abs(buoy.position.y+.39)<=.1421)
    assert.ok(Math.abs(buoy.rotation.x)<.37&&Math.abs(buoy.rotation.z)<.37)
  }
}

// El primer flanco del ratón, pinza o gatillo solicita la ráfaga completa.
for(const hz of [30,60,120]){
  const g=station()
  tick(g,{fire:true},hz)
  for(let n=0;n<hz;n++)tick(g,{},hz)
  assert.equal(g.file.shots,3)
  assert.equal(event(g,'shot').length,3)
  assert.equal(g.ammo[0],guns[0].cap-3)
  assert.equal(g.burst,0)
}
for(const input of [{covered:true},{lost:true,fire:true},{swap:2}]){
  const g=station()
  tick(g,{fire:true})
  assert.equal(g.burst,2)
  tick(g,input)
  for(let n=0;n<80;n++)tick(g)
  assert.equal(g.file.shots,1)
  assert.equal(g.burst,0)
}
for(const extra of [1,2]){
  const g=station(0,'g',0,1)
  tick(g,{fire:true})
  wait(g,()=>g.file.shots===extra)
  const aim=g.head(g.units.find(u=>u.friend))
  wait(g,()=>g.burst===0,1,{aim})
  assert.equal(g.file.shots,extra)
  assert.equal(g.file.mistakes,0)
  assert.equal(event(g,'wrong').length,0)
}
for(const weapon of [1,2]){
  const g=station(0,'g',weapon)
  tick(g,{fire:true})
  for(let i=0;i<85;i++)tick(g)
  assert.equal(g.file.shots,1)
}
// Los planos elevados se pueden confirmar de extremo a extremo con clic o
// pinza, pero la espera sobre la parte alta o el centro no elige nada.
for(const [index,job,slot,top] of [[17,'route',0,332],[15,'verify',1,422],[27,'local',0,422]]){
  for(const cam of [true,false])for(const x of [-157,157])for(const y of [top,642]){
    const g=new Mission(checkpoint(index),{},'campaign',{waves:[],people:0,job})
    wait(g,()=>g.actionTime>.45)
    const aim={x:g.targets()[slot].x+x/1600,y:y/900}
    tick(g,{aim,cam,fire:true})
    assert.equal(g.signed,1,job+' '+x+','+y)
  }
  const g=new Mission(checkpoint(index),{},'campaign',{waves:[],people:0,job})
  wait(g,()=>g.actionTime>.45)
  const aim=g.targets()[slot]
  for(const y of [.5,.556]){
    for(let i=0;i<150;i++)tick(g,{aim:{x:aim.x,y},cam:true})
    assert.equal(g.signed,0)
    assert.equal(g.hold,0)
  }
  wait(g,()=>g.signed===1,2,{aim,cam:true})
}
// La zona se obtiene del trazado desde la mira, incluso si el contacto
// pasa por el lateral del modelo. Las piezas separan daño de estado y HP.
function strike(kind,x,y,zone,weapon=0){
  const g=station(0,kind,weapon,0,true)
  const u=g.units[0],aim=g.project(u.x+x,u.y+y,u.z)
  assert.equal(g.trace(aim)?.u,u)
  tick(g,{aim,fire:true})
  assert.equal(u.zone,zone)
  assert.equal(u.serialHit,1)
  assert.equal(u.hit,1)
  assert.ok(u.damage[zone]>0&&u.damage[zone]<=1)
  assert.ok(Object.values(u.impact).every(Number.isFinite))
  if(Math.abs(x)>.21)assert.equal(Math.sign(u.impact.x),Math.sign(x))
  const e=g.events.find(v=>v.name==='hit'||v.name==='kill')
  assert.deepEqual(e.impact,u.impact)
  assert.equal(e.zone,zone)
  return g
}
const blind=strike('g',0,1.64,'head')
assert.ok(blind.units[0].stun>0)
strike('g',0,1.23,'core')
strike('h',.18,.67,'head')
strike('d',0,0,'core',1)
strike('b',0,2.36,'core')
for(const [s,key] of [[-1,'L'],[1,'R']]){
  // Fulgor sólo suelta la placa. La V-9 rompe el apoyo del arma,
  // cancela el fuego y el apagado no deja la oleada bloqueada.
  const dent=strike('g',.275*s,1.28,'arm'+key,1)
  assert.ok(dent.units[0].damage['arm'+key]<1&&!dent.units[0].disarmed)
  wait(dent,()=>event(dent,'throw').length>0,8,{covered:true})
  const arm=strike('g',.275*s,1.28,'arm'+key)
  assert.equal(arm.units[0].damage['arm'+key],1)
  assert.ok(arm.units[0].disarmed)
  wait(arm,()=>arm.phase==='clear',8,{covered:true})
  assert.equal(event(arm,'throw').length,0)
  const leg=strike('h',.22*s,.3,'leg'+key)
  assert.ok(leg.units[0].next>leg.units[0].period+2)
  strike('g',.17*s,.5,'leg'+key)
  strike('b',1.31*s,2.18,'arm'+key)
  strike('b',1.14*s,.91,'leg'+key)
  const broken=strike('d',s*.4,0,'rotor'+key,1)
  const drone=broken.units[0]
  assert.ok(drone.hp>0&&drone.stun>0)
  wait(broken,()=>drone.y<2.1,2)
}
const plate=station(1)
const guard=plate.units[0]
assert.equal(guard.role,'bunker')
wait(plate,()=>guard.duck>.85)
assert.equal(plate.trace(plate.boxPoint(guard.shield))?.b,guard.shield)
wait(plate,()=>plate.projectiles.some(p=>p.thrown))
assert.equal(plate.projectiles[0].sourceBox,guard.shield)
assert.equal(guard.shield.hp,0)
assert.equal(event(plate,'break').length,1)
// Mismo relevo con y sin baja. El segundo guardia haría un disparo
// directo al seguir su rutina, pero responde con una carga si cae el jefe.
const squad=station(0,'ggh',2),control=station(0,'ggh',2)
const [leader,second,third]=squad.units
wait(squad,()=>leader.age>1.6)
wait(control,()=>control.units[0].age>1.6)
tick(control)
tick(squad,{aim:squad.head(leader),fire:true})
assert.equal(leader.hp,0)
assert.equal(second.order.type,'counter')
assert.equal(second.order.loss,leader.id)
assert.equal(third.order.type,'screen')
assert.ok(second.next<control.units[1].next)
assert.equal(control.units[1].order,null)
wait(squad,()=>second.responseX<-.27,1)
wait(squad,()=>second.attacks>0,3,{covered:true})
assert.equal(second.order,null)
assert.equal(event(squad,'throw')[0].p.source,second.id)
assert.equal(event(squad,'throw')[0].p.thrown,true)
wait(control,()=>control.units[1].attacks>0,8,{covered:true})
assert.equal(event(control,'throw').find(e=>e.p.source===second.id).p.thrown,false)
// Un cambio de plan no acorta una señal de peligro que ya apareció.
const late=station(0,'gg',2)
wait(late,()=>late.units[1].warn>.2,8,{covered:true})
wait(late,()=>late.cover<.05)
const due=late.units[1].next
tick(late,{aim:late.head(late.units[0]),fire:true})
assert.ok(Math.abs(late.units[1].next-due+1/120)<1e-6)
assert.equal(late.units[1].order.attack,late.units[1].attacks+1)
const fall=station(0,'g',2)
const target=fall.units[0]
tick(fall,{aim:fall.head(target),fire:true})
assert.equal(target.hp,0)
for(let n=0;n<102;n++)tick(fall)
assert.ok(Math.abs(target.fall-.5)<.001)
for(let n=0;n<103;n++)tick(fall)
assert.equal(target.fall,1)
assert.equal(event(fall,'kill').length,1)
// Las dos rutas llegan al mismo punto de apoyo, con cadencia y costados
// alternados. No matar unidades ni marcar a personas aún sin evacuar.
const alone=station(16,'dg',0,1)
for(let n=0;n<7*120;n++)tick(alone,{covered:true})
assert.equal(event(alone,'squad').length,0)
for(const route of [1,2]){
  const g=new Mission(checkpoint(18,route))
  wait(g,()=>g.phase==='fight')
  wait(g,()=>g.squad,2)
  const first=event(g,'squad')[0],stamp=g.t
  assert.equal(g.squad.u,first.u)
  assert.ok(!first.u.friend&&first.u.stun>0&&first.u.next>=1.13)
  assert.equal(first.u.hp,first.u.max)
  assert.ok(Number.isFinite(first.point.x)&&Number.isFinite(first.point.y))
  wait(g,()=>event(g,'squad').length===2,6,{covered:true})
  assert.equal(event(g,'squad')[1].side,-first.side)
  assert.ok(Math.abs(g.t-stamp-4.6)<.01)
  assert.equal(g.file.kills,0)
  assert.equal(g.file.shots,0)
}
// Muestreo de cada composición del guion, incluidas las de la azotea.
// El banco aísla un relevo por vez para observar varios ciclos de ataque.
const roles=new Set(),paths=new Set(),entries=new Set()
let samples=0
for(let index=0;index<30;index++)for(const route of index>=18&&index<=20?[1,2]:[1]){
 const script=getSector(index,route)
 for(let wave=0;wave<script.waves.length;wave++){
  const g=new Mission(checkpoint(index,route))
  if(wave){
    g.units.length=g.boxes.length=0
    g.wave=wave-1;g.spawn()
  }
  const last=new Map()
  for(let n=0;n<60*12;n++){
    tick(g,{covered:true},60)
    if(n===55)paths.add(g.camera.x.toFixed(3))
    if(g.phase!=='fight')continue
    assert.ok(Math.abs(g.camera.x-g.plate.x-g.shelter.lean)<.001&&Math.abs(g.camera.x)<=1.671)
    if(g.plate.age<g.plate.duration)assert.ok(g.camera.z>=0&&g.camera.z<=.088)
    else assert.equal(g.camera.z,0)
    for(const u of g.units){
      if(u.friend||u.age<0)continue
      roles.add(u.role);entries.add(u.entry)
      const note=[index,route,wave,u.kind,u.id,n].join('/')
      const inbound=u.bay&&u.age<u.entryTime
      assert.ok(Math.abs(u.x)<3.6&&u.z>=(inbound?u.startZ-.01:-12.6)&&u.z<=(u.point?-2.92:-5),note)
      if(u.point)assert.ok(u.kind==='hound'&&(inbound||Math.abs(u.x)<=.46),note)
      for(const v of g.units){
        if(v.id>=u.id||v.friend||v.age<0)continue
        assert.ok(Math.hypot(v.x-u.x,v.y-u.y,v.z-u.z)>.74,note)
      }
      if(u.y<1)for(const b of g.boxes){
        if(b.hp)assert.ok(Math.abs(u.x-b.x)>1.07||Math.abs(u.z-b.z)>.4,note)
      }
      const old=last.get(u)
      if(old){
        const speed=Math.hypot(u.x-old.x,u.y-old.y,u.z-old.z)*60
        assert.ok(speed<(u.kind==='guard'?5.8:10),note+' '+speed)
      }
      last.set(u,{x:u.x,y:u.y,z:u.z})
      samples++
    }
  }
 }
}
assert.equal(roles.size,7)
assert.equal(entries.size,4)
assert.ok(paths.size>=7)
console.log('Ráfagas, cortes, averías, barreras, caídas, apoyo y trayectorias OK ·',samples,'muestras ·',roles.size,'roles ·',paths.size,'entradas')
