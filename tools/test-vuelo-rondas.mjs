import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:960,height:540}})
 p.setDefaultTimeout(35000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210))})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('sin cámara')}})
 await p.goto(pathToFileURL(process.argv[2]||'Vuelo-Salvaje-Webcam.html').href+'#qa')
 await p.waitForFunction(()=>window.qa&&window.storyTest)
 const settings=async()=>{
  await p.locator('[data-a=settings]').first().click()
  await p.click('[data-a="tab:video"]')
 }
 await settings()
 for(const [id,n] of [['capScale','1.4'],['capTime','2']]){
  await p.locator('[data-range="'+id+'"]').fill(n)
 }
 await p.reload()
 await p.waitForFunction(()=>window.qa&&window.storyTest)
 await settings()
 assert.equal(await p.inputValue('[data-range=capScale]'),'1.4')
 assert.equal(await p.inputValue('[data-range=capTime]'),'2')
 await p.reload()
 await p.waitForFunction(()=>window.qa&&window.storyTest)
 await p.evaluate(()=>{qa.save.unlocked=10;storyTest.start(0)})
 await p.waitForSelector('#flightNav')
 const line=()=>p.innerText('#speech')
 const first=await line()
 await p.click('#flightNav button:nth-child(2)')
 assert.notEqual(await line(),first)
 await p.click('#flightNav button:first-child')
 assert.equal(await line(),first)
 await p.click('#flightNav #skipBoutFilm')
 await p.waitForFunction(()=>!storyTest.story.active)
 await p.evaluate(()=>{
  for(let i=0;i<41;i++)storyTest.story.progress.seen[i]=true
  storyTest.start(7)
 })
 await p.waitForFunction(()=>qa.u.game.stage==='live')
 const caption=p.locator('#cap')
 await caption.waitFor({state:'visible'})
 const label=await caption.innerText()
 assert.ok(label.trim())
 assert.ok(Math.abs(await caption.evaluate(c=>parseFloat(c.style.fontSize))-1.148)<.002)
 // At double duration the original caption must outlast the default 720 ms.
 await p.waitForTimeout(820)
 assert.equal(await caption.innerText(),label)
 assert.ok(await caption.evaluate(c=>c.getBoundingClientRect().left>=0&&c.getBoundingClientRect().right<=innerWidth))
 const info=await p.evaluate(()=>{
  const g=qa.u.game
  const hit=qa.world.current.map((b,i)=>qa.hit(qa.world.coords(b))===i)
  const desc={level:g.cfg.level,scene:g.cfg.scene,ammo:g.ammo,waves:g.cfg.waves,kind:g.cfg.kind,hit,first:g.paths.map(p=>p.turns)}
  g.age=g.paths[0].duration*.9;g.fire(0)
  for(let i=0;i<4;i++){g.cool=0;g.fire(-1)}
  g.endWave();g.tick(1.3)
  desc.second=g.paths.map(p=>p.turns)
  desc.resets=[g.combo,g.hits]
  g.endWave()
  desc.end=[g.score,g.hits,g.missed,g.escaped,g.ammo,g.accuracy]
  return desc
 })
 console.log(info)
 assert.deepEqual(info.end,[105,1,4,3,2,20])
 assert.deepEqual(info.resets,[0,1])
 assert.ok(info.hit.every(Boolean))
 await p.waitForSelector('.flight-report')
 const full=()=>p.locator('.flight-report').textContent()
 console.log(await full())
 assert.match(await full(),/105 = 100 \+ 5/)
 await p.click('[data-a="retry"]')
 await p.waitForFunction(()=>qa.u.game.stage==='live')
 const second=await p.evaluate(()=>{
  const g=qa.u.game
  for(let n=0;n<2;n++){
   g.fire(0);g.tick(.21);g.fire(1);if(!n)g.tick(1.2)
  }
  return [g.win,g.hits,g.ammo,g.score,g.hitLog.reduce((s,h)=>s+h[0],0)+10*g.ammo]
 })
 console.log(second)
 assert.equal(second[3],second[4])
 assert.equal(second[0],true)
 await p.waitForSelector('.flight-report')
 assert.match(await full(),/Comparar/)
 assert.deepEqual(errors,[])
}finally{await b.close()}
