// node tools/test-pulso-clinch.mjs
// Run the real fight and tape clocks. Samples are synthetic normalized
// joints. No camera, saved footage, saved tape or disk report.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {Clinch} from '../src/vision/clinch.mjs'
import {shoulderAt} from '../src/vision/arm.mjs'
import {run} from './test-pulso-webcam.mjs'

const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,Session,digest}=new Function('JuegosTV',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var ud ='),source.indexOf('var jo ='))+
  'return {Fight:Yr,Session:zs,digest:ud}')(physics)
const opts={rival:0,mode:'arcade',seconds:60,rounds:1,seed:724,duel:1,esquina:1,
  respuesta:1,arm3d:1,impulse:1,cuerpo:1,contacto:1,distancia:1,amarre:1}
const event=(f,kind)=>f.events.filter(e=>e.kind===kind).length
const start=(extra={})=>{
  const f=new Fight({...opts,...extra})
  f.resume()
  return f
}
const punch=f=>f.enemy.high?4:1
const advance=(f,spacing=35)=>{
  for(let t=0;t<1750&&f.state==='fight';t++){
    f.step(t%spacing?0:punch(f))
    if(f.duel.clinch?.phase==='reach')return f
  }
}
const hold=(f=advance(start()))=>{
  const c=f.duel.clinch
  assert.ok(c.busy&&!c.locked&&c.phase==='reach')
  assert.equal(event(f,'clinchReach'),1)
  assert.equal(f.enemy.action,'idle')
  assert.ok(f.stats.thrown>=2&&f.duel.last&&f.frame-f.duel.last.frame>=15)
  assert.ok(!f.open&&!f.queue.length&&c.duration>=26)
  const seed=f.rng
  for(let k=0;k<c.duration&&c.phase==='reach';k++)f.step(0)
  assert.ok(c.locked&&c.busy)
  assert.equal(event(f,'clinchHold'),1)
  assert.equal(seed,f.rng)
  return f
}
const sample=({x=0,z=0,h=1.407,dt=33,fist}={})=>physics.packPose({
  head:[x,1.68,z],chest:[x,1.47,-.05+z],hip:[0,1,-.093],yaw:0,
  arms:[-1,1].map(s=>({fist:s<0&&fist||[x+.123*s,h,.2+z],elbow:[x+.22*s,1.28,.118+z]}))
},dt)

// Clinches are opt-in and only defensive. With the same seed, an old
// tape and a disabled opt-in must still consume identical random values.
for(const mode of ['practice','tutorial','bag','bagDrill','bagDummy','other']){
  assert.equal(new Clinch({opts:{...opts,mode},frame:0,stats:{thrown:0}}).enabled,false)
}
for(const version of [undefined,0,2,true]){
  const f=start({amarre:version})
  assert.equal(new Clinch(f).enabled,false)
  assert.equal(advance(f),undefined)
}
{
  const a=start(),b=start({amarre:undefined})
  for(let i=0;i<500;i++){
    a.step(0);b.step(0)
    assert.ok(!a.duel.clinch.busy)
    assert.equal(a.rng,b.rng)
    assert.equal(digest(a),digest(b))
  }
}
for(const mode of ['arcade','campaign','trial']){
  const f=advance(start({mode})),c=f.duel.clinch
  assert.equal(c.phase,'reach')
  const life=f.enemy.hp
  f.step(punch(f))
  for(let i=0;i<9&&!c.reason;i++)f.step(0)
  assert.equal(c.reason,'counter')
  assert.ok(f.enemy.hp<life&&f.enemy.action==='stun'&&!c.locked)
  assert.equal(event(f,'clinchBreak'),1)
}
// No hold at long range, between linked strikes, before the opponent
// has had any exchange, during a counter window or on a new punch edge.
{
  const f=advance(start()),c=f.duel.clinch
  c.hands=0
  const yes=(keys=0,frame=null)=>c.eligible(f,keys,keys,frame)
  assert.ok(yes())
  assert.ok(!yes(1)&&!yes(2)&&!yes(256)&&!yes(0,sample({z:-.37}))&&!yes(0,sample({x:.51})))
  for(const [owner,key,value] of [[f,'open',3],[f,'queue',[1]],[f.player,'action','wind'],
    [f.enemy,'action','recover'],[f.duel.exchange,'queued',1],[f.duel.exchange,'brace',{until:f.frame+9}],
    [f,'left',30],[c,'cooldown',1],[c,'hands',f.stats.thrown-1]]){
    const old=owner[key]
    owner[key]=value
    assert.ok(!yes(),key)
    owner[key]=old
  }
}
const styles=new Set()
for(let rival=0;rival<18;rival++){
  let f
  for(const spacing of [24,53,35,68,87]){
    f=advance(start({rival}),spacing)
    if(f)break
  }
  assert.ok(f,'rival '+rival)
  hold(f)
  const c=f.duel.clinch
  styles.add(c.duration)
  const health=[f.player.hp,f.enemy.hp],scores=[f.player.points,f.enemy.points]
  const thrown=f.stats.thrown,seed=f.rng,left=f.left,energy=f.enemy.stamina
  while(c.locked&&left-f.left<90)f.step(1)
  assert.equal(c.reason,'referee')
  assert.equal(event(f,'clinchBreak'),1)
  assert.ok(f.enemy.stamina>=energy&&left-f.left>=45&&left-f.left<=60)
  assert.ok(c.cooldown>=720&&c.busy&&!c.locked)
  assert.equal(seed,f.rng)
  for(let j=0;j<21;j++)f.step(1)
  assert.ok(!c.busy&&c.cooldown>680)
  assert.deepEqual([f.player.hp,f.enemy.hp],health)
  assert.deepEqual([f.player.points,f.enemy.points],scores)
  assert.equal(f.stats.thrown,thrown,'held input after break')
  f.step(0);f.step(punch(f))
  assert.equal(f.stats.thrown,thrown+1)
}
assert.ok(styles.size>4)
console.log('18 rivales, opciones de combate, contexto, enfriamiento, separación y azar OK')

// Keyboard, pointer and gamepad feed the same bits. Physical camera
// positions and taped samples use the same normalized coordinates.
for(const held of [false,true])for(const [keys,reason,escape,gesture] of [
  [16,'side',-1,{x:-.13}],[32,'side',1,{x:.13}],[64,'back',0,{z:-.115}],[128,'guard',0,{h:1.665}]
])for(const tracked of [false,true]){
  const f=held?hold():advance(start()),c=f.duel.clinch,throws=f.stats.thrown
  const p=tracked?sample(gesture):null
  for(let i=0;i<16&&c.phase!=='release';i++)f.step(tracked?0:keys,p)
  assert.deepEqual([c.phase,c.reason,c.escape],['release',reason,escape])
  assert.equal(event(f,'clinchBreak'),1)
  assert.equal(f.stats.thrown,throws)
}
for(const dt of [17,33,50,67]){
  const f=hold(),c=f.duel.clinch,throws=f.stats.thrown
  const feed=z=>f.step(0,sample({fist:[-.09,1.642,z],dt}))
  while(c.locked)feed(.38)
  assert.deepEqual(f.ring.raw.arms[0].fist,[-.09,1.642,.38])
  for(const z of [.44,.55,.66,.68,.61,.47,.30,.17])feed(z)
  assert.equal(f.stats.thrown,throws,'retained tracking impulse')
  for(const z of [.18,.28,.38,.48,.58,.67])feed(z)
  assert.equal(f.stats.thrown,throws+1,'fresh punch after retraction')
}
// A strike started on the last possible frame still resolves. A knockdown
// or the bell owns the state transition and must not be superseded.
for(const ko of [false,true]){
  const f=advance(start()),c=f.duel.clinch
  if(ko)f.enemy.hp=1
  while(c.age<c.duration-1)f.step(0)
  f.step(punch(f))
  assert.equal(f.player.action,'wind')
  assert.ok(!c.locked)
  for(let j=0;j<8&&f.player.action==='wind';j++)f.step(0)
  if(ko){
    assert.ok(!c.busy&&f.state==='count'&&f.down==='enemy')
    assert.ok(!event(f,'clinchBreak')&&event(f,'down'))
  }else assert.equal(c.reason,'counter')
}
{
  const f=advance(start()),c=f.duel.clinch,life=f.enemy.hp
  while(c.age<c.duration-1)f.step(0)
  f.step(f.enemy.high?1:4)
  for(let j=0;j<8&&f.player.action==='wind';j++)f.step(0)
  assert.ok(event(f,'parry')&&f.enemy.hp===life)
  assert.equal(c.reason,'exchange')
}
{
  const f=hold()
  f.left=1;f.step(0)
  assert.ok(!f.duel.clinch.busy&&f.state==='end'&&event(f,'end'))
}
console.log('Entradas, guardia, paso atrás, movimientos laterales, retención, KO y campana OK')

// Recover to the actual guide stance, including its neutral cheek-height
// guard. This used to read as an intentional high cover on every attempt.
{
  const sequences=[]
  for(const side of [-1,1])for(const low of [false,true])
    sequences.push(run(0,side,low,30).rows.slice(12,33).map(r=>r.frame))
  let holds=0
  for(const cadence of [44,66,81])for(let rival=0;rival<18;rival++){
    const f=start({rival}),c=f.duel.clinch
    let at=0
    for(let t=0;t<2100&&f.state==='fight';t++){
      if(!c.busy&&t%cadence===0)at=t
      const sequence=sequences[(at/cadence)%sequences.length]
      f.step(0,sequence[Math.min(sequence.length-1,Math.floor((t-at)/2))])
      if(event(f,'clinchHold'))holds++
      assert.notEqual(c.reason,'guard','neutral pose raised guard')
    }
  }
  assert.ok(holds>0)
  console.log('54 peleas con gestos proyectados · '+holds+' amarres sin guardia automática')
}

const length=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
for(const sign of [-1,1]){
  const f=advance(start()),c=f.duel.clinch
  c.side=sign
  const player=physics.unpackPose(sample({h:1.557}))
  let last=0,full=false
  for(let k=0;k<130&&c.busy;k++){
    const foe=f.duel.pose
    const old=JSON.stringify([player,foe])
    const v=c.view(),p=c.pose(player,foe)
    assert.equal(JSON.stringify([player,foe]),old,'source pose changed')
    assert.ok(Math.abs(v.amount-last)<.115)
    assert.ok(v.amount>=0&&v.amount<=1&&v.brace>=0&&v.brace<=1)
    last=v.amount
    if(v.brace===1){
      full=true
      for(const body of [p.player,p.foe])for(const [i,a] of body.arms.entries()){
        assert.ok(Math.abs(length(a.elbow,shoulderAt(body,i?1:-1))-.326)<.0001)
        assert.ok(Math.abs(length(a.elbow,a.fist)-.391)<.0001)
      }
      assert.ok(length(p.player.head,p.foe.head)>.23)
      assert.ok(p.foe.steps.every(s=>s.z>=c.origin.hip[2]+.55))
      assert.ok(p.foe.arms[sign<0?0:1].fist[2]<player.chest[2])
    }
    f.step(0)
  }
  assert.ok(full&&last<.03&&!c.view())
}
// Both grips, including the half-ticks between simulation updates. The
// trapped glove must tuck clear of the chest, even on the first step out.
for(let rival=0;rival<18;rival++)for(const side of [-1,1])for(const step of [-1,1]){
  const f=start({rival,mode:'practice',fixedMove:6,clinchDrill:1}),c=f.duel.clinch
  for(let i=0;i<120&&!c.locked;i++)f.step(0,sample({h:1.6}))
  assert.ok(c.locked)
  c.side=side
  for(let tick=0;tick<40&&c.busy;tick++){
    const raw=f.ring.player
    for(const sub of [0,.5]){
      const {player,foe}=c.pose(raw,f.ring.foe,sub)
      const target={...foe,arms:[]}
      for(const [i,{fist}] of player.arms.entries()){
        if(c.locked||(i?1:-1)===side)
          assert.equal(physics.contact(fist,fist,target,target),null,'glove inside opponent')
        assert.deepEqual(shoulderAt(player,i?1:-1),shoulderAt(raw,i?1:-1))
      }
    }
    f.step(0,sample({h:1.6,x:tick===19?.13*step:0}))
  }
  assert.ok(!c.busy&&c.reason==='side')
}
for(const way of [-1,1]){
  const f=hold(),c=f.duel.clinch
  for(let i=0;i<18;i++)f.step(0,sample())
  const before=c.pose(f.ring.player,f.duel.pose).foe
  for(const offset of [.13,.22,.33]){
    f.step(0,sample({x:way*offset}))
    const after=c.pose(f.ring.player,f.duel.pose).foe
    assert.ok(c.reason==='side'&&Math.abs(after.head[0]-before.head[0])<.025)
    assert.ok(Math.abs(after.steps[0].x-before.steps[0].x)<.001)
  }
}
console.log('Continuidad, separación de apoyos, brazos articulados y ausencia de mutación OK')

function replay(hz,coverage=false){
  const live=new Session({...opts,seconds:14,...(coverage?{cobertura:1}:{})})
  const timeline=[]
  let budget=0,tracked=null
  while(!live.done){
    budget+=60
    while(budget>=hz&&!live.done){
      const f=live.f,c=f.duel.clinch
      if(c.locked&&c.age>=17&&f.frame%2===0)tracked=sample({x:c.age>27?.145:0})
      if(!c.busy)tracked=null
      live.tick(!c.busy&&f.state==='fight'&&f.timer%35===0?punch(f):0,tracked)
      for(const e of f.events)if(e.kind.startsWith('clinch'))timeline.push([f.frame,e.kind,e.value,c.reason])
      budget-=hz
    }
  }
  assert.ok(timeline.some(row=>row[1]==='clinchHold')&&timeline.some(row=>row[3]==='side'))
  const {f,tape}=live
  tape.end=f.frame
  tape.digest=digest(f)
  const record=JSON.parse(JSON.stringify(tape))
  assert.ok(physics.validMotion(record))
  const replay=new Session(record.opts,record),copy=[]
  while(!replay.done&&replay.f.frame<tape.end){
    replay.tick(0)
    for(const e of replay.f.events)if(e.kind.startsWith('clinch'))
      copy.push([replay.f.frame,e.kind,e.value,replay.f.duel.clinch.reason])
  }
  assert.deepEqual(copy,timeline)
  assert.ok(replay.valid())
  return [timeline,tape.digest]
}
for(const modern of [false,true]){
  const baseline=replay(60,modern)
  for(const hz of [30,120])assert.deepEqual(replay(hz,modern),baseline)
}
console.log('Repetición mixta y secuencia de amarres a 30, 60 y 120 Hz OK')

// Sparring repeats one move on demand. A clean exit, a counter and
// waiting for the referee must be scored separately without a rival punch.
for(let rival=0;rival<18;rival++){
  const f=start({rival,mode:'practice',fixedMove:6,clinchDrill:1}),c=f.duel.clinch
  const next=(until,input=()=>[0],limit=150)=>{
    for(let i=0;i<limit&&!until();i++){
      f.step(...input(i))
      assert.ok(!event(f,'warn')&&!event(f,'hurt'))
    }
    assert.ok(until(),rival+' '+c.phase)
  }
  next(()=>c.locked)
  next(()=>c.reason==='side',()=>[32])
  next(()=>c.locked,()=>[0,sample()])
  next(()=>c.reason==='guard',()=>[0,sample({h:1.672})])
  for(let j=0;j<110;j++)f.step(0,sample({h:1.672}))
  assert.ok(!c.busy&&c.lowerHands)
  next(()=>c.locked)
  next(()=>c.reason==='referee')
  next(()=>c.phase==='reach')
  f.step(punch(f))
  next(()=>c.reason==='counter')
  assert.deepEqual([c.lesson.attempts,c.lesson.escapes,c.lesson.counters],[4,2,1])
  assert.deepEqual([c.lesson.holds,c.lesson.referee,c.lesson.avoided],[3,1,0])
  next(()=>c.phase==='reach')
  next(()=>c.reason==='side',()=>[16])
  assert.deepEqual([c.lesson.avoided,c.lesson.escapes,c.lesson.attempts],[1,2,5])
  assert.equal(f.stats.received,0)
  assert.equal(f.stats.landed,1)
  f.left=1
  f.step(0)
  assert.equal(f.duel.clinch.lesson,c.lesson)
  for(let i=0;i<80;i++)f.step(0,sample({x:.35}))
  assert.ok(!f.duel.clinch.busy&&f.duel.clinch.offCenter)
  f.step(0,sample())
  assert.equal(f.duel.clinch.side,-c.side,'repeated side after round reset')
}
console.log('Clinch en sparring · 18 rivales, salidas, contra, árbitro y cambio de asalto OK')

const drill=()=>start({mode:'practice',fixedMove:6,clinchDrill:1})
const neutral=()=>sample({h:1.6}),covered=()=>sample({h:1.67})
const repetition=(held=true)=>{
  const f=drill(),c=f.duel.clinch
  for(let i=0;i<110&&c.phase!==(held?'hold':'reach');i++)f.step(0,neutral())
  assert.equal(c.phase,held?'hold':'reach')
  return f
}
// A sustained high guard before the exercise is a setup condition,
// including when the tracker briefly loses either or both hands.
for(const tracked of [true,false]){
  const f=drill(),c=f.duel.clinch
  for(let i=0;i<110;i++)f.step(tracked?0:128,tracked?covered():null)
  assert.ok(c.lowerHands&&!c.lesson.attempts)
  f.step(0,tracked?neutral():null)
  assert.equal(c.phase,'reach')
  for(let i=0;i<12;i++)f.step(tracked?0:128,tracked?covered():null)
  assert.equal(c.lesson.avoided,1)
  for(let i=0;i<190;i++){
    const high=covered()
    if(i%47===0)high[1]=(i/47)%3
    f.step(tracked?0:128,tracked?high:null)
  }
  assert.ok(c.lowerHands&&c.lesson.attempts===1&&c.lesson.avoided===1)
}
// Camera identity is preserved between simulation ticks. One high
// photo cannot score. Real 15–60 Hz streams can still break promptly.
for(const held of [true,false])for(const hz of [15,20,30,60]){
  const f=repetition(held),c=f.duel.clinch,high=covered()
  for(let i=0;i<12;i++)f.step(0,high)
  assert.equal(c.phase,held?'hold':'reach')
  f.step(0,neutral())
  let current
  for(let i=0;i<14&&c.phase!=='release';i++){
    if(i%(60/hz)===0){
      current=covered()
      current[0]=Math.round(1000/hz)
    }
    f.step(0,current)
  }
  assert.equal(c.reason,'guard')
  assert.equal(held?c.lesson.escapes:c.lesson.avoided,1)
}
// No pose is consumed while video is missing. The first new frame has
// dt=0. Neither the jump nor the return to centre is a dodge.
for(const gesture of [{x:.127},{x:-.16},{z:-.09},{h:1.67}]){
  const f=repetition(),c=f.duel.clinch
  f.step(0,f.duel.capture(neutral(),500))
  const resumed=f.duel.capture(sample(gesture),840)
  assert.equal(resumed[0],0)
  f.step(0,resumed)
  for(let i=0;i<12;i++)f.step(0,sample(gesture))
  f.step(0,neutral())
  assert.ok(c.locked&&!c.lesson.escapes)
  f.step(0,sample({x:.111,h:1.60}))
  assert.equal(c.reason,'side')
  assert.equal(c.lesson.escapes,1)
}
// Crossing labels with two stationary fists cannot count as a strike.
// A real punch after retraction must still connect. The previous tape
// version deliberately retains its original scoring on identical input.
for(const mode of ['old','coverage','drill'])for(const delay of [0,18,26]){
  const f=mode==='drill'?repetition():hold(advance(start(mode==='coverage'?{cobertura:1}:{})))
  const c=f.duel.clinch,before=f.stats.thrown
  const fixed=sample({h:1.60,dt:67})
  fixed.splice(14,3,-150,1660,220)
  fixed.splice(20,3,120,1600,640)
  while(c.locked)f.step(0,fixed)
  for(let j=0;j<delay;j++)f.step(0,fixed.slice())
  const swapped=fixed.slice()
  swapped.splice(14,3,...fixed.slice(20,23))
  swapped.splice(20,3,...fixed.slice(14,17))
  f.step(0,swapped)
  if(mode==='old'){
    assert.equal(f.stats.thrown,before+1)
    continue
  }
  assert.equal(f.stats.thrown,before)
  assert.ok(!event(f,'swing')&&!event(f,'land'))
  f.step(0,fixed)
  assert.equal(f.stats.thrown,before)
  for(const z of [.49,.3,.18,.18,.28,.38,.48,.58,.67]){
    const frame=sample({h:1.60,dt:33})
    frame.splice(20,3,82,1642,z*1000)
    f.step(0,frame)
  }
  assert.equal(f.stats.thrown,before+1,'fresh strike after a label exchange')
}
console.log('Guardia neutra, muestra única, pérdida de señal, cambio de mano y cinta previa OK')
