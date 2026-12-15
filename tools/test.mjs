import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {extname,resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(resolve(process.env.GAMES_DEPS||'node_modules','playwright'))
const site=resolve('docs')
const serve=createServer((req,res)=>{
  const p=resolve(site,'.'+new URL(req.url,'http://localhost').pathname)
  if(!p.startsWith(site+sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
  const types={'.wasm':'application/wasm','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}
  res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream')
  fs.createReadStream(p).pipe(res)
})
await new Promise(r=>serve.listen(0,'127.0.0.1',r))
const url=process.env.TEST_URL||'http://127.0.0.1:'+serve.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const games=[
  ['pu','Pulso.html','[data-act=campaign]','[data-act=options]','[data-act=webcam]','[data-act=link]'],
  ['ve','VectorZero-Webcam.html','[data-a=campaign]','[data-a=settings]','[data-a=station]','[data-a=cam-on]'],
  ['vu','Vuelo-Salvaje-Webcam.html','[data-a=play]','[data-a=settings]','[data-a=webcam]','[data-a=camOn]']
]
const errors=[]
fs.mkdirSync('qa',{recursive:true})
const fixture=process.env.CAM_FIXTURE
async function testGame([id,name,play,settings,open,activate]){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const snap=label=>p.screenshot({path:'qa/'+id+'-'+label+'.jpg',quality:90,timeout:18000})
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>{errors.push(e);console.error(id,e.stack?.slice(0,500))})
  p.on('console',m=>{if(m.type()==='error'&&!/favicon|404|XNNPACK/.test(m.text()))console.log(m.text().slice(0,210))})
  if(fixture)await p.addInitScript(src=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const img=new Image();img.src=src;await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=960;canvas.height=540
      const ctx=canvas.getContext('2d')
      const draw=()=>ctx.drawImage(img,0,0,960,540)
      draw();setInterval(draw,60)
      return canvas.captureStream(16)
    }
  },'data:image/png;base64,'+fs.readFileSync(fixture).toString('base64'))
  const dest=(process.env.OFFLINE?pathToFileURL(name).href:url+name)+'#qa'
  try{
    await p.goto(dest,{timeout:90000})
    await p.waitForSelector(play)
    await p.locator(settings).first().click()
    await p.locator('[data-a=studio],[data-act=studio]').first().click()
    await p.locator('[data-opt=voice]').focus()
    await p.keyboard.press('ArrowLeft')
    const vol=await p.locator('[data-opt=voice]').inputValue()
    assert.ok(+vol<.92)
    await p.click('[data-job=zero]');await p.click('[data-job=cancel]')
    assert.equal(await p.locator('[data-opt=voice]').inputValue(),vol)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Escape')
    await p.locator(play).first().click()
    await p.waitForSelector('#cinema:visible')
    await p.waitForFunction(()=>storyTest.story.cut?.level>0,null,{timeout:6500})
    await snap('intro')
    await p.keyboard.press('Escape')
    const before=await p.evaluate(()=>storyTest.story.cut.elapsed)
    await p.waitForTimeout(360)
    assert.equal(await p.evaluate(()=>storyTest.story.cut.elapsed),before)
    await p.click('#holdFilm')
    await p.waitForFunction(()=>storyTest.story.cut?.paused===false)
    await p.reload()
    await p.locator(id==='ve'?'[data-a=resumeCP]':play).first().click()
    await p.waitForSelector('#cinema:visible')
    assert.equal(await p.evaluate(()=>storyTest.story.cut.index),0)
    await p.waitForFunction(()=>!storyTest.story.active,null,{timeout:40000})
    assert(await p.evaluate(()=>storyTest.story.progress.seen[0]))
    await p.waitForTimeout(1880)
    if(id==='pu')await p.keyboard.press('KeyJ')
    if(id==='ve'){
      const box=await p.locator('#hud').boundingBox()
      const pt=await p.evaluate(()=>storyTest.game.e.actors.find(a=>a.age>=0&&a.k<20)?.pos)
      assert(pt)
      await p.mouse.click(box.x+box.width*pt.x,box.y+box.height*pt.y)
      assert(await p.evaluate(()=>storyTest.game.stats.shots>0))
    }
    if(id==='vu'){
      const target=await p.evaluate(()=>qa.world.coords(qa.world.current[0]))
      await p.mouse.click(target.x,target.y)
      assert(await p.evaluate(()=>qa.u.game.fired>0))
    }
    await snap('accion')
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>window.qa?.u.page==='pause'||window.pulso?.screen==='pause'||window.storyTest.page==='paused')
    await p.reload()
    await p.locator(id==='ve'?'[data-a=resumeCP]':play).first().click()
    assert(!await p.evaluate(()=>storyTest.story.active))
    await p.reload()
    await p.locator(settings).first().click()
    await p.locator('[data-a=studio],[data-act=studio]').first().click()
    await p.click('[data-job=zero]');await p.click('[data-job=erase]')
    await p.waitForSelector(play)
    assert.equal(await p.evaluate(()=>Object.keys(storyTest.story.progress.seen).length),0)
    assert.equal(await p.evaluate(()=>storyTest.story.options.voice),Number(vol))
    console.log(id,'historia, audio, pausa, reanudación, controles y reinicio OK')
    if(fixture){
      await p.locator(open).first().click()
      await p.locator(activate).first().click()
      await p.waitForFunction(()=>{
        const t=storyTest.story.cam.tracker
        return t?.face&&t.body&&t.hands.every(h=>h.active&&h.pose?.flex.length===15)&&t.points.every(a=>a.length===21)
      },null,{timeout:115000})
      await p.evaluate(()=>{storyTest.story.progress.seen[0]=true;storyTest.start(0)})
      await p.waitForFunction(()=>storyTest.story.stage.gloves?.every(g=>g.root.visible))
      await p.waitForTimeout(1900)
      await snap('manos')
      console.log(id,'dos manos de 21 puntos, cara, cuerpo y guantes OK')
    }
  }finally{await p.close()}
}
try{
  if(!process.env.OFFLINE){
    const menu=await browser.newPage()
    await menu.goto(url+'index.html')
    assert.equal(await menu.locator('nav a').count(),3)
    await menu.keyboard.press('ArrowRight');await menu.keyboard.press('ArrowRight')
    assert.equal(await menu.evaluate(()=>document.activeElement.getAttribute('href')),games[1][1])
    await menu.close()
  }
  for(const game of games)if(!process.env.ONLY||process.env.ONLY===game[0]){
    try{await testGame(game)}catch(e){console.error(game[0],String(e).slice(0,450));errors.push(e)}
  }
  assert.equal(errors.length,0)
  console.log('Pruebas completadas')
}finally{await browser.close();serve.close()}
