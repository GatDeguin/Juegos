import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const out='qa/rasante/rsi3/'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 const shot=k=>p.screenshot({path:out+k+'.jpg',quality:94})
 const click=k=>p.click('[data-do="'+k+'"]')
 const phase=k=>p.waitForFunction(k=>__flight.current.state===k,k,{timeout:26000})
 const wait=s=>p.waitForFunction(s=>__flight.current.f.s>s,s,{timeout:26000})
 async function fly(fast){
  await phase('ready')
  await p.evaluate(fast=>{
   const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
   key('Space',true);key('Space',false)
   let last=''
   function act(){
    const {f,state}=__flight.current
    if(state!=='flight')return
    const s=f.s
    const code=fast&&s>1375&&s<1495?'ArrowUp':!fast&&s>1498&&s<1534?'ArrowLeft':s>(fast?1574:1541)&&s<(fast?1622:1624)?'ArrowRight':s>1720&&s<1762?'ArrowLeft':''
    if(last!==code){if(last)key(last,false);if(code)key(code,true);last=code}
    requestAnimationFrame(act)
   }
   act()
  },fast)
 }
 await p.goto((process.env.RASANTE_URL||pathToFileURL('Rasante-Offline.html').href)+'?qa=1')
 await click('ice');await click('keys');await fly(true)
 await phase('pull');await p.keyboard.press('Space')
 await phase('finish')
 const first=await p.evaluate(()=>__flight.current.f)
 assert.equal(first.crashes,0)
 await shot('first')
 await p.reload();await click('ice')
 await p.waitForSelector('.duel');await shot('personal')
 await click('keys');await fly(false)
 await wait(1445)
 await p.waitForSelector('#split[data-sign=behind]')
 await p.keyboard.press('g');await p.waitForSelector('#split',{state:'hidden'})
 await p.keyboard.press('g');await p.waitForSelector('#split')
 await wait(1592);await shot('rival')
 await p.keyboard.press('c');await wait(1650);await shot('rival-casco')
 await p.keyboard.press('h');assert(await p.isHidden('#ui'));await p.keyboard.press('h')
 await p.keyboard.press('c');await wait(1910);await shot('espejo')
 await phase('pull');await click('openChute')
 await phase('finish')
 const second=await p.evaluate(()=>__flight.current.f)
 const take=await p.evaluate(()=>{const {f,inputs,opponent}=__flight.current;return {f,inputs,opponent}})
 fs.writeFileSync(out+'duelo.json',JSON.stringify(take))
 assert.equal(second.crashes,0);assert(second.t>first.t)
 const status=await p.innerText('.outcome')
 assert(status.includes('+'+(second.t-first.t).toFixed(2).replace('.',',')))
 console.log(first.t,second.t,status)
 await shot('rematch')
 await click('replay')
 await click('ghost')
 assert.equal(await p.evaluate(()=>__flight.current.duel),false)
 await click('best')
 assert(await p.evaluate(()=>__flight.current.replay.at===__flight.current.f.bestAt))
 await click('orbit')
 const position=()=>p.evaluate(()=>__flight.current.replay.at)
 const before=await position()
 await p.mouse.move(320,245);await p.mouse.down();await p.mouse.move(700,220,{steps:8});await p.mouse.up()
 await p.mouse.wheel(0,90);await p.waitForTimeout(170)
 assert.equal(before,await position())
 const orbit=await p.evaluate(()=>__flight.current.replay.orbit)
 assert(orbit.angle<0&&orbit.radius>3.35)
 await p.keyboard.press('ArrowRight')
 assert.equal(await position(),Math.round(before)+1)
 await click('prevFrame');assert.equal(await position(),Math.round(before))
 await p.locator('#seek').fill('628')
 await p.waitForTimeout(140);await shot('orbita')
 const download=p.waitForEvent('download')
 await click('photo')
 const file=await download
 assert(file.suggestedFilename().endsWith('-orbit.png'))
 await file.saveAs(out+'orbita.png')
 assert(fs.statSync(out+'orbita.png').size>120000)
 await p.keyboard.press('c')
 assert.equal(await p.evaluate(()=>__flight.current.replay.mode),'chase')
 await p.setViewportSize({width:390,height:844});await click('orbit');await shot('movil')
 assert(await p.evaluate(()=>[...document.querySelectorAll('.buttons button')].every(el=>el.getBoundingClientRect().right<=innerWidth)))
 if(process.argv.includes('--video')){
  await p.setViewportSize({width:1280,height:720})
  await click('clip')
  await p.waitForFunction(()=>__flight.current.replay.mode==='orbit',null,{timeout:16000})
  await phase('finish');await p.waitForSelector('.download')
  assert(await p.evaluate(async()=>(await (await fetch(document.querySelector('.download').href)).blob()).size>150000))
  await p.setViewportSize({width:390,height:844})
 }else await click('end')
 await shot('resultado-movil')
 await click('restart');await phase('ready')
 assert.equal(await p.evaluate(()=>__flight.current.opponent.time),first.t)
 await p.keyboard.press('Escape');await click('valley')
 assert.equal(await p.locator('.duel').count(),0)
 assert.deepEqual(errors,[])
 console.log('OK · revancha, persistencia, HUD, órbita, exportación y cuadro a cuadro')
}finally{await browser.close()}
