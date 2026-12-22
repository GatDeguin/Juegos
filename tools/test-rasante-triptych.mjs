import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const root='informes/rasante/RSI13/',out='qa/rasante/rsi13/'
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1380,height:844}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(root+'index.html').href)
 await p.evaluate(()=>document.fonts.ready)
 const fit=async name=>{
  await p.evaluate(()=>Promise.all([...document.querySelectorAll('#trip img')].map(i=>i.decode())))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.screenshot({path:out+'viewer-'+name+'.jpg',quality:90})
 }
 await fit('desktop')
 for(let i=0;i<12;i++){
  await p.locator('nav button').nth(i).click()
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('#trip img'),im=>im.decode())))
  for(const src of await p.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))))assert(fs.existsSync(root+src),src)
 }
 await p.locator('#modes button').last().click()
 assert.equal(await p.locator('#trip img:visible').count(),1)
 await p.keyboard.press('ArrowRight')
 assert.equal(await p.locator('h1').innerText().then(x=>x.toLowerCase()),'portada')
 await p.locator('#modes button').first().click()
 for(let i=0;i<3;i++){
  await p.locator('#segments button').nth(i).click()
  await p.click('#run')
  await p.waitForFunction(i=>Array.from(document.querySelectorAll('video')).every(v=>v.currentTime>i*4+2.9),i,{timeout:8000})
  await p.click('#run')
  const times=await p.locator('video').evaluateAll(v=>v.map(x=>x.currentTime))
  assert(Math.abs(times[0]-times[1])<.09&&times[0]<(i+1)*4)
  console.log('Par',i+1,times)
 }
 await p.setViewportSize({width:390,height:844})
 await p.locator('nav button').nth(5).click()
 await p.evaluate(()=>scrollTo(0,0))
 await fit('mobile')
 await p.goto(pathToFileURL('docs/index.html').href)
 const card=p.locator('a[data-wings]').first()
 assert.equal(await card.getAttribute('href'),'Rasante.html')
 for(const name of ['rasante','rasante-pov','rasante-arco']){
  const [w,h]=await p.evaluate(async src=>{const i=new Image();i.src=src+'.webp';await i.decode();return [i.naturalWidth,i.naturalHeight]},name)
  assert(w>=800&&h>300)
  console.log(name,w,h)
 }
 const destinations=[await card.evaluate(a=>a.href)]
 await p.goto(pathToFileURL('Jugar.html').href)
 assert.equal(await card.getAttribute('href'),'Rasante-Offline.html')
 destinations.push(await card.evaluate(a=>a.href))
 const local=fs.readFileSync('Jugar.html','utf8')
 for(const name of ['rasante-pov','rasante-arco'])assert(local.includes(fs.readFileSync('docs/'+name+'.webp','base64')))
 for(const url of destinations){
  await p.goto(url)
  await p.waitForSelector('[data-do=pilots]')
 }
 assert.deepEqual(errors,[])
 console.log('OK · galería, biblioteca y acceso a pilotos')
}finally{await browser.close()}
