import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=process.env.ESTUDIO_OUT||'qa/polvareda'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({
  channel:process.env.CHANNEL||'chrome',
  args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']
})
try{
  for(const file of ['docs/index.html','Jugar.html']){
    const tag=file==='Jugar.html'?'disco':'web'
    const page=await browser.newPage({viewport:{width:960,height:540},offline:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(90000)
    const menu=pathToFileURL(file).href
    const shot=name=>page.screenshot({path:out+'/'+tag+'-polvareda-'+name+'.jpg',quality:92})
    await page.goto(menu)
    await page.locator('nav #polvareda').focus()
    await page.keyboard.press('?')
    await page.locator('#playShot').evaluate(el=>el.decode())
    await shot('guia')
    await page.click('#launchGuide')
    await page.waitForURL('**/Polvareda.html')
    await page.locator('#carga').waitFor({state:'detached'})
    const back=page.locator('a.library')
    const cam=page.locator('[data-a=webcam]')
    for(const [width,height] of [[390,844],[960,540]]){
      await page.setViewportSize({width,height})
      await back.waitFor()
      const a=await back.boundingBox(),b=await cam.boundingBox()
      assert.ok(a.y>=b.y+b.height && a.y+a.height<=height,'Biblioteca y webcam deben quedar separadas')
      await shot('menu-'+width)
    }
    await cam.click()
    await page.waitForFunction(()=>APP.B.activo && APP.B.uR>0)
    await page.click('[data-a=saltarcal]')
    await back.waitFor()
    assert.ok(await page.evaluate(()=>!APP.B.activo && !APP.B.st && !APP.B.w))
    await page.click('[data-v=circuito]')
    assert.equal(await page.locator('[data-a=pista]').count(),3)
    await page.click('[data-a=correr][data-v=carrera]')
    await page.waitForSelector('body[data-p=juego]')
    assert.ok(await back.isHidden())
    const start=await page.evaluate(()=>APP.J.yo.m.s)
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction(s=>APP.J.fase==='corre'&&APP.J.yo.m.s>s+8,start)
    await page.keyboard.up('ArrowUp')
    await shot('carrera')
    await page.keyboard.press('Escape')
    await page.click('[data-a=salir]')
    await back.click()
    await page.waitForURL(menu+'#polvareda')
    assert.equal(await page.getAttribute('nav a.active','id'),'polvareda')
    assert.deepEqual(errors,[])
    await page.close()
    console.log(file,'Polvareda, guía, portada, cámara simulada, carrera, pausa y regreso OK')
  }
}finally{await browser.close()}
