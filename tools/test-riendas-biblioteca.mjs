import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const output='qa/crecida/contraste/biblioteca'
fs.mkdirSync(output,{recursive:true})
const errors=[]
try{
  for(const [id,path] of [['web','docs/index.html'],['local','Jugar.html']]){
    const page=await b.newPage({viewport:{width:1280,height:720},offline:true})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url())})
    await page.addInitScript(()=>{
      window.requests=0
      navigator.mediaDevices.getUserMedia=async opts=>{
        if(opts.audio!==false)throw Error('Se solicitó micrófono')
        requests++
        throw new DOMException('Simulado','NotAllowedError')
      }
    })
    const menu=pathToFileURL(path).href
    await page.goto(menu);await page.waitForSelector('#riendas')
    assert.equal(await page.locator('#riendas').count(),1)
    assert.equal(await page.getAttribute('#riendas','href'),'Riendas.html')
    assert.equal(await page.evaluate(()=>requests),0)
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(700)
    await page.keyboard.type('23')
    assert.equal(await page.textContent('nav a.active h2'),'Riendas')
    assert.match(await page.textContent('#camHint'),/necesaria/)
    await page.keyboard.press('?')
    assert.equal(await page.textContent('#gameName'),'Riendas')
    assert.match(await page.locator('body').innerText(),/practicar sin reloj/)
    assert.equal(await page.textContent('#count'),'23 / 23')
    await page.evaluate(()=>document.querySelector('#playShot').decode())
    await page.screenshot({path:output+'/'+id+'-guia.jpg',quality:92})
    await page.click('#launchGuide')
    await page.waitForURL('**/Riendas.html')
    await page.waitForSelector('#start:enabled')
    assert.equal(await page.evaluate(()=>requests),0)
    assert.equal(await page.getAttribute('#sound','aria-pressed'),'true')
    await page.click('#start');await page.waitForSelector('body[data-view=error]',{state:'attached'})
    assert.equal(await page.evaluate(()=>requests),1)
    await page.click('.library');await page.waitForURL(menu+'#riendas')
    assert.equal(await page.textContent('nav a.active h2'),'Riendas')
    await page.keyboard.press('Enter');await page.waitForURL('**/Riendas.html')
    await page.waitForSelector('#start:enabled')
    await page.click('#botiquin')
    assert.equal(await page.getAttribute('#botiquin','aria-pressed'),'true')
    assert.equal(await page.evaluate(()=>requests),0)
    await page.click('.library');await page.waitForURL(menu+'#riendas')
    await page.setViewportSize({width:844,height:390})
    await page.click('#themeBtn');await page.click('[data-skin=orbit]')
    await page.waitForTimeout(510)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1))
    await page.screenshot({path:output+'/'+id+'-orbita.jpg',quality:92})
    await page.close()
    console.log('Entrada 23, guía, sonido, webcam y retorno OK',path)
  }
  assert.deepEqual(errors,[])
}finally{await b.close()}
