import {returnToEarth} from './apogeo-story.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gesture} from '../src/apogeo/webcam.js'
import {EVA,steps} from '../src/apogeo/game.js'

const out='.work/apogeo/qa/'
if(!process.env.MEMORIA)mkdirSync(out,{recursive:true})
const fake=Array.from({length:21},()=>({x:.5,y:.5}))
fake[9].y=.36;fake[8].x=.59
assert.equal(gesture(fake,1,false).closed,false)
fake[8].x=.53
assert.equal(gesture(fake,1,false).closed,true)
fake[8].x=.56
assert.equal(gesture(fake,1,true).closed,true)
const eva=new EVA()
assert.equal(eva.tick(100,false,false,[0,0]),'fail')
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
let page
const errors=[]
const shot=async name=>{if(!process.env.MEMORIA)await page.screenshot({path:out+name+'.jpg',quality:94})}
try{
 page=await b.newPage({viewport:{width:1366,height:768},offline:true})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 page.on('console',m=>{
  // MediaPipe writes this initialization notice to stderr even on success.
  if(m.text().trim()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')return
  if(m.type()==='error'||/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE/.test(m.text()))errors.push(m.text().slice(0,500))
  if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,500))
 })
 page.setDefaultTimeout(38000)
 await page.goto(pathToFileURL('Apogeo.html').href)
 const wait=ms=>page.waitForTimeout(ms)
 const settled=()=>page.locator('#world[aria-busy]').waitFor({state:'detached'})
 const click=s=>page.locator(s).click()
 const until=async text=>page.waitForFunction(s=>document.querySelector('#task').textContent.includes(s),text)
 const title=async()=>page.locator('#task').textContent()
 await shot('menu')
 await page.setViewportSize({width:390,height:844});await shot('mobile')
 await page.setViewportSize({width:1366,height:768})
 await click('#startCam')
 await page.waitForFunction(()=>document.querySelector('#sensor')?.textContent.includes('Mostrá'))
 await wait(500);await shot('webcam')
 await click('#options button:first-child')
 await until('Avanzá')
 await shot('arrival')
 const rt=page.locator('#ray')
 const rayCheck=async active=>{await settled();assert.equal(await rt.getAttribute('aria-pressed'),String(active))}
 const canTrace=await rt.isVisible()
 if(canTrace){
  const active=await rt.getAttribute('aria-pressed')==='true'
  await page.keyboard.press('KeyT');await rayCheck(!active)
  await click('#ray');await rayCheck(active)
 }
 await page.keyboard.press('Escape');await shot('pause')
 await click('#options button:first-child')
 const aim=async()=>{
  const d=await page.locator('#target').boundingBox()
  assert.ok(d&&d.x>0&&d.x<page.viewportSize().width)
  await page.mouse.move(d.x+d.width/2,d.y+d.height/2)
 }
 for(let i=0;i<4;i++){
  await until('Avanzá')
  await wait(240)
  await aim();await page.mouse.down()
  await wait(2100);await shot('approach'+i)
  await until(['Rearmá','Regulá','Conectá','Sellá'][i])
  await page.mouse.up()
  await wait(450);await shot('bay'+i)
  for(let j=0;j<steps[i];j++){
    await aim();await wait(90)
    await page.mouse.down()
    await wait(120)
    if(i===1||i===2){await aim();await wait(70)}
    if(j===0)await shot('touch'+i)
    if(i===3&&!j){
     for(let k=0;k<95;k++){
       if((await title()).includes('Paso'))break
       await aim();await wait(85)
     }
    }
    await until(j===steps[i]-1?'Sistema':'Paso')
    await page.mouse.up();await wait(160)
    console.log('Paso',i+1,j+1,await title())
  }
  await shot('ok'+i)
 }
 await returnToEarth(page,shot)
 await shot('won')
 await click('#options button:first-child');await wait(1900)
 for(let i=0;i<5;i++){
  await click('#scenes button:nth-child('+(i+1)+')')
  await settled()
  await wait(2300)
  if(i===4)await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  await shot('tour'+i)
 }
 assert.equal(await page.locator('#scenes .active').textContent(),'Amerizaje')
 await page.mouse.move(501,300);await page.mouse.down()
 await page.mouse.move(596,373,{steps:8});await page.mouse.up()
 await page.mouse.wheel(0,-310);await wait(540);await shot('shore-zoom')
 await page.keyboard.press('Digit3');await wait(500)
 assert.equal(await page.locator('#scenes .active').textContent(),'Aurora')
 await page.keyboard.press('Digit6');await settled();await wait(1100)
 assert.equal(await page.locator('#scenes .active').textContent(),'Eclipse')
 await shot('tour5')
 if(canTrace){
  const active=await rt.getAttribute('aria-pressed')==='true'
  await click('#ray');await rayCheck(!active);await wait(1500);await shot('tour5-toggle')
  await page.keyboard.press('KeyT');await rayCheck(active)
 }
 await page.mouse.wheel(0,-210);await wait(490);await shot('eclipse-zoom')
 await page.keyboard.press('Digit5');await wait(440)
 assert.equal(await page.locator('#scenes .active').textContent(),'Amerizaje')
 await click('#hideUI');await wait(200);await page.mouse.click(300,200)
 await page.setViewportSize({width:390,height:844})
 await wait(500);await shot('mobile-shore')
 const lastTab=await page.locator('#scenes button:last-child').boundingBox()
 assert.ok(lastTab&&lastTab.x+lastTab.width<=390&&lastTab.y+lastTab.height<=844)
 await click('#scenes button:last-child');await settled();await wait(560)
 assert.equal(await page.locator('#scenes .active').textContent(),'Cúpula')
 await shot('mobile-cupola')
 await click('#scenes button:nth-child(6)');await settled();await wait(560)
 assert.equal(await page.locator('#scenes .active').textContent(),'Eclipse')
 await shot('mobile-eclipse')
 await click('#homeBtn')
 await click('#startManual');await until('Avanzá')
 await shot('mobile-game')
 await aim();await page.mouse.down();await until('Rearmá');await page.mouse.up()
 await wait(600);await shot('mobile-work')
 assert.deepEqual(errors,[])
 console.log('OK')
} catch(e){
 if(page){await shot('error').catch(()=>{});console.log(await page.locator('body').innerText().catch(()=>''))}
 throw e
} finally{await b.close()}
