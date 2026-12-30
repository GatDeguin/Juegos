import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'
import {squad} from '../src/vector02/squad.js'
import {escort} from '../src/vector02/escort.js'
import {clearPulse,command} from '../src/vector02/patrol.js'

// Three usa un canvas para el atlas de dorsales. En Node sólo se sustituye
// su pintura 2D. Las matrices, articulaciones e instancias son las del juego.
globalThis.document={createElement(type){assert.equal(type,'canvas');return {getContext(){return {fillRect(){},fillText(){}}}}}}
const frame={aim:{x:.5,y:.5},swap:-1}

const grip=new Vector3(),hand=new Vector3(),joint=new Vector3(),shoulder=new Vector3()
const end=new Vector3(),other=new Vector3(),stats={rescues:0,hands:0,drift:0,arm:0,gap:Infinity,lasers:0,support:0}
const stages=['hit','grip','drag','safe','return','relief']
const eps=1e-6
function badges(root){
 let ids
 root.traverse(o=>{const attr=o.geometry?.getAttribute('insignia');if(attr)ids=attr.array})
 assert.equal(ids?.length,8)
 return ids
}
function checkIDs(rows,generation){
 for(let i=0;i<4;i++)for(let j=0;j<2;j++){
  assert.equal(rows[i*2+j],i+4*(generation[i]%8),'Dorsal de pecho y espalda')
 }
}
function checkRig(carrier,fallen){
 const torso=carrier.suit.children[0]
 // Comparar el objetivo de IK con la pieza que simula el asa y medir
 // cada extremo del hueso, incluso si la raíz del traje está girada.
 grip.set(0,.475,.25).applyMatrix4(fallen.suit.children[0].matrixWorld)
 assert.ok(grip.distanceTo(fallen.strap)<eps)
 for(const limb of carrier.limbs){
  limb.hand.getWorldPosition(hand)
  const error=Math.abs(hand.distanceTo(grip)-.049)
  assert.ok(error<eps&&Math.sign(hand.x-grip.x)===limb.s,'Se soltó o cruzó una mano')
  stats.drift=Math.max(stats.drift,error);stats.hands++
  limb.elbow.getWorldPosition(joint)
  shoulder.set(limb.s*.219,.436,0).applyMatrix4(torso.matrixWorld)
  assert.ok(joint.y<shoulder.y&&shoulder.distanceTo(hand)<.634,'Codo invertido o brazo extendido de más')
  for(const [bone,a,b] of [[limb.upper,shoulder,joint],[limb.lower,joint,hand]]){
   end.set(0,-.5,0).applyMatrix4(bone.matrixWorld)
   other.set(0,.5,0).applyMatrix4(bone.matrixWorld)
   assert.ok(end.distanceTo(a)<eps&&other.distanceTo(b)<eps,'Huesos desconectados')
   const delta=Math.abs(end.distanceTo(other)-.317)
   assert.ok(delta<eps,'Longitud de brazo');stats.arm=Math.max(stats.arm,delta)
  }
 }
}
function extraction(hz,crowded){
 // Aislar la escolta del fuego dirigido a Vector. El tirador conserva
 // línea de visión y la evacuación no debe conceder puntos de bloqueo.
 const file={...checkpoint(18,crowded?2:1),score:860,reliefs:[1,2,0,0]}
 const before=structuredClone(file),dt=1/hz
 const g=new Mission(file,{},'campaign',{waves:['g'],people:crowded?2:0,job:''})
 g.phase='fight';g.camera={x:0,y:1.58,z:0};g.boxes.length=0
 Object.assign(g.units[0],{x:0,z:-9,age:3,shield:null})
 for(const u of g.units)if(u.friend)u.x=3.99*u.sign
 const scene=new Scene(),team=squad(scene,g),rows=badges(scene)
 const ids=file.reliefs.slice(),sides=[],steps=[]
 let frameCount=0
 checkIDs(rows,ids)
 for(let j=0;j<36*hz;j++){
  g.t+=dt;escort(g,dt,clearPulse)
  const events=g.events.splice(0)
  team.update(g,dt,events)
  for(const event of events){
   assert.equal(event.name,'medevac')
   assert.equal(event.step,stages[steps.length%6])
   steps.push(event.step)
   const e=g.evac
   assert.equal(event.side,e.side)
   if(event.step==='hit'){
    sides.push(e.side);frameCount=0
    assert.equal(e.crowded,crowded)
    assert.ok(!g.allies[e.casualty].ready&&!g.allies[e.helper].ready)
   }
   if(event.step==='relief'){
    ids[e.casualty]++
    assert.deepEqual(g.file.reliefs,ids)
    assert.ok(Math.abs(frameCount/hz-2.21)<dt+.0001)
    stats.rescues++
   }
  }
  checkIDs(rows,ids)
  const e=g.evac
  if(!e){
    if(sides.length===3)break
    continue
  }
  const a=team.agents[e.casualty],b=team.agents[e.helper]
  if(e.time>=.92&&e.time<=3.13){checkRig(b,a);frameCount++}
  if(e.time>=3.13){
   const gap=a.suit.position.distanceTo(b.suit.position)
   assert.ok(gap>.70,'Se cruzaron los agentes al regresar');stats.gap=Math.min(stats.gap,gap)
  }
 }
 assert.equal(g.evac,null)
 assert.deepEqual(sides,[-1,1,-1]);assert.equal(steps.length,18)
 assert.ok(g.allies.every(a=>a.ready))
 assert.deepEqual({...g.file,reliefs:file.reliefs},before)
 assert.equal(g.hp,5)
 // La pareja ocupada no puede disparar. El otro flanco presta ayuda
 // sin llevarse la baja ni alterar la puntuación.
 for(let j=0;j<hz*5&&!g.evac;j++){g.t+=dt;escort(g,dt,clearPulse)}
 assert.ok(g.evac)
 g.supportIn=0;g.supportSide=g.evac.side
 command(g,dt)
 assert.equal(g.squad?.side,-g.evac.side)
 assert.ok(g.allies[g.squad.slot].ready&&g.squad.u.stun>0&&g.squad.u.hp===g.squad.u.max)
 team.update(g,dt,g.events.splice(0))
 assert.ok(g.policeMuzzle)
 stats.support++
 team.dispose()
 assert.equal(g.file.score,file.score)
 // Cerrar durante otra retirada, antes de que el reemplazo esté visible.
 ids[g.evac.casualty]++
 g.win()
 assert.equal(g.file.index,file.index+1)
 assert.equal(g.file.score,file.score+50*g.hp)
 assert.deepEqual(file,before)
 for(const [saved,expected] of [[g.file,ids],[file,before.reliefs]]){
  const next=new Mission(saved),rig=squad(scene,next)
  assert.deepEqual(next.allies.map(a=>a.generation),expected)
  checkIDs(badges(scene),expected)
  rig.dispose()
 }
}
function laser(index,hz,shoot,offset,assist){
 // Misma campaña y mismo instante. El único cambio es el disparo de
 // Vector con el arma automática o su tolerancia de puntería.
 const g=new Mission(checkpoint(index),{armory:2,slot:2,assist}),dt=1/hz
 let trigger
 for(let i=0;i<9*hz;i++){
  g.update(dt,frame)
  const l=g.lockOn
  if(l&&l.elapsed>.32&&g.trace(g.head(l.u))?.u===l.u){trigger=l;break}
 }
 assert.ok(trigger&&trigger.elapsed<trigger.duration&&trigger.u.draw>.95,'Faltó el láser')
 const {u,slot}=trigger
 assert.equal(u.drawOn,g.allies[slot]);assert.equal(slot,index-18)
 const aim=g.head(u)
 aim.x+=offset
 const target=!offset||assist,hit=shoot&&target
 assert.equal(g.trace(aim)?.u===u,target)
 let fired=false
 for(let i=0;i<hz*1.05;i++){
  g.update(dt,i?frame:{...frame,aim,fire:shoot})
  if(g.inbound?.source===u)fired=true
  if(i===1&&hit)assert.ok(!g.lockOn&&!u.drawOn&&!u.draw)
 }
 assert.equal(g.file.shots,Number(shoot));assert.equal(g.file.hits,Number(hit))
 assert.equal(fired,!hit)
 if(hit)assert.ok(!g.evac&&!g.file.reliefs)
 else assert.equal(g.evac?.casualty,slot)
 stats.lasers++
}
for(const hz of [30,60,120]){
 for(const crowded of [false,true])extraction(hz,crowded)
 for(const index of [18,19]){
  laser(index,hz,false,0,false)
  laser(index,hz,true,0,false)
  for(const help of [false,true])laser(index,hz,true,index===18?.064:.05,help)
 }
}
console.log('Escolta a 30, 60 y 120 Hz',stats)
