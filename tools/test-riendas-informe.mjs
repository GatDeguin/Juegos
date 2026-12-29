import fs from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const out='qa/crecida/contraste'
const read=path=>fs.readFileSync(path,'utf8')
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const base=JSON.parse(read(out+'/A/medidas.json'))
const final=JSON.parse(read(out+'/B/medidas.json'))
assert.equal(base.hash['Riendas.html'],hash(out+'/base.html'))
for(const [name,sum] of Object.entries(final.hash))assert.equal(hash(name),sum,name)
assert.deepEqual(base.screens,final.screens)
assert.equal(read('Riendas.html').replaceAll('Jugar.html','index.html'),read('docs/Riendas.html'))
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({offline:true,viewport:{width:1220,height:840}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url())})
 await p.addInitScript(()=>{
   window.captureCalls=0
   navigator.mediaDevices.getUserMedia=async()=>{captureCalls++;throw Error('No hay dispositivos en este ensayo')}
 })
 await p.goto(pathToFileURL(out+'/index.html').href)
 const urls=await p.evaluate(()=>[...document.querySelectorAll('a')].map(a=>a.href))
 for(const link of urls)assert.ok(fs.existsSync(fileURLToPath(link)),link)
 const preview=()=>p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
 await preview()
 await p.screenshot({path:out+'/comparador.jpg',quality:91})
 for(const value of final.screens){
   await p.selectOption('#scene',value)
   await preview()
   assert.equal(await p.getAttribute('#before','src'),'A/'+value+'.jpg')
 }
 await p.focus('input');await p.keyboard.press('ArrowLeft')
 assert.equal(await p.locator('figure').evaluate(el=>el.style.getPropertyValue('--cut')),'47%')
 for(const value of ['alto','barro','charco','madera','polvo','arena']){
   await p.selectOption('#surface',value)
   await p.waitForFunction(()=>[...document.querySelectorAll('audio')].every(a=>a.readyState>=1&&a.duration>1.9&&a.paused))
 }
 await p.setViewportSize({width:320,height:568})
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await p.click('.cta')
 await p.waitForSelector('#start:enabled')
 assert.ok(await p.isChecked('#practice'))
 assert.equal(await p.evaluate(()=>window.captureCalls),0)
 assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
 assert.deepEqual(errors,[])
 console.log('Comparador sin red, fotos, muestras, enlaces, práctica sin captura y archivos de la entrega OK')
}finally{await b.close()}
