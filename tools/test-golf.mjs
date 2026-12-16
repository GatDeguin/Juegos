import assert from 'node:assert/strict'

export async function testGolf(p,{menu,golf,fixture}){
  p.setDefaultTimeout(120000)
  const snap=name=>p.screenshot({path:'qa/gf-'+name+'.jpg',quality:92})
  const wait=fn=>p.waitForFunction(fn,null,{timeout:120000})
  // La prueba no abre una webcam física.
  if(!fixture)await p.addInitScript(()=>{
    window.videoRequests=[]
    navigator.mediaDevices.getUserMedia=async options=>{
      window.videoRequests.push(options)
      if(!window.allowTestVideo)throw new DOMException('Sin permiso','NotAllowedError')
      const screen=document.createElement('canvas')
      screen.width=640;screen.height=480
      const ctx=screen.getContext('2d')
      setInterval(()=>ctx.fillRect(0,0,640,480),100)
      return screen.captureStream(10)
    }
  })
  const checkNoLibraryButton=async()=>{
    assert.equal(await p.locator('#library, a[href="index.html"], a[href="Jugar.html"]').count(),0)
    assert.equal(await p.getByText(/biblioteca/i).count(),0)
  }
  const back=async()=>{
    await checkNoLibraryButton()
    await p.goBack()
    await p.waitForURL(menu)
  }
  const open=async key=>{
    if(key)await p.keyboard.press('Enter')
    else await p.locator('nav a[href="'+golf+'"]').click()
    await p.waitForURL('**/'+golf)
    await p.waitForSelector('#loading',{state:'detached'})
    await p.waitForSelector('#bKey')
    await checkNoLibraryButton()
    if(!fixture)assert.equal(await p.evaluate(()=>videoRequests.length),0)
  }
  const name='Golf Serrano'
  assert.equal(await p.locator('nav a[href="'+golf+'"] h2').textContent(),name)
  await open(true)
  assert.equal(await p.title(),name+' · 3 hoyos')
  assert.equal(await p.textContent('#title h1'),name)
  assert.equal(await p.evaluate(()=>document.activeElement.id),'bKey')
  await snap('inicio')
  await p.setViewportSize({width:390,height:844})
  assert.ok(await p.evaluate(()=>['bCam','bKey'].every(id=>{
    const b=document.getElementById(id).getBoundingClientRect()
    return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight
  })))
  await snap('movil')
  await p.setViewportSize({width:1280,height:720})
  await p.keyboard.press('Enter')
  await p.waitForSelector('#title',{state:'detached'})
  await p.keyboard.press('Space')
  await wait(()=>GOLF.G.state==='address')
  assert.equal(await p.innerText('#hNum'),'1')
  const club=await p.innerText('#cName')
  await p.keyboard.press('ArrowDown')
  assert.notEqual(await p.innerText('#cName'),club)
  await p.keyboard.press('ArrowUp')
  assert.equal(await p.innerText('#cName'),club)
  const aim=await p.evaluate(()=>GOLF.G.aim)
  await p.keyboard.down('ArrowRight')
  await p.waitForFunction(a=>GOLF.G.aim!==a,aim)
  await p.keyboard.up('ArrowRight')
  await p.keyboard.press('3')
  assert.equal(await p.evaluate(()=>GOLF.director.camMode),'tv')
  await p.keyboard.press('1')
  await p.keyboard.press('h')
  assert.equal(await p.evaluate(()=>GOLF.G.hudOn),false)
  await p.keyboard.press('h')
  assert.equal(await p.evaluate(()=>GOLF.G.hudOn),true)
  await checkNoLibraryButton()
  await snap('salida')
  await p.keyboard.down('Space')
  await wait(()=>parseInt(document.querySelector('#mVal').textContent)>51)
  await p.keyboard.up('Space')
  await wait(()=>GOLF.G.strokes>0&&GOLF.G.sim?.carry>1)
  await snap('golpe')
  if(!fixture)assert.equal(await p.evaluate(()=>videoRequests.length),0)
  console.log('gf teclado, palo, puntería, vista y golpe OK')
  await back()
  if(process.env.GOLF_CAMERA||fixture){
    await open(false)
    if(!fixture)await p.evaluate(()=>{window.allowTestVideo=true})
    await p.click('#bCam')
    await wait(()=>GOLF.poseInfo()?.ok)
    if(!fixture){
      const requests=await p.evaluate(()=>videoRequests)
      assert.equal(requests.length,1)
      assert.equal(requests[0].audio,false)
    }
    await snap('camara')
    console.log('gf detector de postura con video simulado OK')
    await back()
    if(!fixture){
      const session=await p.context().newCDPSession(p)
      await session.send('Emulation.setTouchEmulationEnabled',{enabled:true})
      const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
      await p.setViewportSize({width:390,height:844})
      await open(false)
      await p.click('#bCam')
      await p.waitForSelector('#title',{state:'detached'})
      assert.equal(await p.evaluate(()=>videoRequests.length),1)
      await touch('touchStart',[{x:196,y:412}])
      await touch('touchEnd')
      await wait(()=>GOLF.G.state==='address')
      const start=await p.evaluate(()=>[GOLF.G.aim,GOLF.director.camMode])
      await p.click('[data-aim="-1"]')
      assert.ok(await p.evaluate(a=>GOLF.G.aim<a&&GOLF.G.aimKey===0,start[0]))
      await p.click('[data-club="1"]')
      assert.notEqual(await p.innerText('#cName'),club)
      await p.click('[data-view]')
      assert.notEqual(await p.evaluate(()=>GOLF.director.camMode),start[1])
      await checkNoLibraryButton()
      await snap('controles')
      await touch('touchStart',[{x:196,y:412}])
      await wait(()=>parseInt(document.querySelector('#mVal').textContent)>40)
      await touch('touchEnd')
      await wait(()=>GOLF.G.strokes>0&&GOLF.G.sim?.carry>1)
      await snap('movil-golpe')
      await back()
      await session.send('Emulation.setTouchEmulationEnabled',{enabled:false})
      await session.detach()
      await p.setViewportSize({width:1280,height:720})
      console.log('gf permiso denegado, controles en pantalla y golpe táctil OK')
    }
  }
}
