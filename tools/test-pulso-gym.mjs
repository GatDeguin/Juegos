import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
if(!process.env.MEMORIA)mkdirSync('qa/pulso-gym',{recursive:true})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]
try{
 for (const offline of process.env.PUB?[false]:[false,true]){
  const p=await browser.newPage({viewport:{width:1120,height:630}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))})
  if(offline)await p.context().setOffline(true)

  const prefix=process.env.PUB?'https://gatdeguin.github.io/Juegos/':base
  const file=offline?pathToFileURL('Pulso.html').href:prefix+'Pulso.html'
  await p.goto(file+'?prueba=gym-'+Date.now()+'#qa')
  await p.waitForFunction(()=>window.storyTest)

  p.setDefaultTimeout(11500)
  const shot=async n=>{
    if(n==='menu'||n==='fin')await p.waitForTimeout(700)
    const snapshot=await p.evaluate(()=>{
      const w=pulso.view
      const gym=w.scene.getObjectByName('Club Pulso · Sala de entrenamiento')
      return {visible:gym?.visible,arena:w.arena.root.visible,inGym:w.inGym,crowd:storyTest.story.stage.fx.flashesCrowd.some(s=>s.visible),foe:w.foe.root.visible}
    })
    console.log(n,snapshot)
    assert.ok(snapshot.inGym&&snapshot.visible&&!snapshot.arena&&!snapshot.foe&&!snapshot.crowd)
    if(!process.env.MEMORIA)return p.screenshot({path:'qa/pulso-gym/'+n+'-'+offline+'.jpg',quality:93})}
  const click=async n=>p.locator('[data-act="'+n+'"]').first().click()
  const press=async key=>{await p.keyboard.down(key);await p.waitForTimeout(90);await p.keyboard.up(key)}
  const lights=()=>p.evaluate(()=>pulso.view.scene.children.filter(c=>c.isDirectionalLight).map(c=>[c.position.toArray(),c.color.toArray(),c.intensity]))
  const arenaLights=await lights()
  await click('training')
  // Open the floor trainer first. Opening the hanging bag first used to
  // conceal a rod extending from the beam all the way through the trainer.
  await click('bagDummy')
  await p.waitForFunction(()=>pulso.fight?.bag?.dummy&&pulso.fight.bag.frame>12)
  await shot('muñeco')
  const training=()=>p.evaluate(()=>{
    const scene=pulso.view.scene,room=scene.getObjectByName('Club Pulso · Sala de entrenamiento')
    const at=name=>scene.getObjectByName(name)?.visible
    let rods=0
    for(const g of room.children)if(g.isInstancedMesh&&g.geometry.type==='CylinderGeometry'){
      const m=g.instanceMatrix.array
      for(let i=0;i<g.count*16;i+=16){
        if(Math.abs(m[i+12])<.01&&Math.abs(m[i+14])<.4&&Math.abs(m[i+5])>1)rods++
      }
    }
    return [at('Muñeco · Pulso'),at('Base · Pulso'),rods]
  })
  assert.deepEqual(await training(),[true,true,0])
  await press('j')
  await p.waitForFunction(()=>pulso.fight.bag.high===1)
  await p.waitForTimeout(650)
  await press('m')
  await p.waitForFunction(()=>pulso.fight.bag.low===1)
  assert.equal(await p.evaluate(()=>pulso.fight.bag.score),21)
  await click('pause')
  await p.locator('[data-act="home"]:visible').first().click()
  await p.waitForFunction(()=>!pulso.view.inGym)
  assert.deepEqual(await training(),[false,false,0])
  await click('training');await click('bagMenu');await shot('menu')
  assert.deepEqual(await training(),[false,false,0])
  assert.notDeepEqual(await lights(),arenaLights)
  await click('bag')
  await p.waitForTimeout(635)
  await shot('libre')
  await press('j')
  await p.waitForFunction(()=>pulso.fight.stats.landed===1)
  await shot('recto')
  await p.waitForTimeout(650)
  await press('m')
  await p.waitForTimeout(430)
  assert.deepEqual(await p.evaluate(()=>[pulso.fight.stats.landed,pulso.fight.bag.score]),[2,21])
  await p.keyboard.press('Escape')
  await p.waitForTimeout(230)
  await shot('pausa')
  await click('endPractice')
  await shot('fin')
  await click('bagMenu')
  await click('bagDrill')
  await p.waitForTimeout(330)
  await shot('objetivo')
  await press('j')
  await p.waitForFunction(()=>pulso.fight.bag.correct===1)
  await p.waitForTimeout(540)
  await p.evaluate(()=>storyTest.story.options.pov=0)
  await p.waitForTimeout(300)
  await shot('lateral')
  await p.evaluate(()=>pulso.fight.bag.elapsed=3596)
  await p.waitForFunction(()=>pulso.screen==='results')
  assert.deepEqual(await p.evaluate(()=>[pulso.profile.bagBest,pulso.profile.wins,pulso.profile.draws]),[10,0,0])
  await click('rematch')
  assert.equal(await p.evaluate(()=>pulso.fight.bag.score),0)
  // A rematch can still be transitioning in when the score first resets.
  await p.waitForFunction(()=>pulso.fight?.state==='fight'&&pulso.fight.bag.frame>12)
  await click('pause')
  await p.locator('[data-act="home"]:visible').first().click()
  await p.waitForTimeout(410)
  assert.equal(await p.evaluate(()=>pulso.view.arena.root.visible&&!pulso.view.inGym&&pulso.view.foe.root.visible),true)
  assert.deepEqual(await lights(),arenaLights)
  await p.evaluate(()=>storyTest.practice())
  await p.waitForFunction(()=>pulso.fight?.state==='fight',null,{timeout:14000})
  await p.waitForTimeout(240)
  assert.equal(await p.evaluate(()=>pulso.view.arena.root.visible&&!pulso.view.inGym&&!pulso.view.scene.getObjectByName('Club Pulso · Sala de entrenamiento').visible&&pulso.view.foe.root.visible),true)
  if(!process.env.MEMORIA)await p.screenshot({path:'qa/pulso-gym/sparring-'+offline+'.jpg'})
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
