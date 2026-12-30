import assert from 'node:assert/strict'
import {Box3,Scene} from 'three'
import {firstAid} from '../src/vector02/first-aid.js'
import {Mission} from '../src/vector02/mission.js'
import {chapters,checkpoint,complete,getSector} from '../src/vector02/case.js'

const sectors=Array.from({length:chapters.length*3},(_,i)=>i)
const supplies=route=>sectors.filter(i=>new Mission(checkpoint(i,route)).kit)
const kits=supplies(1)
assert.equal(kits.length,2,'Cantidad de sectores con botiquín')
assert.deepEqual(supplies(2),kits)
assert.deepEqual(kits,[9,28])
// En el tren se recoge contra el piso. En Archivo debe subir completo
// para liberar la trayectoria del perro que embiste desde la izquierda.
for(const i of kits)for(const quality of [0,1,2]){
 const g=new Mission(checkpoint(i,1),{quality}),scene=new Scene()
 const station=firstAid(scene,g),[frame,hinge]=station.root.children
 const measure=node=>{node.updateWorldMatrix(true,true);return new Box3().setFromObject(node,true)}
 const initial=measure(hinge)
 assert.ok(Math.abs(initial.getCenter(initial.min.clone()).y-g.kit.y)<.02)
 g.kit.broken=true
 for(let step=0;step<=180;step+=3){
   g.kit.age=step/90
   station.update(g)
   const door=measure(hinge),support=measure(frame)
   assert.ok(door.min.y>=0&&door.max.y<=6.964)
   if(i===9)assert.ok(Math.abs(support.min.y)<.01)
   else assert.ok(Math.abs(support.max.y-6.964)<.01)
 }
 if(i===9)assert.ok(measure(frame).max.y<1)
 else assert.ok(measure(hinge).min.y>3.5&&measure(frame).min.y>3.5)
 station.dispose()
 assert.equal(scene.children.length,0)
}

const events=(g,name)=>g.events.filter(e=>e.name===name)
const shot=(side,opts={})=>({x:2*side,y:1.54,z:-6,age:.31,duration:.31,endX:.12*side,kind:'guard',...opts})
const idle={aim:{x:.02,y:.03},swap:-1,fire:false,covered:false}
const tick=(g,hz,seconds,patch={})=>{
 for(let i=0;i<Math.round(hz*seconds);i++)g.update(1/hz,{...idle,...patch})
}
function fight(file,hz,prefs){
 const g=new Mission(file,prefs)
 for(let i=0;i<3*hz&&g.phase==='travel';i++)g.update(1/hz,idle)
 assert.equal(g.phase,'fight')
 assert.equal(g.hp,g.maxHP)
 return g
}

function impact(hz,reduced){
 for(const [side,opts,heavy] of [[1,{},false],[-1,{kind:'hound'},false],[1,{thrown:true},true],
                                [-1,{loadout:3},true],[1,{kind:'boss'},true],[-1,{kind:'drone'},false]]){
   const g=fight(checkpoint(0),hz,{reduced})
   const rest={...g.camera}
   g.damage(shot(side,opts))
   assert.equal(g.hp,g.maxHP-1)
   const hit=events(g,'damage')[0].impact
   assert.equal(hit.side,side)
   assert.equal(hit.heavy,heavy)
   assert.equal(hit.low,opts.kind==='hound')
   assert.equal(hit.high,opts.kind==='drone')
   assert.equal(g.injury.age,0)
   tick(g,hz,1/15)
   if(reduced)assert.deepEqual(g.camera,rest)
   else{
     assert.ok(g.camera.x*side<0,'Retroceso lateral opuesto al impacto')
     assert.ok(g.camera.z>rest.z&&g.camera.y<rest.y)
   }
   tick(g,hz,2/15)
   assert.ok(Math.abs(g.injury.age-.2)<1e-8)
   g.damage(shot(-side))
   assert.equal(events(g,'damage').length,1,'Invulnerabilidad tras el primer impacto')
   assert.equal(g.hp,g.maxHP-1)
   tick(g,hz,.2)
   g.damage(shot(-side))
   assert.equal(events(g,'damage').length,2)
   assert.equal(g.injury.side,-side)
   assert.equal(g.hp,g.maxHP-2)
   tick(g,hz,1.3)
   assert.equal(g.injury,null)
   assert.equal(g.camera.x,rest.x)
   assert.equal(g.camera.z,rest.z)
 }
}

// Disparar con el gatillo de Mission.update, respetando la proyección, la
// profundidad, el enfriamiento y la liberación entre tiros de la V-9.
function open(g,hz,stored){
 const k=g.kit
 assert.ok(k&&!k.broken&&k.age===0)
 const aim=()=>g.project(k.x,k.y,k.z)
 assert.ok(aim().x>0&&aim().x<1&&aim().y>0&&aim().y<1)
 assert.equal(g.trace(aim())?.kit,k)
 assert.ok(!g.trace(g.project(k.x+.48,k.y,k.z))?.kit)
 const hp=g.hp,shots=g.file.shots
 g.update(1/hz,{...idle,aim:aim(),fire:true})
 assert.equal(g.hp,hp+Number(!stored))
 assert.equal(k.broken,true)
 assert.equal(events(g,'medkit')[0].stored,stored)
 assert.equal(g.file.aidUntil,stored?k.end:undefined)
 tick(g,hz,.2)
 assert.ok(Math.abs(k.age-.2)<1e-8)
 assert.ok(!g.trace(aim())?.kit)
 g.update(1/hz,{...idle,aim:aim(),fire:true})
 assert.equal(g.file.shots,shots+2)
 assert.equal(events(g,'medkit').length,1)
 assert.equal(g.hp,hp+Number(!stored))
 assert.equal(g.file.aidUntil,stored?k.end:undefined)
}

function supply(i,hz,level,reduced){
 const prefs={level,reduced,assist:reduced}
 const file=checkpoint(i,level===2?2:1)
 assert.equal(new Mission(file,prefs,'practice').kit,null)
 const hurt=fight(file,hz,prefs)
 assert.equal(hurt.maxHP,[7,5,3][level])
 hurt.damage(shot(-1))
 tick(hurt,hz,.4)
 hurt.damage(shot(1))
 open(hurt,hz,false)
 assert.equal(hurt.hp,hurt.maxHP-1,'Una sola barra recuperada')

 const g=fight(file,hz,prefs)
 open(g,hz,true)
 const boss=sectors.find(n=>n>i&&getSector(n,file.route).waves.some(w=>w.includes('b')))
 assert.equal(g.file.aidUntil,boss)
 assert.ok(Number.isInteger(boss))
 assert.equal(complete(g.file,g.sector.job,g.choice).aidUntil,boss)
 assert.equal(file.aidUntil,undefined,'El disparo no altera el expediente de entrada')
 const local=fight(file,hz,prefs)
 open(local,hz,true)
 local.damage(shot(1))
 assert.equal(local.hp,local.maxHP)
 assert.equal(events(local,'heal').length,1)
 assert.equal(local.file.aidUntil,undefined)
 assert.ok(!local.trace(local.project(local.kit.x,local.kit.y,local.kit.z))?.kit)
 local.win()
 assert.equal(local.file.aidUntil,undefined)
 g.win()
 assert.equal(g.file.index,boss)
 assert.equal(g.file.aidUntil,boss)
 const saved=JSON.parse(JSON.stringify(g.file))
 const next=fight(saved,hz,prefs)
 assert.equal(next.file.aidUntil,boss)
 assert.equal(next.kit,null)
 next.damage(shot(1,{pressure:true}))
 next.damage(shot(-1,{stray:true}))
 tick(next,hz,.1,{covered:true})
 next.damage(shot(1,{kind:'boss'}))
 assert.equal(events(next,'block').length,1)
 assert.equal(events(next,'damage').length,0)
 assert.equal(events(next,'heal').length,0)
 assert.equal(next.injury,null)
 assert.equal(next.hp,next.maxHP)
 assert.equal(next.file.aidUntil,boss)
 tick(next,hz,.1)
 next.damage(shot(-1,{kind:'boss'}))
 assert.deepEqual(next.events.map(e=>e.name).filter(n=>['damage','heal'].includes(n)),['damage','heal'])
 assert.equal(next.hp,next.maxHP)
 assert.equal(next.file.aidUntil,undefined)
 tick(next,hz,.4)
 next.damage(shot(1))
 assert.equal(events(next,'heal').length,1)
 assert.equal(next.hp,next.maxHP-1)
 assert.equal(saved.aidUntil,boss,'El guardado debe permanecer independiente')
 const unspent=fight(saved,hz,prefs)
 unspent.win()
 assert.equal(unspent.file.aidUntil,undefined,'La reserva vence al superar el jefe')
}

for(const hz of [30,60,120])for(const reduced of [false,true]){
 impact(hz,reduced)
 for(const i of kits)for(const level of [0,1,2])supply(i,hz,level,reduced)
}
console.log('Vector 0.2 · daño, cobertura, recuperación y reserva en sectores',kits,'· 30/60/120 Hz · movimiento normal y reducido OK')
