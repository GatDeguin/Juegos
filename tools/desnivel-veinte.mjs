// node tools/desnivel-veinte.mjs pulso base final [--visor]
import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {webcam,ride} from './desnivel-piloto.mjs'

const [cycle='pulso',a='base',b='final']=process.argv.slice(2)
for(const s of [cycle,a,b])assert.match(s,/^[\w-]+$/)
const root='qa/desnivel/rsi/'+cycle+'/'
const marks=['portada','trazado','postura','control','salida','61t','144p','310t','374p','445t','plaza','607t','750p','750t','774t','950p','peralte','meta','751s','llegada']
const ref='propuestas/desnivel/capturas/'
const originals=fs.readdirSync(ref).filter(x=>/^\d\d-.*\.jpg$/i.test(x)).sort()
assert.equal(originals.length,20)
const chrome=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 if(!process.argv.includes('--visor'))for(const version of [a,b]){
  const dir=root+version+'/'
  const p=await chrome.newPage({viewport:{width:1280,height:720}})
  await p.context().setOffline(true)
  p.on('pageerror',e=>errors.push(e.message))
  const snap=async n=>{
    await p.evaluate(()=>document.fonts.ready)
    await p.screenshot({path:dir+marks[n-1]+'.jpg',quality:94})
  }
  await p.goto(pathToFileURL(dir+'Desnivel-Offline.html').href+'#qa')
  await webcam(p);await snap(1)
  await p.click('#cam');await snap(2)
  await p.click('#start')
  await p.waitForSelector('#continue:enabled');await snap(3)
  await p.click('#continue');await snap(4)
  await p.click('#go');await p.waitForFunction(()=>__dh.page==='ride'&&__dh.count<2.9)
  await snap(5)
  await p.reload()
  await p.click('#keyboard');await p.click('#pov');await p.click('#start')
  await p.waitForTimeout(750)
  await p.evaluate(()=>{window.requestAnimationFrame=()=>1})
  await p.waitForTimeout(160)
  await ride(p,374,true);await snap(9)
  await p.evaluate(()=>document.querySelector('#swap').click())
  await ride(p,445);await snap(10)
  const swap=()=>p.evaluate(()=>document.querySelector('#swap').click())
  await swap();await ride(p,505);await snap(11)
  await swap();await ride(p,1098,false,true);await snap(17)
  await swap();await ride(p,1274);await snap(18)
  const page=await ride(p,1280)
  assert.equal(page.page,'result');assert.equal(page.falls,0)
  await snap(20);await p.close()
 }
 const rows=originals.map((file,i)=>{
   const paths=['../../../../'+ref+file,...[a,b].map(id=>id+'/'+marks[i]+'.jpg')]
   for(const f of paths)assert.ok(fs.statSync(root+f).size>10000)
   return paths
 })
 const font=fs.readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2','base64')
 const out=root+'Comparar.html'
 fs.writeFileSync(out,fs.readFileSync('tools/desnivel-veinte.html','utf8').replace('/*DATA*/[]',()=>JSON.stringify(rows))
  .replace('/*RACE*/',font).replace('final/secuencias/',b+'/secuencias/'))
 const p=await chrome.newPage({viewport:{width:1320,height:680}})
 await p.context().setOffline(true)
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(out).href)
 for(let i=0;i<20;i++){
   await p.locator('nav button').nth(i).click()
   await p.evaluate(async()=>{await Promise.all(Array.from(document.images,img=>img.decode()))})
   assert.equal(await p.locator('main img:visible').count(),3)
   await p.locator('main').screenshot({path:root+'revision-'+(i+1)+'.jpg',quality:90})
 }
 await p.keyboard.press('3');assert.equal(await p.locator('main img:visible').count(),1)
 await p.keyboard.press('ArrowRight');assert.equal(await p.textContent('#number'),'01')
 await p.keyboard.press('0');assert.equal(await p.locator('main img:visible').count(),3)
 assert.deepEqual(errors,[])
 console.log(out,'· 20 trípticos OK')
}finally{await chrome.close()}
