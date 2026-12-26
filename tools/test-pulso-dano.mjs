// node tools/test-pulso-dano.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FacialDamage,sampleDamage} from '../src/vision/facial-damage.mjs'
import * as physics from '../src/vision/ring.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Fight,Session}=new Function('JuegosTV',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var ud ='),source.indexOf('var jo ='))+
  'return {Fight:Yr,Session:zs}')(physics)
const opts={rival:0,mode:'arcade',seconds:12,rounds:2,seed:724,duel:1}
const history=new FacialDamage()
const hit=(frame,force=1.2)=>({frame,high:true,square:.94,force,offset:[.082,-.051,-.091]})
for(const excluded of [{high:false},{blocked:true},{force:0}])history.add({...hit(1),...excluded})
assert.equal(history.count,0)
const masks=new Float32Array(36),fluids=new Float32Array(36),swelling=new Float32Array(9)
function sample(t,h=history){
  const active=sampleDamage(h,t,masks,fluids,swelling)
  return {active,colour:masks[14],amount:fluids[12],length:fluids[13],wet:fluids[14],volume:swelling[3]}
}
const first=hit(5)
history.add(first)
assert.equal(first.blood,0)
assert.equal(sample(5).volume,0)
const a=sample(120)
assert.equal(a.active,1)
assert.ok(a.colour>0&&a.volume>0)
const second=hit(126)
history.add(second)
assert.ok(second.blood>0)
assert.equal(sample(126).length,0)
assert.equal(sample(126).volume,a.volume)
const b=sample(281)
assert.ok(b.volume>a.volume&&b.length>0&&b.colour>a.colour)
assert.equal(swelling[2],0)
assert.equal(history.zones[3].count,2)
assert.ok(sample(900).wet<b.wet)
history.add(hit(901))
assert.ok(sample(901).wet>b.wet)
assert.ok(sample(902).length>=b.length)
const light=new FacialDamage()
for(let i=0;i<3;i++)light.add(hit(3+i*45,.39))
assert.equal(sample(1000,light).amount,0)
assert.ok(sample(1000,light).volume<a.volume)
assert.equal(sample(1,null).active,0)
for(const arr of [masks,fluids,swelling])assert.ok(arr.every(x=>x===0))
const hits=new FacialDamage()
for(const side of [-1,1])for(const [x,y] of [[.053,.033],[.07,-.045],[.028,-.109],[.079,-.107]]){
  hits.add({...hit(10),offset:[x*side,y,-.082]})
}
hits.add({...hit(10),offset:[0,-.031,-.106]})
assert.equal(sample(111,hits).active,9)
assert.ok(hits.zones.every(x=>x.count===1))
console.log('Nueve zonas, fuerza, acumulación, humedad, reapertura, guardia y torso OK')
const f=new Fight(opts)
f.resume();f.step(0)
f.player.side=1;f.player.high=true;f.player.strong=true;f.player.technique=512
f.open=10;f.strike()
assert.equal(f.duel.awayDamage.count,1)
assert.equal(f.duel.homeDamage.count,0)
f.player.action='idle';f.move={...f.move,high:true,side:-1}
f.incoming()
assert.equal(f.duel.homeDamage.count,1)
assert.equal(f.duel.awayDamage.count,1)
const saved=JSON.stringify([f.duel.homeDamage,f.duel.awayDamage])
f.finishRound()
for(let i=0;i<180;i++)f.step(0)
assert.equal(f.round,2)
assert.equal(JSON.stringify([f.duel.homeDamage,f.duel.awayDamage]),saved)
f.fall('enemy')
for(let j=0;j<270&&f.state==='count';j++)f.step(0)
assert.equal(f.state,'fight')
assert.equal(JSON.stringify([f.duel.homeDamage,f.duel.awayDamage]),saved)
const fresh=new Fight(opts)
assert.equal(fresh.duel.homeDamage.count+fresh.duel.awayDamage.count,0)
console.log('Ambos boxeadores, descanso, segundo asalto, conteo, recuperación y nueva pelea OK')
const game=new Session(opts)
while(!game.done){
  const k=game.f.frame%83
  game.tick(k===22?513:k===51?2:0)
}
const tape=JSON.parse(JSON.stringify(game.tape))
tape.end=game.f.frame
assert.ok(game.f.duel.awayDamage.count>0&&game.f.duel.homeDamage.count>0)
assert.ok(tape.rounds.length>=2)
for(const round of [-1,1]){
  const replay=new Session(tape.opts,tape,round)
  while(replay.f.frame<tape.end&&!replay.done)replay.tick(0)
  assert.equal(replay.f.frame,tape.end)
  assert.deepEqual(replay.f.duel.awayDamage,game.f.duel.awayDamage)
  assert.deepEqual(replay.f.duel.homeDamage,game.f.duel.homeDamage)
}
console.log('Repetición completa y desde el segundo asalto OK')
