import assert from 'node:assert/strict'
import {clearance} from '../src/vector02/departure.js'
import {pilot} from './vector02-pilot.mjs'
import {Mission,panels} from '../src/vector02/mission.js'
import {fresh,chapters,checkpoint,complete,getSector,jobs,guns} from '../src/vector02/case.js'
import {handControls} from '../src/vector02/input.js'

// Sólo entradas del jugador. El simulador no quita blindajes, cambia HP ni
// adelanta el reloj de una oleada. Elegir un blanco implica pasar la misma
// prueba de profundidad que un disparo normal, incluyendo a los civiles.
const neutral={aim:{x:.02,y:.031},cam:false,covered:false,fire:false,swap:-1,lost:false}
const tick=(g,input={},hz=60)=>g.update(1/hz,{...neutral,...input})
function until(g,condition,seconds=9,input=()=>({})){
  for(let i=0;i<seconds*60&&!condition();i++)tick(g,input())
  assert.ok(condition(),g.sector.title+' · '+g.phase+' · '+g.message)
}
const fight=g=>until(g,()=>g.phase==='fight')
const controls=pilot
function campaign(route,hz,cam,slot=0,reduced=false){
  let file=fresh(),ops=0,evacuated=0,totalKills=0
  const jobsDone=[],sections=[]
  for(let i=0;i<30;i++){
    const before=JSON.stringify(file)
    const g=new Mission(file,{slot,armory:slot,level:1,reduced})
    assert.equal(g.slot,slot)
    assert.equal(g.weapon,[0,0,1,2][slot])
    const {waves,title,people,job}=g.sector
    sections.push(title)
    totalKills+=waves.join('').length
    if(!g.terminal)evacuated+=people
    if(i>=18&&i<=20)assert.equal(g.sector.place,route===1?'ARGOS · Dársena':'ARGOS · Azoteas')
    for(let n=0;n<hz*72&&!['failed','clear'].includes(g.phase);n++){
      tick(g,controls(g,route,cam),hz)
      assert.ok(g.ammo.every((n,k)=>Number.isInteger(n)&&n>=0&&n<=guns[k].cap))
      assert.ok(g.units.every(u=>Number.isFinite(g.head(u).x)&&Number.isFinite(g.head(u).y)))
    }
    const label=[title,g.phase,g.message,'vida '+g.hp,'oleada '+g.wave,JSON.stringify(g.units.filter(u=>u.hp).map(u=>[u.kind,u.hp,u.leave]))].join(' · ')
    assert.equal(g.phase,'clear',label)
    assert.equal(JSON.stringify(file),before,'La misión no debe alterar el control de reintento')
    assert.ok(g.boxes.every(b=>b.hp===0),'Una pantalla quedó sin guardia · '+title)
    assert.equal(g.file.index,i+1)
    assert.equal(g.file.mistakes,0,label)
    assert.equal(g.file.saved,evacuated,label)
    assert.equal(g.file.kills,totalKills,label)
    assert.equal(g.events.filter(e=>['clear','win'].includes(e.name)).length,1)
    assert.equal(g.events.filter(e=>e.name==='wrong').length,0)
    if(job){
      jobsDone.push(job)
      const signed=job==='route'||job==='verify'?1:jobs[job][1].length
      assert.equal(g.events.filter(e=>e.name==='gate').length,signed,title)
      ops+=signed
    }
    const resume=checkpoint(i+1,route)
    for(const key of ['route','chip','arrests','copy','local','evidence','finished'])
      assert.equal(g.file[key],resume[key],title+' · '+key)
    file=JSON.parse(JSON.stringify(g.file))
    const travel=!reduced&&i!==29
    assert.equal(!!g.exit,travel,title)
    const origin={...g.camera}
    for(let n=0;n<=Math.ceil(hz*g.endDelay);n++){
      const z=g.camera.z,last=g.walkDistance||0
      tick(g,{fire:true,covered:true,lost:true},hz)
      assert.ok(g.camera.z<=z+.00001&&(g.walkDistance||0)>=last,title)
      if(travel)assert.ok(Math.abs(g.camera.x)<(g.exit.side?5.1:2.5)&&g.camera.y>=1.05&&g.camera.y<1.65,title)
    }
    if(travel){
      assert.ok(Math.abs(g.camera.x-g.exit.x)<.0001&&Math.abs(g.camera.z+g.exit.distance)<.0001,title)
      assert.ok(g.fade===0&&g.walkDistance>=g.exit.distance-.001,title)
      const end=g.exit.passage
      assert.equal(end.id,i+2)
      assert.ok(Math.abs(Math.hypot(g.camera.x-end.x,g.camera.z-end.z)-clearance)<.001,title)
      assert.ok(Math.abs(g.turn-(end.side?-Math.PI/2:0))<.001,title)
      assert.ok(end.side||g.camera.z<g.access.z-5,title)
      if(i===17)assert.equal(end.type,route===2?'lift':'dock')
      if(i===11)assert.ok(g.camera.z> -13.09)
      if(i>=18&&i<=20)assert.equal(g.exit.depth,route===2?15.849:19.71)
    }else assert.deepEqual(g.camera,origin)
    assert.deepEqual(g.file,file,'El resultado no puede sumar de nuevo')
  }
  assert.equal(new Set(sections).size,30)
  assert.deepEqual([...jobsDone].sort(),Object.keys(jobs).sort())
  assert.ok(file.finished&&file.route===route&&file.arrests===2&&file.chip==='04'&&file.local&&file.evidence)
  return {route,hz,cam,slot,ops,sections:file.index,robots:file.kills,saved:file.saved}
}
assert.equal(chapters.length,10)
assert.throws(()=>complete(fresh(),'deliver',0))
assert.throws(()=>complete(fresh(),'proof',0))
assert.throws(()=>complete(fresh(),'off',0))
assert.throws(()=>complete(fresh(),'route',0))
const campaigns=[]
for(const route of [1,2])for(const hz of [30,60,120])for(const slot of [0,1,2,3]){
  campaigns.push(campaign(route,hz,route===2,slot,hz===30))
}
console.log('Campañas completas simuladas',campaigns.length,
  '· Pasos de 30, 60 y 120 Hz · Tres armas y dos modos de V-9 · Movimiento reducido a 30 Hz')
console.log(campaigns[3],campaigns[12])
// Objetivos de investigación. Ni el pulso heredado del combate, ni una mano
// ausente, ni otra orden similar deben confirmar el código de Riel.
const handsOff=new Mission(checkpoint(17))
const roof=panels(2)[1]
for(let n=0;n<300;n++)tick(handsOff,{aim:roof,cam:true})
assert.equal(handsOff.phase,'task')
assert.equal(handsOff.hold,0)
tick(handsOff,{cam:true})
for(let n=0;n<70;n++)tick(handsOff,{aim:roof,cam:true})
assert.equal(handsOff.file.route,2)
assert.equal(handsOff.phase,'clear')
const verify=new Mission(checkpoint(15))
assert.equal(getSector(15).job,'verify')
until(verify,()=>verify.phase==='task')
for(let n=0;n<80;n++)tick(verify,{aim:panels(3)[1],fire:true})
assert.equal(verify.signed,0)
for(let n=0;n<90;n++)tick(verify,{aim:panels(3)[1],cam:true,lost:true})
assert.equal(verify.signed,0)
tick(verify,{aim:panels(3)[2],fire:true})
assert.equal(verify.signed,0)
assert.equal(verify.events.at(-1).name,'wrong')
tick(verify)
tick(verify,{aim:panels(3)[1],fire:true})
assert.equal(verify.phase,'clear')
// Ejercicio negativo aislado. La campaña de arriba exige cero incidentes.
const penalty=new Mission({...fresh(),score:1200})
fight(penalty)
const bystander=penalty.units.find(u=>u.friend)
for(let i=0;i<3;i++){
  until(penalty,()=>penalty.cool<=0)
  tick(penalty,{fire:true,aim:penalty.head(bystander)})
  assert.equal(penalty.file.mistakes,i+1)
  assert.equal(penalty.file.score,Math.max(0,1200-500*(i+1)))
  assert.equal(bystander.hp,1)
}
assert.equal(penalty.phase,'failed')
assert.equal(penalty.events.filter(e=>e.name==='lost').length,1)
const idle=new Mission(fresh(),{level:2})
until(idle,()=>idle.phase==='failed',38)
assert.equal(idle.hp,0)
const timed=new Mission(fresh(),{},'attack')
until(timed,()=>timed.phase==='failed',45,()=>({covered:true}))
assert.ok(timed.seconds<=0&&timed.hp>0)
assert.ok(timed.events.some(e=>e.name==='block'))
// Un control antiguo o una preferencia inválida no adelantan el arsenal.
// Los intentos de cambio bloqueados tampoco interrumpen el disparo o la recarga.
for(const armory of [0,1,2,3]){
 const g=new Mission({...fresh(),weapon:2,slot:3},{armory,slot:99})
 assert.equal(g.slot,armory)
 fight(g)
 for(const swap of [armory+1,7,.5,NaN].filter(k=>k!==4)){
   tick(g,{swap})
   assert.equal(g.slot,armory)
 }
 for(let k=0;k<=armory;k++){
   tick(g,{swap:4})
   assert.equal(g.slot,k)
 }
}
for(const slot of [0,1]){
 const g=new Mission(fresh(),{armory:1,slot})
 fight(g)
 for(let i=0;i<35;i++)tick(g,{fire:true,swap:3})
 assert.equal(g.file.shots,slot?3:1)
 assert.equal(g.events.filter(e=>e.name==='switch').length,0)
 const left=g.ammo[0]
 tick(g,{swap:1-slot})
 assert.equal(g.ammo[g.weapon],left)
 assert.equal(g.slot,1-slot)
 for(let i=0;i<50;i++)tick(g,{covered:true,swap:2})
 assert.equal(g.ammo[0],guns[0].cap)
}
const trial=new Mission(fresh(),{armory:2,slot:0})
fight(trial)
tick(trial,{fire:true});assert.equal(trial.ammo[0],guns[0].cap-1)
tick(trial,{swap:2});assert.equal(trial.weapon,1)
tick(trial,{swap:0});assert.equal(trial.ammo[0],guns[0].cap-1)
until(trial,()=>trial.ammo[0]===guns[0].cap,2,()=>({covered:true}))
assert.ok(trial.events.some(e=>e.name==='reload'))
const shield=new Mission(checkpoint(10))
fight(shield)
const boss=shield.units.find(u=>u.kind==='boss')
assert.ok(boss&&shield.bossShield)
tick(shield,{aim:shield.head(boss),fire:true})
assert.equal(boss.hp,boss.max)
assert.ok(shield.events.some(e=>e.name==='block'))
// En el primer andén el guardia lanza un objeto. Sólo se acredita si el
// trazado intersecta la carga durante el vuelo.
const intercept=new Mission(fresh())
fight(intercept)
until(intercept,()=>intercept.projectiles.some(p=>p.thrown))
const cargo=intercept.projectiles.find(p=>p.thrown)
until(intercept,()=>cargo.age>.26)
tick(intercept,{aim:intercept.mark(cargo),fire:true})
assert.equal(intercept.file.intercepts,1)
assert.equal(intercept.projectiles.length,0)
assert.equal(intercept.events.filter(e=>e.name==='intercept').length,1)
// Comparar landmarks sintéticos de 21 puntos. No se emula aquí la captura
// ni el coste de inferencia del lector de manos.
const hand=handControls()
let time=0
function signal(kind,x,n){
  let state,swaps=0
  for(let i=0;i<n;i++){
    const points=Array.from({length:21},()=>({x,y:.51}))
    points[0].y=.64
    for(const j of [5,9,13,17]){
      for(let a=0;a<4;a++)points[j+a]={x:x+(j-11)*.008,y:.51-a*.035}
      if(kind==='fist')points[j+3].y=.56
    }
    if(kind==='pinch')points[4]=points[8]
    time+=33
    hand.detect(kind==='none'?[]:[{points}],4/3,time)
    state=hand.poll(time+12)
    if(state.select)swaps++
  }
  return {...state,swaps}
}
assert.ok(signal('open',.51,12).calibrated)
assert.ok(signal('pinch',.52,4).fire)
assert.ok(signal('fist',.59,6).covered)
assert.equal(signal('fist',.72,55).swaps,1)
assert.equal(signal('pinch',.52,5).fire,false)
signal('open',.52,4)
assert.ok(signal('pinch',.37,4).fire)
assert.ok(signal('none',.7,22).lost)
assert.equal(signal('pinch',.69,6).fire,false)
assert.equal(signal('open',.69,6).lost,false)
console.log('Reintento, custodia, error de folio, castigo, fin del tiempo, bloqueo y recarga OK')
