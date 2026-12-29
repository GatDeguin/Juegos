// node tools/test-pulso-colision.mjs
// Run the actual fight and tape code on projected joints and swept paths.
// No browser, camera, saved recordings or test output files.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {shoulderAt,solveArm} from '../src/vision/arm.mjs'
import {resolveContact} from '../src/vision/strike-contact.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
import {run} from './test-pulso-webcam.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,Session,moves,punch}=new Function('JuegosTV',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var ud ='),source.indexOf('var jo ='))+
  'return {Fight:Yr,Session:zs,moves:ui,punch:puPunch}')({...physics,HeavyBag})
const opts={rival:0,mode:'arcade',seconds:14,rounds:2,seed:724,duel:1,esquina:1,
  respuesta:1,arm3d:1,impulse:1,cuerpo:1,contacto:1}
function create(extra={}){
  const f=new Fight({...opts,...extra})
  f.resume();f.ready(240);f.enemy.high=true
  return f
}
const pose=(fist,i=0,dt=17,head=[0,1.68,0])=>physics.packPose({
  head,chest:[0,1.47,-.05],hip:[0,1,0],yaw:0,arms:[0,1].map(j=>
    j===i&&fist?{fist,elbow:[j?.21:-.21,1.31,.12]}:null)},dt)
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const close=(a,b,tol=.0001)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b)

// Every guide entry and supported height, using the game's own stance
// mapping. A grounded guard is allowed to intercept the correct technique.
let count=0
for(const southpaw of [false,true])for(let n=1;n<=10;n++){
  for(const low of n<=6?[false,true]:[n>8])for(const hz of [15,20,30,60]){
    const bit=punch(n,low,southpaw),side=bit&5?-1:1,technique=bit&~15
    const {rows}=run(Math.floor((n-1)/2),side,low,hz)
    for(const defended of [false,true]){
      const f=create({southpaw})
      if(!defended)f.open=200
      f.enemy.high=defended?!low:low
      for(const {frame} of rows)for(let k=0;k<60/hz;k++){
        f.step(0,frame)
        if(f.duel.last?.frame!==f.frame)continue
        const p=f.ring.player,a=p.arms[side<0?0:1]
        close(dist(a.elbow,shoulderAt(p,side)),.326)
        close(dist(a.elbow,a.fist),.391)
      }
      const h=f.duel.last
      const id=JSON.stringify({n,side,low,hz,defended})
      assert.deepEqual([f.stats.thrown,f.stats.landed],[1,+!defended],id)
      assert.deepEqual([h.technique,h.side,h.blocked],[technique,side,defended],id)
      assert.equal(h.zone,defended?'glove':low?'body':'head',id)
      assert.equal(h.contact,defended?'guard':'clean',id)
      assert.ok(h.impulse>0&&h.normalSpeed>0&&h.tangentSpeed>=0,id)
      close(h.square*h.square+h.slip*h.slip,1)
      count++
    }
  }
}
console.log(count,'gestos en combate con muestras simuladas, dos guardias y dos niveles OK')

// Isolate physical reach from the opponent's decision to defend. In
// test-pulso-distancia the same rig instead takes its normal guard at
// the bell and can intercept a glove, slip a punch or initiate an attack.
let openHits=0
for(const distance of [1.8,1.95,2.55,3.5,4.5])for(const hz of [15,20,30,60]){
  for(const reach of [.86,1])for(let n=1;n<=10;n++)for(const low of n<=6?[false,true]:[n>8]){
    const bit=punch(n,low,false),side=bit&5?-1:1
    const f=create({distancia:1})
    f.open=200;f.enemy.high=low
    const {rows}=run(Math.floor((n-1)/2),side,low,hz,{distance,reach})
    for(const {frame} of rows)for(let k=0;k<60/hz;k++)f.step(0,frame)
    const h=f.duel.last
    assert.deepEqual([f.stats.thrown,f.stats.landed,h?.contact,h?.zone,h?.technique,h?.side],
      [1,1,'clean',low?'body':'head',bit&~15,side],JSON.stringify({distance,hz,reach,n,low}))
    openHits++
  }
}
console.log(openHits,'gestos simulados ante apertura, 5 encuadres, 4 frecuencias, 86% y 100% de recorrido OK')

// The upward stroke can cross the old timeout precisely on contact. A
// slower load and a quicker load must both carry through the same sweep.
for(const [hz,speed,low] of [[15,.75,true],[60,1.25,false]]){
  const f=create()
  f.open=200;f.enemy.high=low
  for(const {frame} of run(2,1,low,hz,{speed}).rows)for(let k=0;k<60/hz;k++)f.step(0,frame)
  assert.equal(f.stats.landed,1)
  assert.equal(f.duel.last.technique,1024)
}

// Relative speed, not the speed through the room, drives the impact.
const axis={normal:[0,0,-1],zone:'head',blocked:false}
const moving=resolveContact(axis,[0,0,5],[0,0,2])
const still=resolveContact(axis,[0,0,3])
const closing=resolveContact(axis,[0,0,3],[0,0,-2])
assert.deepEqual(moving,still)
assert.equal(closing.normalSpeed,5)
const skin=resolveContact(axis,[8,0,.25])
assert.equal(skin.contact,'glance')
assert.ok(skin.transferSpeed<.27)
assert.ok(skin.reaction[2]>.93)
const zero=[0,0,0]
const graze=y=>physics.sweep([-1,y,0],[1,y,0],zero,zero,zero,zero,.205,true)
close(graze(.2049).t,(1-Math.sqrt(.205**2-.2049**2))/2,.0002)
assert.equal(graze(.2051),null)
const firm={head:[0,1.68,.786],chest:[0,1.47,.832],hip:[0,1,.85],arms:[null,null],yaw:0}
function straight(x,contacto=1,hp=80){
  const f=create({contacto})
  f.duel.foe=()=>f.duel.pose=firm
  f.enemy.hp=hp
  for(let j=0;j<=10;j++)f.step(0,pose([x,1.68,.17+.068*j]))
  return f
}
const clean=straight(0),light=straight(.19),edge=straight(.204),air=straight(.206)
assert.equal(clean.duel.last.contact,'clean')
for(const f of [light,edge]){
  assert.equal(f.duel.last.contact,'glance')
  assert.equal(f.duel.last.cinema,0)
  assert.equal(f.duel.travel.goalZ,air.duel.travel.goalZ)
  assert.equal(f.duel.exchange.brace,null)
  assert.equal(f.enemy.action,'idle')
  assert.ok(80-f.enemy.hp>=1&&80-f.enemy.hp<=2)
  assert.ok(f.duel.last.impulse<.45*clean.duel.last.impulse)
}
assert.ok(edge.duel.last.impulse<.13*clean.duel.last.impulse)
assert.equal(air.stats.landed,0)
assert.equal(straight(.204,1,1).enemy.hp,1)
assert.equal(straight(.204,0).duel.last.contact,undefined)
const pair=create()
pair.duel.foe=()=>pair.duel.pose=firm
const jab=depths=>depths.forEach(z=>pair.step(0,pose([.03,1.68,z],1,33)))
jab([.17,.27,.37,.47,.57,.65,.64,.45])
assert.ok(pair.ring.hands[1].lock)
jab([.64,.65,.65,.65,.65])
assert.equal(pair.stats.thrown,1)
jab([.52,.31,.17,.27,.37,.47,.57,.65])
assert.equal(pair.stats.landed,2)
const rising=create()
rising.duel.foe=()=>rising.duel.pose=firm
rising.stars=1;rising.open=100
for(let j=0;j<=10;j++)rising.step(0,pose([.2,1.2+.0535*j,.22+.061*j]))
assert.deepEqual([rising.duel.last.contact,rising.duel.last.technique],['glance',1024])
assert.deepEqual([rising.stars,rising.stats.specials,rising.stats.counters],[1,0,0])
console.log('Contacto rasante, fricción acotada, movimiento relativo y versión anterior OK')

// Keep impact speed fixed so that only the point and impulse direction
// can change the response. In particular, a low rising shot is not the
// same motion as a horizontal glove meeting the same point on the jaw.
function response(x,y,dir=[0,0,1],zone='head',speed=4.2){
  const f=create(),d=f.duel
  f.player.high=zone!=='body';f.player.side=x<0?-1:1
  const blocked=zone==='glove'||zone==='arm'
  const p=zone==='body'?d.pose.chest:d.pose.head
  d.receive(f,{point:[p[0]+x,p[1]+y,p[2]-(zone==='body'?.143:.095)],direction:dir,
    reaction:dir,normal:dir.map(n=>-n),guardArm:1,power:1,zone,speed,square:1,
    contact:blocked?'guard':'clean',slip:0,normalSpeed:speed,tangentSpeed:0,transferSpeed:speed},blocked,false)
  return d
}
const brow=response(0,.04),cheek=response(.073,-.043),opposite=response(-.073,-.043)
const jaw=response(.051,-.10,[0,.84,.54]),level=response(.051,-.10)
const shield=response(0,.04,undefined,'glove'),forearm=response(0,.04,undefined,'arm')
assert.deepEqual([brow,cheek,jaw,shield,forearm].map(d=>d.last.region),['forehead','cheek','jaw','guard','forearm'])
assert.ok(cheek.load.yaw.v>0&&brow.load.pitch.v<cheek.load.pitch.v)
close(cheek.load.yaw.v,-opposite.load.yaw.v)
assert.ok(jaw.load.pitch.v<level.load.pitch.v&&Math.abs(shield.load.pitch.v)<.14*Math.abs(brow.load.pitch.v))
assert.ok(shield.load.right.v>0&&shield.load.left.v===0)
assert.ok(light.duel.gloveLoad(light.duel.last,1)<.25*clean.duel.gloveLoad(clean.duel.last,1))
// Project the sternum onto the same contact plane (143 mm in front
// of the chest). The visible torso turns with its forward shoulder.
const yaw=create().duel.pose.yaw
const centerX=.143*Math.tan(yaw)
const torso=[-.12,.12,centerX].map(x=>response(x,-.15,undefined,'body'))
assert.equal(response(-centerX,-.15,undefined,'body').last.region,'liver')
close(torso[2].exchange.reactions[0].lateral,0)
assert.deepEqual(torso.map(d=>d.last.region),['liver','ribs','center'])
const extra=torso.map(d=>d.exchange.recoil(d.pose,d.last.frame+8).fold)
assert.ok(extra[0]>extra[2]&&extra[2]>extra[1])
for(const d of torso){
  const {pose:p,last:h}=d
  assert.equal(p.fold,0)
  assert.deepEqual(d.exchange.recoil(p,h.frame+24),p)
}

// Stub the two mesh sinks and their contact shadows. Exercise the actual POV pose, including
// the closing guard and the glove's return between simulation ticks.
const poses=readFileSync(new URL('../src/ring-poses.js',import.meta.url),'utf8')
let away
const sink=(_,hero)=>({root:{rotation:{},scale:{setScalar(){}}},contacts:[],pose(p){if(!hero)away=p}})
const view=new Function('boxer','matContacts',poses.slice(poses.indexOf('const clamp=')).replace('export function fighters','function fighters')+
  ';return fighters(null,{enabled:false})')(sink,()=>({draw(){},hide(){}}))
const stage={hero:{pelvis:{}},foe:{pelvis:{}}}
for(const mask of [4,8,516,520,1028,1032,8196,8200])for(const guard of [false,true]){
  const f=create()
  f.open=guard?0:200;f.enemy.high=!guard
  for(let t=0;t<25;t++){
    f.step(t===0?mask:0)
    const h=f.duel.last
    if(!h)continue
    assert.equal(h.blocked,guard)
    for(const phase of [0,.25,.5,.75]){
      const hand=view(stage,f,true,phase).arms[h.side>0?1:0]
      const age=f.frame-h.frame+phase
      if(age>=7)assert.equal(hand.pad,0)
      if(guard&&age<7)close(away.arms[h.guardArm].pad,hand.pad)
      for(const a of away.arms)assert.ok(dist(hand.fist,a.fist)>=.186-(guard?.012*hand.pad:0)-1e-6)
    }
  }
  assert.ok(f.duel.last)
}
console.log('Reacción localizada, dirección, presión compartida y retiro por fuera de la guardia OK')

function attack(id=0){
  const f=create()
  f.move=moves[id]
  Object.assign(f.enemy,{side:f.move.side,high:f.move.high,action:'wind',t:0,duration:[2,5].includes(id)?19:15})
  return f
}
function defend(fn,id=0){
  const f=attack(id)
  for(let j=0;j<21&&!f.history.length;j++)f.step(0,fn(j))
  assert.equal(f.history.length,1)
  return f
}
for(let id=0;id<6;id++){
  const f=defend(()=>pose(null),id)
  assert.equal(f.ring.notice.contact,'clean')
  assert.equal(f.ring.notice.zone,moves[id].high?'head':'body')
}
const miss=defend(j=>pose(null,0,17,[j>3?.33:0,1.68,0]))
assert.equal(miss.ring.notice.zone,'air')
assert.equal(miss.duel.homeHit,null)
const skim=defend(j=>pose(null,0,17,[j>3?.21:0,1.68,0]))
assert.equal(skim.ring.notice.contact,'glance')
assert.ok(skim.ring.notice.power<.1)
assert.notEqual(skim.player.action,'stun')
assert.equal(skim.duel.homeHit.contact,'glance')
const guard=defend(()=>pose([-.06,1.65,.185]))
const arm=defend(()=>pose([-.06,1.9,.285]))
const parry=defend(j=>pose([-.26+Math.max(0,j-4)*.05,1.65,.185]))
assert.equal(guard.ring.notice.zone,'glove')
assert.equal(arm.ring.notice.zone,'arm')
for(const f of [guard,arm,parry]){
  const h=f.ring.notice
  assert.equal(h.contact,f===parry?'parry':'guard')
  assert.equal(f.duel.homeHit.contact,h.contact)
  assert.equal(f.duel.homeHit.zone,h.zone)
  assert.ok(f.duel.homeHit.impulse>0)
  assert.equal(h.deflect,f===parry)
  assert.equal(f.stats.blocks,1)
  assert.equal(f.stars,+(f===parry))
}
console.log('Seis ataques, esquiva, roce, antebrazo, guante y desvío voluntario OK')

// Test both early and late starts. A single meeting is heard and counted
// once even when the enemy contacts between two camera exposures.
let clashes=0,worst=0,peak=0
for(const ticks of [1,2,3,4])for(let rate=2;rate<=9;rate++)for(let start=2;start<=6;start++){
  const f=attack()
  let sample,prev,n=0
  for(let j=0;j<24;j++){
    if(j%ticks===0)sample=pose([-.06,1.65,Math.min(.185+Math.max(0,j-start)*rate*.01,.64)],0,Math.round(ticks*1000/60))
    f.step(0,sample)
    const fist=f.ring.player.arms[0].fist
    const events=f.events.filter(e=>['block','parry','hurt','land','counter'].includes(e.kind))
    n+=events.length
    if(n){
      const gap=dist(fist,f.ring.foe.arms[0].fist)-.186
      if(events.length){
        close(gap,0)
        assert.equal(events[0].blow.contact,f.ring.notice.contact)
      }
      else peak=Math.max(peak,dist(prev,fist))
      worst=Math.min(worst,gap)
    }
    prev=fist
  }
  assert.equal(n,1)
  assert.deepEqual([f.stats.blocks,f.stats.received,f.stats.landed,f.stars],[1,0,0,0])
  if(f.ring.notice.contact==='clash')clashes++
  else assert.equal(f.ring.notice.contact,'guard')
}
assert.ok(clashes>=80&&worst>-.0001&&peak<.113)
console.log('160 cruces simulados, un solo evento, penetración máxima en mm',(-worst*1000).toFixed(3))

// Two independent hands meeting the trainer on the same tick must send
// distinct impact objects to audio, even while pressure is sustained.
for(const mode of ['bag','bagDummy','bagDrill']){
  const f=new Fight({...opts,mode,duel:0}),events=[]
  for(let j=0;j<25;j++){
    const z=.165+.068*Math.min(j,7)
    const arms=[-1,1].map(side=>({elbow:[side*.21,1.31,.12],fist:[side*.035,side<0?1.67:1.29,z]}))
    f.step(0,physics.packPose({head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,0],yaw:0,arms},17))
    events.push(...f.events.filter(e=>e.kind==='land').map(e=>e.impact))
  }
  assert.deepEqual([events.length,f.stats.thrown,f.stats.landed],[2,2,2])
  assert.equal(events[0].frame,events[1].frame)
  assert.equal(events[0].side,-events[1].side)
  for(const h of events){
    assert.equal(h.dummy,mode==='bagDummy')
    assert.equal(h.zone,h.dummy?h.side<0?'head':'body':'bag')
    assert.ok(h.impulse>0&&h.slip>0)
  }
}
console.log('Bolsa, muñeco y precisión con dos manos simultáneas sin repetir puntos OK')

// Hold a straight against a swinging bag. The centre moves and the axis
// tilts, so compare the actual radial depth to the live leather dent.
for(const bagMass of [25,40,60]){
  const f=new Fight({...opts,mode:'bag',duel:0,bagMass})
  const b=f.bag,depth=[],z=[],pad=[]
  const body={head:[0,1.68,.05],chest:[0,1.47,0],hip:[0,1,-.05],yaw:0}
  for(let j=0;j<30;j++){
    const t=Math.min(1,j*.1/.45)
    const arms=[-1,1].map(side=>solveArm(shoulderAt(body,side),
      side<0?[-.17+.13*t,1.61+.06*t,.18+.45*t]:[.19,1.57,.18],
      [side*.2,1.35,.12],side))
    f.step(0,physics.packPose({...body,arms},17))
    if(!b.impact)continue
    const age=b.frame-b.impact.frame,arm=f.ring.player.arms[0]
    const d=arm.fist.map((v,i)=>v-b.center[i])
    const h=d.reduce((s,v,i)=>s+v*b.axis[i],0)
    depth.push(.196+.093-Math.hypot(...d.map((v,i)=>v-h*b.axis[i])))
    z.push(arm.fist[2])
    if(bagMass===40&&age>=1&&age<=8)close(depth[age],b.give(f.ring.hands[0].touch))
    pad.push(b.squeeze(-1))
    assert.equal(b.squeeze(1),0)
  }
  assert.equal(f.stats.landed,1)
  assert.ok(z[6]>z[5]-.006)
  assert.ok(pad[2]>pad[1]&&pad[1]>pad[0]&&pad[0]>0)
  assert.ok(pad.every((v,i)=>v>=0&&v<=1&&(i<=2||v<=pad[i-1])))
  assert.equal(pad.at(-1),0)
}
console.log('Apoyo y compresión de guante sin salto en bolsa de 25, 40 y 60 kg OK')

function tape(contacto,hz){
  const game=new Session({...opts,contacto,seconds:12,rival:3})
  let budget=0,sample
  while(!game.done){
    budget+=60
    while(budget>=hz&&!game.done){
      const k=game.f.frame%84
      if(k%2===0){
        const u=Math.max(0,1-Math.abs(k-40)/10)
        sample=pose([-.13+.17*u,1.6+.075*u,.17+.51*u],0,33,[k<22?.29:0,1.68,0])
      }
      game.tick(0,sample);budget-=hz
    }
  }
  const {f,tape}=game
  tape.end=f.frame
  tape.digest=JSON.stringify([f.frame,f.player.hp,f.enemy.hp,f.player.points,f.enemy.points,f.winner,f.reason,f.stats,f.history])
  const baked=JSON.parse(JSON.stringify(tape))
  assert.ok(physics.validMotion(baked)&&f.stats.landed&&f.stats.blocks)
  const playback=new Session(baked.opts,baked)
  while(!playback.done&&playback.f.frame<tape.end)playback.tick(0)
  assert.ok(playback.valid())
  return tape.digest
}
for(const version of [0,1]){
  const digest=tape(version,60)
  for(const hz of [30,120])assert.equal(tape(version,hz),digest)
}
console.log('Reproducción anterior y nueva a 30, 60 y 120 Hz OK')
