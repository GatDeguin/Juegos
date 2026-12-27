import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const baseline=process.argv.includes('--before')
try{
 const p=await browser.newPage({offline:true,viewport:{width:960,height:540}})
 p.setDefaultTimeout(90000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,170))})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin webcam')}
  let seed=18
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  localStorage.setItem('vz.arcade.2',JSON.stringify({v:2,unlocked:5,master:0,sfx:0,music:0,records:{}}))
 })
 await p.goto(pathToFileURL(process.argv[2]||'VectorZero-Webcam.html').href+'#qa')
 await p.waitForFunction(()=>window.storyTest)
 const start=await p.evaluate(()=>{
   const q=storyTest
   for(let i=0;i<11;i++)q.story.progress.seen[i]=true
   q.start(2)
   const g=q.game,e=g.e
   e.skip();e.update()
   return [e.scene.title[0],g.p.master,g.p.sfx,g.p.unlocked]
 })
 console.log('inicio',start)
 const state=()=>p.evaluate(()=>{const e=storyTest.game.e;return [e.phase,e.ammo,e.loaded,e.stats.shots]})
 await p.keyboard.down('Space')
 await p.keyboard.press('f')
 const held=await state()
 await p.keyboard.up('Space')
 console.log('Espacio sostenido tras soltar F',held)
 if(baseline){assert.equal(held[0],'open');returnBaseline()}
 else{
  assert.equal(held[0],'cover')
  assert.ok(start[1]>0&&start[2]>0&&start[3]===5)
  await p.evaluate(()=>{const e=storyTest.game.e;e.ammo=3;e.clock=30;for(const a of e.actors)a.attack=20})
  await p.mouse.down({button:'right'})
  await p.mouse.click(480,250)
  await p.waitForFunction(()=>storyTest.game.e.loaded)
  assert.deepEqual(await state(),['cover',8,true,0])
  await p.mouse.up({button:'right'})
  await p.mouse.click(480,250)
  assert.deepEqual((await state()).slice(0,2),['open',7])
  await p.waitForFunction(()=>storyTest.game.e.cool===0)
  await p.keyboard.press('f')
  assert.equal((await state())[1],6)
  await p.evaluate(()=>storyTest.game.p.toggle=true)
  await p.keyboard.press('Space')
  assert.equal((await state())[0],'cover')
  await p.keyboard.press('Space')
  assert.equal((await state())[0],'open')
  console.log('mouse, teclado y cobertura alterna OK')
  const other=await p.evaluate(()=>{
    const q=storyTest,g=q.game,e=g.e
    g.p.toggle=false
    const pad={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    const key=(n,v)=>{pad.buttons[n].pressed=v;q.input.poll(.02)}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true})
    key(6,true);const hold=e.phase
    key(6,false);e.cool=0;key(7,true);key(7,false)
    const after=e.ammo
    const pedal=document.querySelector('#pedal')
    // The browser trusts physical pointer capture only, so the touch session is exercised separately.
    const arrow=q.input.aim.x
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowLeft'}))
    q.input.poll(.04)
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowLeft'}))
    const left=q.input.aim.x<arrow
    return {hold,after,phase:e.phase,pedal:!!pedal,left}
  })
  console.log(other)
  assert.deepEqual(other,{hold:'cover',after:5,phase:'open',pedal:true,left:true})
  const test=await p.evaluate(()=>{
    const q=storyTest,g=q.game
    const a=g.e
    a.clock=1;a.ammo=3;a.cover(true)
    const threat=a.actors[0];threat.age=1;threat.attack=.12
    const life=a.stats.life
    a.update(.15);const blocked=a.stats.blocked
    a.cover(false);const interrupted=a.ammo
    a.cover(true);a.update(.84)
    const full=a.ammo
    a.update(.03)
    const protectedOK=life===a.stats.life
    const run=[]
    const win=()=>{
      const game=q.game
      for(let i=0;i<3;i++){
        game.i=i;game.begin()
        const e=game.e
        let ticks=0,retreat=0,min=2,max=-2,notices=0,phase2=0
        while((e.playing||e.moving)&&ticks++<6200){
          if(e.playing){
            const actors=e.actors.filter(t=>t.life&&t.age>=0&&t.k<20).sort((a,b)=>a.attack-b.attack)
            if(e.phase==='cover'){if(e.loaded)e.cover(false)}
            else if(!e.ammo){e.cover(true);retreat++}
            else if(actors.length&&!e.cool)e.fire(actors[0].pos)
          }
          e.update()
          for(const t of e.actors)if(t.k===13&&t.life>0&&t.life<=5){min=Math.min(min,t.pos.y);max=Math.max(max,t.pos.y)}
          for(const ev of e.events.splice(0)){if(ev.name==='molt')phase2++;if(ev.name==='danger')notices++}
        }
        run.push([e.scene.title[0],e.phase,retreat,+e.clock.toFixed(2),phase2,+(max-min).toFixed(4),notices])
      }
    }
    q.start(2);win()
    q.duo()
    const turns=[q.game.player];for(let i=1;i<3;i++){q.game.i=i;q.game.begin();turns.push(q.game.player)}
    return {interrupted,blocked,full,protectedOK,timeout:a.phase,run,turns}
  })
  console.log(test)
  assert.ok(test.blocked>=1&&test.interrupted===3&&test.full===8&&test.protectedOK&&test.timeout==='timeout')
  assert.ok(test.run.every(row=>row[1]==='won')&&test.run[2][4]===1&&test.run[2][5]>0)
  assert.deepEqual(test.turns,[1,2,1])
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function returnBaseline(){console.log('Interferencia de teclas reproducida')}
