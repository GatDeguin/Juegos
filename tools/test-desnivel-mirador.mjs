import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const publicURL=process.argv[2]
const base=publicURL?new URL(publicURL):pathToFileURL(resolve('docs')+'/')
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(!publicURL)await page.context().setOffline(true)
  await page.goto(new URL('desnivel/mirador.html',base).href)
  const verify=async()=>{
    const images=await page.evaluate(async()=>Promise.all([...document.images].map(async img=>{
      await img.decode()
      return [img.naturalWidth,img.naturalHeight]
    })))
    assert.deepEqual(images,[[1280,720],[1280,720]])
  }
  const controls=page.locator('select')
  assert.equal(await controls.locator('option').count(),9)
  for(let i=0;i<9;i++){
    await controls.selectOption(''+i)
    await verify()
    assert.ok((await page.locator('#prev').getAttribute('src')).startsWith('mirador/antes-'))
    const latest=await page.locator('#main').getAttribute('src')
    assert.ok(latest.startsWith('mirador/ahora-'))
    await page.click('[data-v=prev]')
    assert.equal(await page.locator('#main').getAttribute('src'),await page.locator('#prev').getAttribute('src'))
    await page.click('[data-v=next]')
    assert.equal(await page.locator('#main').getAttribute('src'),latest)
    await page.click('[data-v=split]')
  }
  await page.setViewportSize({width:360,height:740})
  await page.locator('input').press('ArrowRight')
  assert.equal(await page.locator('input').inputValue(),'48.25')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360)
  await page.setViewportSize({width:1280,height:720})
  await page.click('.cta')
  await page.waitForSelector('#keyboard')
  await page.click('#keyboard')
  await page.click('#practice')
  await page.waitForSelector('#world:visible')
  await page.waitForTimeout(1500)
  assert.deepEqual(errors,[])
  console.log('9 pares, 18 imágenes, teclado, ancho móvil e inicio de práctica OK',page.url())
}finally{await browser.close()}
