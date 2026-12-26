// node tools/test-pulso-cuerpo.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,Session}=new Function('JuegosTV',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var ud ='),source.indexOf('var jo ='))+
  'return {Fight:Yr,Session:zs}')(physics)
const opts={rival:0,mode:'arcade',seconds:14,rounds:2,seed:724,duel:1,esquina:1,respuesta:1,arm3d:1,impulse:1,cuerpo:1}
const create=(extra={})=>{
  const f=new Fight({...opts,...extra})
  f.resume();f.ready(160);f.enemy.high=true
  return f
}
const wait=(f,n)=>{for(let i=0;i<n;i++)f.step(0)}
const path=(f,x,y,z,side)=>{
  const arms=[-1,1].map(s=>({elbow:[s*.21,1.31,.12],fist:s===side?[x,y,z]:[s*.19,1.57,.17]}))
  f.step(0,physics.packPose({head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,0],yaw:0,arms},17))
}

// A buffered cross has to pass through wind and consume stamina; no extra
// stars/counter, no auto-punch, no input retained after defensive movement.
for(const side of [-1,1]){
  const low=side<0?4:8,high=side<0?2:1
  for(let rival=0;rival<18;rival++){
    const f=create({rival})
    f.step(low);wait(f,6)
    const hit=f.duel.last
    assert.ok(hit.weight>.5&&hit.flank===side&&!hit.blocked)
    assert.equal(f.duel.exchange.open(f),false)
    wait(f,8)
    const p=f.duel.pose
    const [near,far]=side<0?p.arms:[...p.arms].reverse()
    assert.ok(near.fist[1]<far.fist[1]-.051&&near.elbow[1]<far.elbow[1])
    assert.ok(f.duel.exchange.open(f)&&p.fold>.10&&p.head[1]<1.60)
    assert.equal(f.open,0)
    f.step(high);wait(f,5)
    assert.equal(f.player.action,'wind')
    assert.equal(f.stats.landed,1)
    wait(f,6)
    assert.equal(f.stats.landed,2)
    assert.equal(f.duel.last.follow,true)
    assert.equal(f.duel.exchange.brace,null)
    assert.equal(f.stats.counters+f.stars,0)
    assert.equal(f.duel.awayDamage.count,1)
    assert.equal(f.duel.exchange.expectHigh,0)
    wait(f,f.duel.delay)
    assert.ok(f.duel.exchange.expectHigh>.4)
  }
}
for(const defense of [16,32,64,128]){
  const f=create()
  f.step(4);wait(f,14);f.step(2);f.step(defense);wait(f,26)
  assert.equal(f.stats.thrown,1)
}
const old=create({cuerpo:0})
old.step(4);wait(old,14);old.step(2);wait(old,15)
assert.equal(old.stats.thrown,1)
assert.equal(create({mode:'tutorial'}).duel.exchange,null)
console.log('18 rivales · ambas manos, guardia asimétrica, encadenado, defensa, pista anterior y tutorial OK')

function body({speed=4.6,normal=[0,0,-1],blocked=false,stamina=100,memory=0}={}){
  const f=create()
  f.step(0)
  const d=f.duel,x=d.exchange
  x.expectHigh=memory
  f.enemy.stamina=stamina;f.player.side=1;f.player.high=false
  const [cx,cy,cz]=d.pose.chest
  f.strike({point:[cx+.08,cy-.13,cz-.123],speed,blocked,normal,direction:[0,0,1],power:1})
  return f
}
for(const f of [body({speed:1.3}),body({blocked:true}),body({normal:[.98,0,-.2]})]){
  assert.equal(f.duel.exchange.brace,null)
}
const weak=body({speed:3}),strong=body({speed:6.2}),spent=body({stamina:21}),fresh=body(),learned=body({memory:.93})
const end=f=>f.duel.exchange.brace.until
assert.ok(end(weak)<end(strong)&&end(spent)>end(fresh)&&end(learned)<end(fresh))
wait(weak,7);wait(strong,7)
assert.ok(strong.duel.pose.fold>weak.duel.pose.fold&&strong.enemy.stamina<weak.enemy.stamina)
wait(fresh,end(fresh)-fresh.frame)
assert.equal(fresh.duel.exchange.brace,null)
assert.ok(fresh.enemy.high)
fresh.player.high=true;fresh.strike()
assert.ok(fresh.duel.last.blocked&&!fresh.duel.last.follow)
for(const edge of [-1,1]){
  const f=create(),d=f.duel
  for(const foot of d.steps)foot.x+=.16*edge
  d.stepX.x=.16*edge;d.targetX=.19*edge;d.targetZ=.09;d.stepZ.x=.08
  d.exchange.steer(d,f)
  assert.ok(d.targetX*edge<0&&d.targetZ<.05)
}
console.log('Potencia, desvío, cansancio, memoria, ventana cerrada y giro en ambos extremos OK')

// Millimetre tapes exercise the same swept contacts used by camera play.
for(const side of [-1,1])for(const guard of [false,true]){
  const f=create()
  for(let i=0;i<41;i++){
    const p=f.duel.pose
    const cover=p.arms[side<0?1:0].fist
    if(i<22)path(f,.025*side,1.34,i<6||i>=15?.17:.17+.068*(i-5),side)
    else path(f,guard?cover[0]:0,guard?cover[1]:p.head[1],i<29?.17:.17+.077*(i-28),-side)
    if(i===13)assert.ok(f.duel.last.weight&&f.ring.notice.zone==='body')
  }
  assert.equal(f.stats.thrown,2)
  assert.equal(f.stats.landed,guard?1:2)
  assert.equal(f.duel.last.blocked,guard)
  assert.equal(!!f.duel.last.follow,!guard)
}
console.log('3D simulado · centro libre y choque con el guante opuesto OK')

// Force a rope-side sequence by applying repeated pressure, then let the
// boxers work their way out. A planted boot cannot slide against the floor.
for(const side of [-1,1]){
  const f=create(),d=f.duel,r=d.travel
  f.ready(600)
  r.x=r.goalX=side*.97
  let ropes=false,exit=false,planted=0
  const feet=[...r.steps,...d.steps]
  const at=foot=>[foot.x*1.58-r.x,foot.z*1.58+r.z,foot.lift]
  for(let j=0;j<335;j++){
    if(j%22===0&&j<=132){
      r.press({high:false,weight:1.36})
      d.see(f,{power:1.36},false)
    }
    const old=feet.map(at)
    f.step(0)
    if(r.ropes)ropes=true
    if(ropes&&r.goalZ<1.5)exit=true
    assert.ok(Math.abs(r.x)<1.24&&r.z<2.26)
    assert.ok(d.steps.filter(a=>a.lift>0).length<=1&&r.steps.filter(a=>a.lift>0).length<=1)
    feet.forEach((foot,i)=>{
      const [x,z,lift]=at(foot)
      if(!lift&&!old[i][2]){
        assert.ok(Math.hypot(x-old[i][0],z-old[i][1])<1e-9)
        planted++
      }
    })
  }
  assert.ok(ropes&&exit&&!r.ropes&&planted>450)
}
console.log('Presión, cuerdas, salida en diagonal y apoyos inmóviles sobre la lona OK')

function tapeAt(hz,cuerpo){
  const game=new Session({...opts,cuerpo,seconds:12,rival:10})
  const f=game.f
  let phase=0
  const tick=()=>{
    const j=f.frame%69
    game.tick(j===25?4:j===40?2:j===60?32:0)
    return !game.done
  }
  while(!game.done)phase=f.duel.present(f,phase,60/hz,tick,true)
  const tape=JSON.parse(JSON.stringify(game.tape))
  tape.end=f.frame
  const snap=f=>[f.stats,f.player.points,f.enemy.points,f.winner,f.duel.pose,f.duel.travel]
  for(const index of [-1,1]){
    const replay=new Session(tape.opts,tape,index)
    while(!replay.done)replay.tick(0)
    assert.deepEqual(snap(replay.f),snap(f))
  }
  return snap(f)
}
for(const version of [0,1]){
  const base=tapeAt(60,version)
  for(const hz of [30,120])assert.deepEqual(tapeAt(hz,version),base)
}
console.log('Reglas anteriores y nuevas · 30/60/120 Hz, repetición completa y desde segundo asalto OK')
