import assert from 'node:assert/strict'

export async function testFreeKick(p,fixture){
  const snap=key=>p.screenshot({path:'qa/tl-'+key+'.jpg',quality:92,timeout:90000})
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:90000})
  const errors=[]
  const gl=m=>{if(m.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(m.text()))errors.push(m.text().slice(0,300))}
  p.on('console',gl)
  await wait(()=>document.querySelector('#kbBtn').onclick&&document.querySelector('#gl canvas'))
  await snap('inicio')
  assert.equal(await p.evaluate(()=>document.querySelector('#vid').srcObject===null),true)
  // Never request access to a physical camera in the test suite.
  await p.evaluate(()=>{
    const media=navigator.mediaDevices
    window.restoreVideo=media.getUserMedia
    media.getUserMedia=async()=>{throw new DOMException('denegado','NotAllowedError')}
  })
  await p.click('#camBtn')
  await wait(()=>document.querySelector('#err').textContent.includes('teclado'))
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=window.restoreVideo})
  await p.click('#kbBtn')
  const shot=n=>wait(n=>document.querySelector('#shot').textContent.startsWith('Tiro '+n+' de '),n)
  await shot(1)
  await p.click('#gearBtn')
  await p.selectOption('#shotsSel','3')
  await p.selectOption('#dSel','facil')
  await p.keyboard.press('Escape')
  await p.keyboard.press('p')
  await p.waitForSelector('#pause.on')
  await p.click('#resumeBtn')
  await p.waitForSelector('#pause.on',{state:'hidden'})
  for(const [i,view] of ['tv','tercera','primera','cinematica','arquero','dron'].entries()){
    await p.keyboard.press(String(i+1))
    assert.equal(await p.inputValue('#cSel'),view)
  }
  await p.keyboard.press('v')
  assert.equal(await p.inputValue('#cSel'),'tv')
  await p.waitForTimeout(1500)
  for(let i=1;i<=3;i++){
    await shot(i)
    await p.keyboard.down('ArrowRight')
    await p.waitForTimeout(320)
    await p.keyboard.up('ArrowRight')
    await p.keyboard.press('q')
    await p.keyboard.down('Space')
    await wait(()=>parseInt(document.querySelector('#pwVal').textContent)>=50)
    if(i===1){assert.ok(await p.isVisible('#pwZone'));await snap('potencia')}
    await p.keyboard.up('Space')
    await wait(i=>document.querySelectorAll('#dots .g,#dots .m').length===i,i)
    if(i===1){await snap('remate');await p.keyboard.press('h')}
  }
  await p.waitForSelector('#end.on',{timeout:90000})
  assert.match(await p.innerText('#endSub'),/de 3$/)
  await snap('fin')
  await p.keyboard.press('Enter')
  await shot(1)
  assert.equal(await p.locator('#dots i').count(),3)
  console.log('tl teclado, permiso denegado, pausa, seis vistas, tres tiros y otra ronda OK')
  if(fixture){
    await p.click('#gearBtn')
    await p.click('#swBtn')
    await wait(()=>document.querySelector('#modeTag').textContent==='Cámara')
    await wait(()=>document.querySelector('#cHead.ok')||!document.querySelector('#calib.on'))
    await snap('calibracion')
    if(await p.isVisible('#calib.on'))await p.keyboard.press('Enter')
    await p.waitForSelector('#calib.on',{state:'hidden'})
    await p.evaluate(()=>{window.testStream=document.querySelector('#vid').srcObject})
    await p.click('#gearBtn')
    await p.click('#swBtn')
    assert.equal(await p.innerText('#modeTag'),'Teclado')
    assert.ok(await p.evaluate(()=>!document.querySelector('#vid').srcObject&&window.testStream.getTracks().every(t=>t.readyState==='ended')))
    console.log('tl cámara simulada, detección de postura y apagado al volver al teclado OK')
  }
  p.off('console',gl)
  assert.deepEqual(errors,[])
}
