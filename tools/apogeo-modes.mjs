import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync,statSync} from 'node:fs'
const dest=process.argv[2]||'.work/apogeo/qa/modes'
mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
const err=[]
p.on('pageerror',e=>err.push(e.message))
p.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
p.setDefaultTimeout(30000)
const wait=n=>p.waitForTimeout(n)
const click=t=>p.getByRole('button',{name:t,exact:true}).click()
const heading=t=>p.getByRole('heading',{name:t}).waitFor()
const shot=t=>p.screenshot({path:dest+'/'+t+'.jpg',quality:94})
const until=t=>p.waitForFunction(t=>document.getElementById('modal').hidden&&document.getElementById('task').getClientRects().length&&document.getElementById('task').textContent.includes(t),t)
const aim=async()=>{
 const r=await p.locator('#target').boundingBox()
 await p.mouse.move(r.x+r.width*.5,r.y+r.height*.5)
 await p.mouse.down()
}
const file=async(key,name)=>{
 const [dl]=await Promise.all([p.waitForEvent('download'),p.keyboard.press(key)])
 const path=dest+'/'+name+'.'+dl.suggestedFilename().split('.').at(-1)
 await dl.saveAs(path)
 assert.ok(statSync(path).size>18000)
 console.log(name,statSync(path).size)
}
async function turn(){
 await until('Avanzá');await wait(450)
 await aim();await until('Rearmá');await p.mouse.up();await wait(400)
 for(let i=0;i<3;i++){
  await aim();await until(i===2?'Sistema':'Paso')
  await p.mouse.up();await wait(250)
 }
}
try{
 await p.goto(pathToFileURL('Apogeo.html').href)
 await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
 await p.click('#configure');await p.selectOption('#mode','duel')
 await p.fill('#name0','Alba');await p.selectOption('#hand0','left')
 await p.fill('#name1','Sol');await p.selectOption('#color0','#159579')
 await p.selectOption('#quality','eco');await p.check('#stable')
 await shot('plan');await click('Guardar');await p.reload()
 assert.match(await p.locator('#summary').innerText(),/Duelo/)
 await p.click('#startCam');await heading('Cámara no disponible')
 await p.click('#options button:first-child')
 await until('Avanzá')
 await p.keyboard.press('Escape');await click('Reiniciar puesto')
 await wait(650)
 assert.equal(await p.evaluate(()=>document.querySelector('#world canvas').width<=1280),true)
 await turn()
 await heading('Turno de Sol');await shot('turno');await p.click('#options button:nth-child(2)')
 await turn()
 await p.getByRole('button',{name:'Revancha'}).waitFor()
 await shot('duelo');await click('Revancha');await heading('Turno de Alba');await click('Portada')
 console.log('OK · duel, next turn, restart, rematch, permission denied, input fallback, storage')
 await p.click('#configure');await p.selectOption('#mode','practice');await p.selectOption('#station','3')
 await p.selectOption('#difficulty','guided');await p.selectOption('#quality','high')
 await click('Guardar');await p.click('#startManual');await until('Avanzá')
 await wait(650)
 assert.ok(await p.evaluate(()=>document.querySelector('#world canvas').width>1280))
 await aim();await until('Sellá');await p.mouse.up();await wait(460)
 await p.keyboard.press('KeyR');await wait(350)
 await aim();await wait(120);await shot('zurda')
 for(let i=0;i<105;i++){
  if((await p.locator('#task').innerText()).includes('Paso'))break
  const r=await p.locator('#target').boundingBox()
  await p.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await wait(80)
 }
 await until('Paso');await p.mouse.up();await file('KeyR','clip')
 await file('KeyC','foto');await wait(350)
 await aim();await until('Sistema');await p.mouse.up()
 await heading('Presión nominal');await shot('resultado')
 await click('Repetir');await until('Avanzá')
 await p.keyboard.press('Escape');await click('Salir')
 console.log('OK · guided practice, left arm, media export, replay')
 await p.click('#configure');await p.selectOption('#mode','campaign')
 await p.selectOption('#difficulty','expert');await p.selectOption('#quality','eco');await click('Guardar')
 await p.click('#startManual');await until('Avanzá')
 await p.keyboard.press('KeyV');await until('Vista libre')
 await p.keyboard.press('KeyV')
 await p.getByRole('heading',{name:'Reserva agotada'}).waitFor({timeout:95000});await shot('reserva')
 await click('Reintentar');await until('Avanzá')
 await p.waitForFunction(()=>parseInt(document.getElementById('percent').textContent,10)>95)
 console.log('OK · timeout, retry and free look')
 assert.deepEqual(err,[])
}catch(e){console.log(err,await p.locator('body').innerText());await shot('error');throw e}
finally{await browser.close()}
