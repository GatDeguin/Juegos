import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Autocontenido local, sin usar el perfil ni los datos de la partida abierta.
const file=resolve(process.argv[2]||'VectorZero-Webcam.html')
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const p=await b.newPage({offline:true,viewport:{width:960,height:540}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 await p.addInitScript(()=>navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin webcam')})
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.waitForFunction(()=>window.storyTest)
 const r=await p.evaluate(()=>{
  const q=storyTest
  q.story.options.cinematic=true
  q.story.progress.seen[0]=q.story.progress.seen[1]=true
  q.start(1)
  const game=q.game,world=q.world
  game.i=2;game.begin()
  world.load(game)
  const e=game.e,fx=q.story.stage.fx
  const tick=n=>{for(let i=0;i<n;i++)e.update()}
  const draw=(dt=0)=>world.draw(e,e.rail+e.elapsed+dt)
  e.skip();tick(302);draw()
  const panels=fx.train.children[0].children.filter(o=>o.material?.map?.image?.width===204)
  const snaps=t=>{fx.passengers(t);return panels.map(o=>o.material.map.image.toDataURL())}
  const a=snaps(0),b=snaps(.9)
  const moving=a.filter((v,i)=>v!==b[i]).length
  const robot=e.actors.find(o=>o.k===20)
  const root=world.units[robot.id].root
  const clear=target=>{
   for(let i=0;i<16&&target.life>0;i++){
    if(!e.ammo){e.cover(true);tick(100);e.cover(false)}
    if(!e.fire(target.pos))throw Error('No disparó')
    tick(15)
   }
   draw()
  }
  const targets=e.actors.filter(o=>o.k<20).sort((u,v)=>u.k-v.k)
  clear(targets[0])
  const deb=fx.parts.slice()
  let contacts=0,maxY=0
  for(let i=1;i<108;i++){
   fx.drones(world,i/60,null,1/60,true,true)
   for(const part of deb){
    if(part.node.position.y===.11&&part.v.y>.72){
     contacts++
     maxY=Math.max(maxY,Math.abs(part.node.position.clone().project(world.camera).y))
     if(part.shadow.scale.x<.5||part.shadow.position.x!==part.node.position.x)throw Error('Sombra separada')
    }
   }
  }
  const removed=deb.every(p=>!p.shadow.parent&&!p.node.parent)
  for(const target of targets.slice(1))clear(target)
  const score=e.stats.score,start=root.position.y
  draw(.37)
  const lift=root.position.y-start
  const bossHidden=!world.units[targets.at(-1).id].root.visible
  draw(.72)
  const gone=!root.visible&&!world.decals[robot.id].visible
  e.rules.motion=false;draw(.14)
  const steady=root.position.y===start
  draw(.32)
  return {sector:e.scene.title[0],phase:e.phase,events:e.events.filter(ev=>ev.name==='rescue').map(ev=>ev.n),
   moving,removed,contacts,maxY,saves:e.stats.saves,lift,gone,bossHidden,steady,quietGone:!root.visible,score,final:e.stats.score}
 })
 console.log(r)
 assert.deepEqual(errors,[])
 assert.equal(r.sector,'Arco solar');assert.equal(r.phase,'won')
 assert.equal(r.moving,5);assert.equal(r.contacts,2);assert.ok(r.maxY<1&&r.removed)
 assert.deepEqual(r.events,[300]);assert.equal(r.saves,1);assert.equal(r.score,r.final)
 assert.ok(r.lift>.7&&r.gone&&r.bossHidden&&r.steady&&r.quietGone)
}finally{await b.close()}
