import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [folder,fixture]=process.argv.slice(2)
assert.ok(fs.existsSync(folder+'/index.html')&&fs.existsSync(fixture))
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const p=await b.newPage({viewport:{width:1460,height:720}})
  await p.context().setOffline(true)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())})
  await p.goto(pathToFileURL(folder+'/index.html').href)
  const ready=async()=>{
    await p.waitForFunction(()=>document.querySelector('#status').textContent===''||
      !document.querySelector('#status').textContent.startsWith('Cargando'))
    assert.equal(await p.textContent('#status'),'')
    await p.waitForFunction(()=>!!pair)
  }
  await p.click('#direct');await ready()
  await p.click('#toggle')
  await p.locator('#line').press('ArrowRight')
  assert.equal(await p.textContent('#toggle'),'Reproducir')
  await p.screenshot({path:folder+'/pantalla.jpg',quality:94})
  for(let i=0;i<7;i++){await p.click('#next');await ready()}
  assert.ok(await p.isDisabled('#next'))
  await p.click('#back');await ready()
  await p.click('#review .quit')
  await p.setViewportSize({width:390,height:844})
  await p.click('#blind')
  for(let i=0;i<8;i++){
    await ready()
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
    assert.deepEqual(await p.locator('figcaption').allTextContents(),['A','B'])
    await p.click(i%2?'#left':'#right')
  }
  await p.waitForSelector('#end:visible')
  assert.equal(await p.locator('tbody tr').count(),8)
  assert.ok(await p.evaluate(()=>answers.every((a,i)=>a.choice===(order[i].flip===(a.side==='A')?'Después':'Antes'))))
  await p.click('#end .quit')
  await p.click('summary')
  assert.ok(await p.isDisabled('#real'))
  // El archivo de prueba es sintético. Sólo se verifica el reproductor.
  await p.locator('#uploads input[type=file]').first().setInputFiles(fixture)
  const offset=p.locator('#uploads input[type=number]').first()
  await offset.fill('-1')
  assert.ok(await p.isDisabled('#real'))
  await offset.fill('1.12')
  assert.ok(await p.isEnabled('#real'))
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
  await p.click('#real');await ready()
  assert.equal(await p.textContent('#title'),'¿Cuál fue filmada?')
  assert.ok(await p.evaluate(()=>pair.some(arr=>arr[0] instanceof ImageBitmap)))
  await p.click('#left')
  await p.waitForSelector('#end:visible')
  assert.equal(await p.locator('tbody tr').count(),1)
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
  const json=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
  assert.equal(json.kind,'film')
  assert.match(json.id,/^[0-9a-f]{32}$/)
  assert.match(json.version,/^[0-9a-f]{64}$/)
  assert.equal(json.answers.length,1)
  for(const k of ['luma','contrast','chroma','change'])assert.ok(Number.isFinite(json.answers[0].delta[k]))
  assert.ok(await p.isVisible('#measures'))
  assert.ok(!JSON.stringify(json).includes('mp4'))
  assert.deepEqual(errors,[])
  console.log('8 pares, orden aleatorio, teclado, móvil, archivo local de prueba y registro sin nombres de archivo OK')
}finally{await b.close()}
