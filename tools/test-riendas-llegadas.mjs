// Casos dirigidos de puesta en escena. No emplean webcam.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
const folder='qa/crecida/contraste/llegadas'
fs.mkdirSync(folder,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const p=await b.newPage({viewport:{width:1280,height:720},offline:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
const screenshot=async name=>{
  await p.waitForTimeout(160)
  await p.screenshot({path:folder+'/'+name+'.jpg',quality:94})
}
const advance=(dt,down=false)=>p.evaluate(([t,d])=>{advanceRide({down:d},t);return rideState()},[dt,down])
function inView(data){
  const pos=data.stats.passenger
  console.log(data.g.stage,pos)
  assert.ok(pos&&pos.every(v=>Math.abs(v)<1))
}
try{
  await p.goto(pathToFileURL('Riendas.html').href+'?qa')
  await p.waitForFunction(()=>!!window.rideState)
  const contacts=[]
  for(const [id,s,material,marks,particles,rings] of [
    ['rescate',12,'barro',1,5,0],['rescate',77,'charco',0,14,1],['rescate',186,'madera',0,0,0],
    ['botiquin',15,'polvo',1,8,0],['botiquin',251,'arena',1,8,0]]){
    await p.evaluate(([id,s])=>inspectRide(id,s),[id,s])
    const a=await advance(.105)
    assert.deepEqual(a.stats.footing,{count:{[material]:1},marks,particles,rings})
    assert.ok(a.g.impact>0)
    contacts.push({id,s,material,...a.stats.footing})
  }
  fs.writeFileSync(folder+'/apoyos.json',JSON.stringify(contacts,null,2))
  await p.evaluate(()=>inspectRide('rescate',0,true))
  await p.evaluate(()=>{rideState().g.skips=1})
  assert.equal((await advance(.3)).g.stage,'baja')
  await advance(1.4);await screenshot('bajada')
  const home=await advance(1.56)
  inView(home);assert.equal(home.g.stage,'ganada');await screenshot('puesto')
  assert.match(await p.textContent('#desc'),/1 frenada o resbalón\./)
  await p.evaluate(()=>inspectRide('botiquin',640))
  assert.equal((await advance(.35)).g.stage,'casa')
  await advance(1.12,true);await advance(1.31);await screenshot('entrega')
  const end=await advance(.65)
  inView(end);assert.equal(end.g.stage,'ganada');await screenshot('botiquin')
  assert.match(await p.textContent('#desc'),/0 frenadas o resbalones\./)
  await p.evaluate(()=>inspectRide('rescate',22))
  const loss=await advance(205)
  assert.equal(loss.g.stage,'perdida');await screenshot('tiempo')
  await p.evaluate(()=>inspectRide('botiquin',40))
  const night=await advance(155)
  assert.equal(night.g.stage,'perdida');await screenshot('noche')
  assert.equal(await p.textContent('#title'),'Cayó la noche')
  await p.evaluate(()=>inspectRide('rescate',100))
  const branch=await advance(3)
  assert.ok(branch.g.blocked&&branch.g.skips===1)
  await screenshot('rama')
  const clear=await advance(2,true)
  assert.ok(clear.g.s>109&&clear.g.skips===1&&!clear.g.blocked)
  await p.evaluate(()=>inspectRide('botiquin',48))
  const rock=await advance(4)
  assert.ok(rock.g.blocked&&rock.g.skips===1)
  await screenshot('roca')
  await p.evaluate(()=>advanceRide({x:-.55},2.5))
  assert.ok(await p.evaluate(()=>rideState().g.s>57&&rideState().g.skips===1))
  await p.evaluate(()=>inspectRide('rescate',167))
  await screenshot('puente')
  await p.evaluate(()=>{window.lossExt=document.querySelector('#bosque').getContext('webgl2').getExtension('WEBGL_lose_context');lossExt.loseContext()})
  await p.waitForFunction(()=>rideState().mode==='fallo')
  await p.waitForTimeout(300)
  await p.evaluate(()=>lossExt.restoreContext())
  await p.waitForFunction(()=>rideState().mode==='pausa')
  assert.equal(await p.evaluate(()=>rideState().g.s),167)
  assert.deepEqual(errors,[])
  console.log('Llegadas, dos derrotas, rama, roca y recuperación WebGL OK')
}finally{await b.close()}
