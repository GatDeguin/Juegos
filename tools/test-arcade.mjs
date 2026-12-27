import assert from 'node:assert/strict'
import {testFencingMotion} from './test-esgrima.mjs'

export async function testArcade(p,{menu,fair,foil,fixture}){
  p.setDefaultTimeout(150000)
  const camera=fixture||process.env.ARCADE_CAMERA
  const snap=name=>p.screenshot({path:'qa/'+name+'.jpg',quality:90})
  const wait=condition=>p.waitForFunction(condition,null,{timeout:150000})
  if(!fixture)await p.addInitScript(({fair,foil})=>{
    if(![fair,foil].some(f=>location.pathname.endsWith('/'+f)))return
    window.testStreams=[]
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('Se solicitó audio')
      const canvas=document.createElement('canvas')
      canvas.width=640;canvas.height=480
      const ctx=canvas.getContext('2d')
      setInterval(()=>ctx.fillRect(0,0,640,480),100)
      const stream=canvas.captureStream(10)
      testStreams.push(stream)
      return stream
    }
  },{fair,foil})
  const open=async file=>{
    await p.locator('nav a[href="'+file+'"]').focus()
    await p.keyboard.press('Enter')
    await p.waitForURL('**/'+file)
    await p.waitForSelector('#menu:visible')
    if(!fixture)assert.equal(await p.evaluate(()=>testStreams.length),0)
    assert.ok(await p.evaluate(()=>performance.getEntriesByType('resource').every(r=>!/^https?:/.test(r.name)||new URL(r.name).origin===location.origin)))
  }
  const back=async()=>{
    await p.goBack()
    await p.waitForURL(menu)
  }
  if(!process.env.ONLY||['fe','arcade'].includes(process.env.ONLY)){
    await open(fair)
    await wait(()=>window.__live&&document.getElementById('menu').classList.contains('on'))
    await p.evaluate(()=>document.fonts.ready)
    assert.equal(await p.locator('#cards button').count(),8)
    await wait(()=>Number(getComputedStyle(document.querySelector('#loading')).opacity)===0)
    await snap('fe-menu')
    for(const [width,height] of [[390,844],[960,540]]){
      await p.setViewportSize({width,height})
      assert.ok(await p.evaluate(()=>document.getElementById('menu').scrollWidth<=innerWidth))
      if(width===390)await snap('fe-movil')
    }
    for(const i of [3,0,1,2,4,5,6,7]){
      const card=p.locator('#cards .card').nth(i)
      const title=await card.locator('b').innerText()
      await card.click()
      await p.waitForSelector('#hud.on:not(.preparando)')
      assert.equal(await p.innerText('#htitle'),title)
      if(i===3){
        const left=await p.innerText('#hleft')
        await p.waitForTimeout(1170)
        await p.mouse.move(480,254)
        await p.mouse.down()
        await p.waitForFunction(n=>+document.querySelector('#hleft').textContent<n,+left)
        await p.mouse.up()
        await snap('fe-patitos')
        await p.click('#hmenu')
      }else{
        if([0,1,5,7].includes(i)){
          await p.waitForSelector('#hud.on:not(.preparando)')
          assert.match(await p.innerText('#hhelp'),/Mantené.*soltá/)
          const left=await p.innerText('#hleft')
          await p.mouse.move(480,270);await p.mouse.down();await p.waitForTimeout(180)
          assert.equal(await p.innerText('#hleft'),left)
          await p.mouse.up()
          await p.waitForTimeout(90)
          assert.equal(await p.innerText('#hleft'),left)
        }
        await p.keyboard.press('Escape')
      }
      await p.waitForSelector('#menu.on')
    }
    console.log('fe ocho casetas, corcho y menú OK')
    if(camera){
      await p.click('#camb')
      await wait(()=>document.getElementById('pip').classList.contains('on')||!document.getElementById('camb').disabled)
      assert.equal(await p.innerText('#camb'),'Desactivar cámara')
      await p.click('#camb')
      if(!fixture)assert.ok(await p.evaluate(()=>testStreams.length===1&&!testStreams[0].active))
      console.log('fe seguimiento de la mano con video simulado OK')
    }
    await back()
    await p.setViewportSize({width:1280,height:720})
  }
  if(!process.env.ONLY||['es','arcade'].includes(process.env.ONLY)){
    await open(foil)
    await p.waitForSelector('#start:enabled')
    await snap('es-menu')
    await p.setViewportSize({width:900,height:540})
    await p.check('[name=mode][value=mouse]')
    await p.check('[name=difficulty][value="0"]')
    await p.check('[name=target][value="10"]')
    await p.click('#start')
    await p.waitForSelector('#hud.on')
    await wait(()=>document.querySelector('#clock').textContent!=='3:00')
    await p.mouse.move(470,225)
    await p.mouse.down()
    await p.keyboard.press('Space')
    await p.mouse.up()
    await snap('es-combate')
    await p.keyboard.press('Escape')
    await p.waitForSelector('#menu:not(.hide)')
    assert.ok(await p.isChecked('[name=target][value="10"]'))
    console.log('es configuración, asalto, estocada y menú OK')
    if(camera){
      await p.check('[name=mode][value=camera]')
      await p.click('#start')
      await wait(()=>/Buscando cuerpo|Quieto|Asegurate|No se pudo/.test(document.getElementById('calstat').textContent)||document.querySelector('#pip.on'))
      assert.doesNotMatch(await p.innerText('#calstat'),/No se pudo/)
      if(await p.isVisible('#calcancel'))await p.click('#calcancel')
      await p.waitForSelector('#hud.on')
      await p.keyboard.press('Escape')
      if(!fixture)assert.ok(await p.evaluate(()=>testStreams.length===1&&!testStreams[0].active))
      console.log('es calibración con video simulado y salida de cámara OK')
    }
    const game=p.url()
    await back()
    await testFencingMotion(p,game)
    await back()
    await p.setViewportSize({width:1280,height:720})
  }
}
