import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as physics from '../src/vision/ring.mjs'

const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
function fight(rival=0,seed=1,esquina=0){
  const f=new Fight({mode:'arcade',rival,seed,duel:1,esquina})
  f.resume()
  return f
}
const step=(f,n)=>{for(let j=0;j<n;j++)f.step(0)}
function impact({side=1,speed=4.25,high=true,blocked=false,dir=[0,0,1],dx=.066}={}){
  const f=fight()
  step(f,2)
  f.player.side=side;f.player.high=high;f.enemy.stamina=94
  const p=f.duel.pose
  const point=high?p.head.slice():p.chest.slice()
  point[0]+=side*dx;point[1]-=high?.032:.084;point[2]-=.095
  f.strike({side:side===1?1:0,point,normal:[0,0,-1],blocked,direction:dir,power:speed*.25,speed})
  step(f,4)
  return f
}
const left=impact({side:-1}),right=impact(),light=impact({speed:1.5})
assert.ok(left.duel.load.yaw.x<0&&right.duel.load.yaw.x>0)
assert.ok(left.duel.load.headZ.x>light.duel.load.headZ.x)
assert.ok(light.enemy.hp>left.enemy.hp)
const ribs=impact({high:false})
assert.ok(ribs.duel.load.fold.x>.05&&ribs.enemy.stamina<right.enemy.stamina)
assert.ok(ribs.duel.pose.head[1]<right.duel.pose.head[1])
const upper=impact({dir:[0,.79,.61]})
assert.ok(upper.duel.load.headY.x>right.duel.load.headY.x)
const cover=impact({blocked:true})
assert.equal(cover.enemy.hp,cover.enemy.maxHp)
assert.ok(cover.duel.load.right.x>.02&&cover.duel.load.headZ.x<right.duel.load.headZ.x)
const crossGuard=fight()
crossGuard.player.side=1
crossGuard.duel.receive(crossGuard,{blocked:true,guardArm:0,point:[-.09,1.61,.56],power:.8},true,false)
assert.ok(crossGuard.duel.load.left.v>0&&crossGuard.duel.load.right.v===0)
assert.equal(right.duel.bias,0)
step(right,right.duel.delay)
assert.ok(right.duel.bias>.25)
step(right,140)
assert.ok(Math.abs(right.duel.load.yaw.x)<.00001)
console.log('Mentón, lateralidad, velocidad, costillas, ascendente, bloqueo, retardo y amortiguación OK')

function decisions(exposure,pressure,stamina){
  const f=fight(13,167)
  f.duel.exposure=exposure;f.duel.pressure=pressure;f.enemy.stamina=stamina
  f.enemy.hp=f.enemy.maxHp/2
  f.duel.readsEnabled=true
  let high=0,chains=0
  for(let i=0;i<1000;i++){
    f.queue=[];f.plan()
    if(f.move.high)high++
    if(f.queue.length)chains++
  }
  return {high,chains}
}
const high=decisions(1,0,90),low=decisions(-1,0,90),tired=decisions(1,0,10)
console.log('Preferencias del rival',high,low,tired)
assert.ok(high.high>low.high+160)
assert.ok(high.chains>tired.chains)
let steps=0,blocked=0,miss=0
for(const esquina of [0,1])for(let id=0;id<18;id++){
  const f=fight(id,799+id,esquina)
  let k=0
  while(f.state!=='end'&&k<2400){
    const code=k%41===0?[1,2,4,8][Math.floor(k/41)%4]:k%84>45?128:0
    f.step(code)
    const d=f.duel,p=d.pose
    assert.ok([...p.head,...p.chest,...p.hip,...p.face,...p.arms.flatMap(a=>a.fist)].every(Number.isFinite))
    const lifted=d.steps.filter(s=>s.lift>.0001)
    assert.ok(lifted.length<=1)
    if(lifted.length)steps++
    if(f.events.some(e=>e.kind==='parry'))blocked++
    if(f.events.some(e=>e.kind==='swing'&&e.who==='player')&&!f.events.some(e=>['land','counter','parry'].includes(e.kind)))miss++
    k++
  }
}
assert.ok(steps>0&&blocked>0)
console.log('18 rivales, cuadros con un pie en el aire',steps,'bloqueos',blocked,'salidas del alcance',miss)
const finish=fight()
finish.enemy.hp=1;finish.enemy.high=false
finish.step(1);step(finish,7)
assert.equal(finish.state,'count')
step(finish,160)
assert.equal(finish.state,'fight')
assert.ok(finish.enemy.hp>0)
console.log('Caída, cuenta y recuperación OK')

const eyes=fight(8,19,1).duel
const observed={frame:10,ring:{player:{head:[.24,1.7,.1],chest:[0,1.33,.2],
  arms:[{fist:[.1,1.7,0]},{fist:[-.1,1.18,0]}]}}}
eyes.observe(observed)
observed.ring.player.head[0]=-.32
observed.frame+=eyes.delay-1
eyes.observe(observed)
assert.equal(eyes.read,null)
observed.frame++
eyes.observe(observed)
assert.equal(eyes.read.lane,.24)
assert.equal(eyes.read.exposed,1)
eyes.reset(observed)
assert.equal(eyes.read,null)
assert.equal(eyes.vision.length,0)
const pair=[fight(11,175,1),fight(11,175,1)]
for(let t=0;t<600;t++){
  pair.forEach(f=>f.step(t%37===0?1:0))
  assert.deepEqual(pair[0].duel.pose,pair[1].duel.pose)
}
console.log('Percepción diferida, reinicio y repetición determinista OK')
