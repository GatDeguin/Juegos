import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const story={options:{southpaw:false}}
let save
const {Yr,puPunch,zs,hd,dd}=new Function('JuegosTV','story','matchMedia','localStorage',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var cd = "pulso.boxing.v1"'),source.indexOf('var jo ='))+
  'return {Yr,puPunch,zs,hd,dd}')({...physics,HeavyBag},story,()=>({matches:false}),{getItem:()=>save,setItem:(key,val)=>{save=val}})
const opts={mode:'arcade',rival:4,seed:7,seconds:30,rounds:1,duel:1,esquina:1,arm3d:1,impulse:1,respuesta:1,cuerpo:1,corner:1,rhythm:1}
const pose=readFileSync(new URL('../src/ring-poses.js',import.meta.url),'utf8')
const classic=new Function(pose.slice(pose.indexOf('const clamp='),pose.indexOf('function extend('))+'return classic')()
const hold=(f,n,mask=0)=>{for(let i=0;i<n;i++)f.step(mask)}
const masks=[]
let contacts=0,blocked=0,bagCount=0
for(const southpaw of [false,true]){
  story.options.southpaw=southpaw
  for(let n=1;n<=10;n++)for(const body of n<=6?[false,true]:[n>8]){
    const mask=puPunch(n%10,body)
    const side=(n%2===1)!==southpaw?-1:1
    const kind=n<=2?0:n<=4?512:n<=6?1024:n<=8?4096:8192
    const hand=body?(side<0?4:8):(side<0?1:2)
    assert.equal(mask,kind|hand)
    assert.equal(mask,puPunch(n,body,southpaw))
    if(n>6)assert.equal(mask,puPunch(n,!body))
    masks.push(mask)
    for(const mode of ['arcade','practice','campaign'])for(const cover of [true,false]){
      const f=new Yr({...opts,mode})
      f.resume()
      f.enemy.high=cover?!body:body
      f.step(mask)
      const wind=f.player.duration
      assert.equal(wind,[0,6,6,7,7,8,8,8,8,7,7][n])
      assert.equal(f.player.stamina,kind?89:91)
      hold(f,Math.floor(wind/2))
      const arm=classic(f,f.duel.pose,0).arms[side>0?1:0]
      assert.ok(arm.fist.every(Number.isFinite)&&arm.elbow.every(Number.isFinite))
      if(n===7||n===8)assert.ok(arm.fist[1]>1.75)
      if(n===9||n===10)assert.ok(arm.fist[1]<1.34&&side*arm.fist[0]>.24)
      hold(f,wind-Math.floor(wind/2))
      const hit=f.duel.last
      assert.equal(f.stats.thrown,1)
      assert.equal(f.stats.landed,cover?0:1)
      assert.deepEqual([hit.technique,hit.side,hit.high,hit.blocked],[kind,side,!body,cover])
      assert.equal(f.events.at(-1).kind,cover?'parry':'land')
      if(cover)blocked++
      else{
        contacts++
        if(kind===4096)assert.ok(hit.direction[1]<0)
        if(kind===8192)assert.ok(hit.direction[1]>0&&hit.direction[0]*side<0&&hit.offset[0]*side>.08)
      }
      hold(f,14)
      assert.equal(f.player.action,'idle')
      assert.equal(f.stats.thrown,1)
    }
    for(const mode of ['bag','bagDrill']){
      const f=new Yr({mode,rival:0})
      f.step(0)
      hold(f,31,mask)
      const hit=f.bag.last
      assert.equal(f.stats.thrown,1)
      assert.equal(f.stats.landed,1)
      assert.deepEqual([hit.technique,hit.side,hit.high,hit.onTarget],[kind,side,!body,true])
      assert.equal(f.player.technique,kind)
      assert.equal(f.bag.score,mode==='bag'||hand===1?10:0)
      const [x,y]=hit.direction
      if(kind===4096)assert.ok(y<-.25)
      if(kind===8192)assert.ok(y>0&&x*side<-.45)
      if(kind===1024)assert.ok(y>.15)
      if(kind===512)assert.ok(x*side<-.5)
      bagCount++
    }
  }
}
console.log(masks.length,'variantes de tecla y guardia,',contacts,'contactos,',blocked,'bloqueos y',bagCount,'impactos de bolsa OK')

// A diagonal can open the body-to-head window. A fresh overhand in
// recovery must survive queuing, and a guard must cancel that queue.
for(const cancel of [false,true]){
  const f=new Yr(opts)
  f.resume()
  f.enemy.high=true
  f.step(puPunch(9,false,false))
  hold(f,13)
  assert.ok(f.duel.exchange.open(f))
  f.step(puPunch(8,false,false))
  assert.equal(f.duel.exchange.queued,4098)
  f.step(cancel?128:0)
  hold(f,16)
  assert.equal(f.stats.thrown,cancel?1:2)
  if(!cancel)assert.ok(f.duel.last.follow&&f.duel.last.technique===4096)
}

// Free practice drills the special with the rear hand. No fighter stars
// change hands, and holding SPACE cannot repeat it or bypass a target.
for(const southpaw of [true,false])for(const mode of ['bag','bagDrill','bagDummy']){
  const f=new Yr({mode,rival:0,southpaw})
  f.step(0);hold(f,50,256)
  const free=mode==='bag'
  assert.equal(f.stats.thrown,Number(free))
  assert.equal(f.stats.specials,Number(free))
  assert.equal(f.stats.landed,Number(free))
  assert.equal(f.stars,0)
  if(free)assert.deepEqual([f.bag.last.side,f.bag.last.star,f.bag.last.technique],[southpaw?-1:1,true,1024])
}
// In a fight it still consumes a star and cannot fire without one.
for(const mode of ['arcade','practice']){
  const f=new Yr({...opts,mode})
  f.resume()
  f.step(0)
  f.step(256)
  hold(f,24)
  assert.equal(f.stats.thrown,0)
  f.stars=1
  f.step(256)
  hold(f,11)
  assert.equal(f.stats.specials,1)
  assert.equal(f.stars,0)
}

// Memory-only profile. Read the actual save schema and verify full tape
// playback after changing the keyboard stance, including legacy inputs.
for(const controls of [[1,2,4,8,16,32,64,128,256,513,1026,2049],masks]){
  const s=new zs(controls===masks?{...opts,southpaw:true}:opts)
  for(let i=0;i<3000&&!s.done;i++)s.tick(i%32===0?controls[(i/32)%controls.length]:0)
  assert.equal(s.done,true)
  const record=hd()
  record.cleared=8
  s.commit(record)
  story.options.southpaw=!story.options.southpaw
  const back=hd()
  assert.equal(back.cleared,8)
  assert.deepEqual(back.replay,s.tape)
  assert.ok(dd(back.replay))
  const replay=new Yr(back.replay.opts)
  replay.resume()
  const original=classic(replay,replay.duel.pose,0)
  const lead=controls===masks?1:0
  assert.ok(original.arms[lead].fist[2]>original.arms[1-lead].fist[2])
  assert.equal(original.stance,lead?-1:1)
  hold(replay,18)
  assert.notDeepEqual(classic(replay,replay.duel.pose,0).arms,original.arms)
  assert.ok(controls.every(key=>back.replay.keys.some(([,mask])=>mask===key)))
  const bad=structuredClone(back)
  bad.replay.keys[0][1]=16384
  save=JSON.stringify(bad)
  assert.equal(hd().replay,null)
  assert.equal(hd().cleared,8)
}
console.log('Encadenado, cancelación, estrellas, guardado anterior y ampliado, reproducción íntegra y progreso en memoria OK')
