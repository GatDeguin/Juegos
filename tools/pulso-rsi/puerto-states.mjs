import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await p.goto(pathToFileURL('Pulso.html').href+'#qa')
  const open=async()=>{
    await p.waitForFunction(()=>!!window.pulso&&pulso.screen==='home')
    await act('training');await act('bagMenu')
    await p.waitForFunction(()=>pulso.view.inGym)
  }
  const act=async k=>p.locator('[data-act="'+k+'"]:visible').first().click()
  const observe=()=>p.evaluate(()=>{
    const v=pulso.view,c=v.scene.getObjectByName('Puerto Sur · dársena oeste')
    const sea=c?.getObjectByName('Dársena · ola de fondo y marejada')
    const u=sea?.material.uniforms
    const timer=u?.seconds.value
    return {room:v.inGym,harbor:v.harbor,port:c?.visible??false,water:u?.planar.value,
       level:u?.detail.value,timer,geometry:v.renderer.info.memory.geometries,
       textures:v.renderer.info.memory.textures,primaries:v.scene.children.filter(n=>n.isDirectionalLight).length}
  })
  const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))
  await open()
  const base=await observe()
  assert.ok(base.harbor&&base.port&&base.water)
  await act('harbor');await frame()
  assert.equal((await observe()).port,false)
  await p.reload()
  await open()
  const remembered=await observe()
  assert.ok(!remembered.harbor&&!remembered.port)
  await act('harbor');await frame()
  const warm=await observe()
  for(let i=0;i<6;i++){
    await act('harbor');await frame()
    const state=await observe()
    assert.equal(state.port,i%2===1)
    assert.equal(state.primaries,warm.primaries)
    assert.equal(state.geometry,warm.geometry)
    assert.equal(state.textures,warm.textures)
  }
  await p.evaluate(()=>{pulso.profile.reduced=true;pulso.profile.flashes=false})
  await frame()
  const held=await observe()
  await p.waitForTimeout(300)
  assert.equal((await observe()).timer,held.timer)
  await p.evaluate(()=>{pulso.profile.quality=0;pulso.profile.reduced=false})
  await frame()
  const lite=await observe()
  assert.equal(lite.water,false)
  assert.ok(lite.timer>held.timer)
  await p.evaluate(()=>pulso.profile.quality=2)
  await frame()
  const high=await observe()
  assert.equal(high.water,true)
  assert.equal(high.level,2)
  await act('bag')
  await p.waitForFunction(()=>pulso.fight?.bag?.frame>10)
  await p.keyboard.press('j')
  await p.waitForFunction(()=>pulso.view.scene.getObjectByName('Magnesio · fractura de contacto').visible)
  const hit=await p.evaluate(()=>[pulso.fight.stats.landed,pulso.fight.bag.impact.power])
  assert.equal(hit[0],1)
  await p.waitForTimeout(620)
  assert.equal(await p.evaluate(()=>pulso.view.scene.getObjectByName('Magnesio · fractura de contacto').visible),false)
  await act('pause');await act('home')
  await p.waitForFunction(()=>pulso.screen==='home'&&!pulso.view.inGym)
  const exited=await observe()
  assert.ok(!exited.port&&!exited.water)
  assert.deepEqual(errors,[])
  console.log('OK · Recarga, seis cambios sin aumentar texturas o geometrías, movimiento reducido, espejo, partículas por contacto y salida',hit)
}finally{await browser.close()}
