import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const out=process.env.ESTUDIO_OUT||'qa/guias'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 for(const file of process.env.TEST_URL?[process.env.TEST_URL]:['docs/index.html','Jugar.html']){
  const offline=file==='Jugar.html'
  const tag=offline?'disco':'web',errors=[]
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:!file.startsWith('http')})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url().slice(0,80)))
  await page.goto(file.startsWith('http')?file:pathToFileURL(file).href,{timeout:65000})
  await page.click('#guideBtn')
  const titles=new Set()
  const games=await page.locator('nav a').evaluateAll(links=>links.map(a=>a.getAttribute('href')))
  assert.ok(games.length>0)
  for(let i=0;i<games.length;i++){
   await page.locator('#playShot').evaluate(el=>el.decode())
   const row=await page.evaluate(()=>[document.querySelector('#gameName').innerText,document.querySelector('nav a.active h2').innerText,document.querySelector('#playShot').naturalWidth,...['#manualHelp','#cameraHelp'].map(k=>document.querySelector(k).innerText.length)])
   assert.equal(row[0].toLowerCase(),row[1].toLowerCase())
   const needsCamera=games[i]==='Riendas.html'
   assert.equal(await page.textContent('#camHint'),needsCamera?'Webcam necesaria':'Webcam opcional')
   assert.equal(await page.textContent('#manualLabel'),needsCamera?'Antes de jugar':'Sin cámara')
   assert.ok(row[2]>=1000&&row[3]>10&&row[4]>10)
   titles.add(row[0])
   if(i===3){await page.waitForTimeout(320);await page.screenshot({path:out+'/'+tag+'-guia.jpg',quality:95})}
   await page.keyboard.press('ArrowRight')
  }
  assert.equal(titles.size,games.length)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#how',{state:'hidden'})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:out+'/'+tag+'-portada.jpg',quality:92})
  await page.click('#guideBtn')
  await page.click('#howPrev')
  await page.waitForTimeout(260)
  await page.screenshot({path:out+'/'+tag+'-movil.jpg',quality:92})
  assert.ok(await page.locator('#how').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await page.click('#dismiss')
  await page.keyboard.press('?')
  await page.waitForSelector('#how[open]')
  const href=await page.locator('nav a.active').getAttribute('href')
  assert.equal(href,games.at(-1))
  await page.click('#launchGuide');await page.waitForURL('**/'+href,{timeout:60000})
  assert.deepEqual(errors,[])
  console.log(tag,games.length,'guías, teclado, navegación, cierre y arranque OK',href)
  await page.close()
 }
}finally{await browser.close()}
