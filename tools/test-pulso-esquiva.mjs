// Real fight clock and display poses, with no browser, camera or save.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
const rig=readFileSync(new URL('../src/ring-poses.js',import.meta.url),'utf8')
const {classic,extend}=new Function(rig.slice(rig.indexOf('const clamp='),rig.indexOf('function recoil('))+'return {classic,extend}')()
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
function pov({slipMotion}){
  const {x=0,duck=0}=slipMotion||{}
  return [.373*x,-.037*Math.abs(x)-.408*duck]
}
function run({id,age,rival=0,read=0,after,end,southpaw=false,guard,blocked=true},check){
  const f=new Fight({mode:'practice',rival,seed:72,fixedMove:id,southpaw,duel:1,esquina:1,contacto:1,amague:1,
    cuerpo:1,arm3d:1,distancia:1,amarre:1,lectura:read?1:0,difficulty:read?2:1})
  f.resume()
  while(f.enemy.action==='idle'&&f.frame<120)f.step(0)
  assert.equal(f.enemy.action,'wind')
  // Keep the same incoming attack. Enable expert perception and seed two
  // observed replies to test the return cover without queuing a future key.
  if(read){f.opts.fixedMove=-1;f.duel.counterRun=2;f.duel.counterLevel=read}
  const i=f.move.side>0?1:0
  let prev
  for(let t=1-f.enemy.duration;t<=end;t++){
    f.step(guard?guard(t,f):t===-age?f.move.dodge:t>0?after(t,f):0)
    if(t<-7)continue
    const raw=f.duel.pose,arm=raw.arms[i].fist.slice()
    const hero=classic(f,raw,0,false),rival=extend(f,raw,hero)
    assert.equal(distance(raw.arms[i].fist,arm),0,'presentation changed the collision pose')
    const sample={hero,rival,mitt:rival.arms[i].fist}
    if(prev)check(f,t,sample,prev)
    prev=sample
  }
  if(guard)assert.equal(f.stats.blocks,Number(blocked))
  else assert.equal(f.stats.dodges,1)
  return f
}

let head=0,camera=0,wrist=0,motion=0
const turns=[()=>0,()=>128,t=>t===1?16:0,t=>t===1?64:0,
  t=>t===1?16:t===4?32:0,t=>t===1?16:t===5?1:0,t=>t===16?1:0]
for(let id=0;id<6;id++)for(let age=2;age<=28;age++)for(const after of turns){
  const guard=after(1)===128
  const f=run({id,age,after,end:33},(f,t,{hero},prev)=>{
    if(t<0)return
    head=Math.max(head,distance(hero.head,prev.hero.head))
    camera=Math.max(camera,distance(pov(hero),pov(prev.hero)))
    if(guard)for(const [i,a] of hero.arms.entries())
      wrist=Math.max(wrist,distance(a.fist,prev.hero.arms[i].fist))
  })
  assert(f.duel.visualSlip)
  f.resume()
  assert.equal(f.duel.visualSlip,null)
  motion++
}
assert(head<.1&&camera<.114&&wrist<.108,JSON.stringify({head,camera,wrist}))

const hits=[1,2,4,8,513,514,516,520,1025,1026,1028,1032,4097,4098,8196,8200]
const duration=key=>key&(512|8192)?7:key&(4096|1024)?8:6
let replies=0,clearance=Infinity,travel=0,blocks=0,changes=0
for(const rival of [0,6,17])for(let id=0;id<6;id++)for(const key of hits){
  for(const [age,delay] of [[2,1],[11,1],[28,7],[11,12],[11,17],[11,26]]){
    const at=delay+duration(key)
    const f=run({id,age,rival,after:t=>t===delay?key:0,end:at+4},(f,t,{hero,mitt},prev)=>{
      travel=Math.max(travel,distance(mitt,prev.mitt))
      if(t<at)for(const a of hero.arms)clearance=Math.min(clearance,distance(mitt,a.fist))
    })
    assert.equal(f.stats.counters,1,JSON.stringify({id,rival,key,age,delay}))
    replies++
  }
  const side=key&5?0:1,level=key&3?1:-1
  for(const [read,delay] of [[level,0],[level,6],[-level,0]]){
    const blocked=read===level
    const after=(t,f)=>f.frame+1+duration(key)===f.duel.returnCover.at+delay?key:0
    const f=run({id,age:11,rival,read,after,end:21},(f,t,{hero,rival:foe})=>{
      if(!blocked||t<=0)return
      const gap=distance(hero.arms[side].fist,foe.arms[side].fist)
      if(f.player.action==='wind')assert(gap>=.159,JSON.stringify({id,rival,key,delay,t,gap}))
      if(f.duel.last?.frame===f.frame)assert(Math.abs(gap-.16)<1e-6)
    })
    assert.equal(f.duel.last?.blocked,blocked)
    assert.equal(f.stats.counters,blocked?0:1)
    if(blocked)blocks++
    else changes++
  }
}
assert(clearance>=.191&&travel<.2,JSON.stringify({clearance,travel}))
// Compare with an identical fight up to the button press. A single
// tick at contact must work without an anticipatory defensive pose.
let catches=0,afterBlock=0,readBlock=0,latest=0,handOff=0
for(const rival of [0,6,17])for(let id=0;id<6;id++)for(const southpaw of [false,true]){
  const options={id,rival,southpaw,end:16}
  const ref=new Map()
  run({...options,guard:()=>0,blocked:false},(f,t,s)=>ref.set(t,s))
  const early=run({...options,guard:t=>t===-1?128:0,blocked:false},()=>{})
  assert.equal(early.stats.received,1)
  for(const start of [-3,-1,0]){
    const guard=t=>t===-5?16384:t>=start?128:0
    run({...options,guard},(f,t,{hero,mitt})=>{
      if(t!==0)return
      assert.equal(f.frame-f.duel.feint.release.at,Math.abs(start))
      assert(Math.abs(distance(hero.arms[f.move.side>0?1:0].fist,mitt)-.17)<1e-6)
    })
  }
  for(const start of [-16,-3,-2,-1,0])for(const end of [0,2,12]){
    const guard=t=>t>=start&&t<=end?128:0
    run({...options,guard},(f,t,{hero,mitt},prev)=>{
      if(t<start){
        assert.equal(distance(mitt,ref.get(t).mitt),0)
        for(const [i,a] of hero.arms.entries())assert.equal(distance(a.fist,ref.get(t).hero.arms[i].fist),0)
        return
      }
      const pad=hero.arms[f.move.side>0?1:0].fist
      const gap=distance(pad,mitt)
      if(t===0){
        assert(Math.abs(gap-.17)<1e-6)
        assert(f.move.high?pad[1]>1.6:pad[1]<1.51)
        assert(f.duel.homeHit.blocked)
      }
      if(t<=12)assert(gap>=.169,JSON.stringify({id,rival,start,end,t,gap}))
      if(start===0)latest=Math.max(latest,distance(mitt,prev.mitt))
      handOff=Math.max(handOff,distance(mitt,prev.mitt))
    })
    catches++
  }
  for(const key of hits)for(const delay of [1,4]){
    const at=delay+duration(key)
    const guard=t=>t===delay?key:t>=0&&t<delay?128:0
    const f=run({...options,guard,end:at+4},(f,t,{hero,mitt},prev)=>{
      if(t<delay)return
      if(t<at)for(const a of hero.arms)assert(distance(mitt,a.fist)>.19,JSON.stringify({id,rival,southpaw,key,delay,t}))
      handOff=Math.max(handOff,distance(mitt,prev.mitt))
    })
    assert.equal(f.stats.counters,1)
    afterBlock++
  }
  // An expert who observed the same level twice may close the opening
  // after a block, too. Aguja has too little recovery for such a read.
  if(id!==3)for(const key of hits){
    const side=key&5?0:1,read=key&3?1:-1
    const guard=(t,f)=>t===0?128:t>0&&f.frame+1+duration(key)===f.duel.returnCover.at?key:0
    const f=run({...options,guard,read},(f,t,{hero,rival:foe,mitt},prev)=>{
      if(t<1)return
      handOff=Math.max(handOff,distance(mitt,prev.mitt))
      if(f.duel.last?.frame===f.frame)
        assert(Math.abs(distance(hero.arms[side].fist,foe.arms[side].fist)-.16)<1e-6)
    })
    assert.equal(f.duel.last?.blocked,true)
    readBlock++
  }
}
assert(latest<.13&&handOff<.2,JSON.stringify({latest,handOff}))
const mm=m=>Math.round(m*1000)
console.log('Pulso · esquivas, contras y lectura',{motion,replies,blocks,changes,catches,afterBlock,readBlock,
  mm:{head:mm(head),camera:mm(camera),wrist:mm(wrist),clearance:mm(clearance),travel:mm(travel),latest:mm(latest),handOff:mm(handOff)}})
