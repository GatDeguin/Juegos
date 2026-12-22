// Solo lectura. Contrasta el archivo publicado con la compilación local y juega el ejercicio en Pages.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root='https://gatdeguin.github.io/Juegos/'
const ciclo=process.env.LIZA_CICLO||'acero'
assert.match(ciclo,/^[\w-]+$/)
const dir='informes/liza/'+ciclo+'/'
fs.mkdirSync(dir,{recursive:true})
const sha=x=>createHash('sha256').update(x).digest('hex')
const data={url:root,local:sha(fs.readFileSync('docs/Liza.html')),links:{},errors:[]}
const b=await chromium.launch({channel:'chrome'})
const page=await b.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'})
page.setDefaultTimeout(150000)
page.on('pageerror',e=>data.errors.push(e.message))
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))data.errors.push([r.status(),r.url().slice(0,160)])})
try{
 const response=await page.goto(root,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),200)
 const links=await page.locator('nav a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))
 const files=[...new Set([...links.filter(x=>x.endsWith('.html')),'liza/vision.js','liza/vision_wasm_internal.js','liza/vision_wasm_internal.wasm','models/hand.task','models/liza-face.tflite'])]
 assert.ok(links.includes('Liza.html'))
 for(const f of files){
   const url=new URL(f,root)
   assert.ok(url.href.startsWith(root))
   const r=await page.request.head(url.href,{timeout:25000})
   data.links[f]=r.status()
 }
 console.log('Biblioteca',links.length,data.links)
 await page.evaluate(()=>Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>null)})))
 data.badImages=await page.locator('img').evaluateAll(imgs=>imgs.filter(i=>i.src&&!i.naturalWidth).map(i=>i.src.slice(0,150)))
 const nav=page.waitForResponse(r=>r.url()===root+'Liza.html'&&r.request().isNavigationRequest())
 await page.click('nav a[href="Liza.html"]')
 const game=await nav
 assert.equal(game.status(),200)
 // El HTML de 24 MiB supera la caché de inspección de Chrome.
 const published=await page.request.get(game.url())
 assert.equal(published.status(),200)
 data.live=sha(await published.body())
 await published.dispose()
 console.log('SHA256',data.live,data.local)
 assert.equal(data.live,data.local)
 await page.waitForFunction(()=>window.LISTO)
 await page.click('[data-modo=maestro]')
 await page.selectOption('#leccion','2')
 await page.click('[data-mode=mouse]')
 await page.mouse.move(536,272)
 await page.waitForFunction(()=>Game.st==='fight'&&(Game.stats.parries||Grab.n>=495))
 await page.mouse.move(655,400)
 await page.keyboard.down('w');await page.mouse.down()
 const start=await page.evaluate(()=>Grab.n)
 await page.waitForFunction(start=>Game.stats.replicas||Game.stats.hits||Grab.n>start+48,start)
 await page.mouse.up();await page.keyboard.up('w')
 data.duel=await page.evaluate(()=>({state:Game.st,lesson:Game.lec.i,frames:Grab.n,hits:Game.stats.hits,replicas:Game.stats.replicas,parries:Game.stats.parries,taken:Game.stats.taken,gl:renderer.getContext().getError()}))
 console.log(data.duel)
 assert.equal(data.duel.gl,0)
 await page.screenshot({path:dir+'publica.jpg',quality:94})
 await page.keyboard.press('Escape')
 await page.click('#quit')
 await page.click('#menu a.lnk')
 await page.waitForURL(root+'index.html')
 assert.equal(await page.locator('nav a[href]').count(),links.length)
 assert.deepEqual(data.badImages,[])
 assert.deepEqual(data.errors,[])
 assert.ok(Object.values(data.links).every(s=>s===200))
 data.verified=true
}finally{
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dir+'publicacion.json',JSON.stringify(data,null,2)+'\n')
 await b.close()
}
