import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {extname,resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {testCourts,testRallies} from './test-tenis.mjs'
import {testShortBalls} from './test-tenis-cortas.mjs'
import {testFreeKick} from './test-tiro-libre.mjs'
import {testGolf} from './test-golf.mjs'
import {testArcade} from './test-arcade.mjs'
import {checkGrip} from './test-tenis-grip.mjs'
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
async function setupCamera(p){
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
}
async function testGame([id,name,play,settings,open,activate]){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const snap=label=>p.screenshot({path:'qa/'+id+'-'+label+'.jpg',quality:90,timeout:18000})
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>{errors.push(e);console.error(id,e.stack?.slice(0,500))})
  p.on('console',m=>{if(m.type()==='error'&&!/favicon|404|XNNPACK/.test(m.text()))console.log(m.text().slice(0,210))})
  await setupCamera(p)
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
async function testMenu(){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const offline=!!process.env.OFFLINE
  const tennis=offline?'Tenis-Offline.html':'Tenis.html'
  const golf=offline?'Golf-Offline.html':'Golf.html'
  const fair=offline?'Feria-Nocturna-Offline.html':'Feria_Nocturna.html'
  const wings=offline?'Rasante-Offline.html':'Rasante.html'
  const additions=['Chuza.html',offline?'Ultima-Ronda-Offline.html':'Ultima-Ronda.html',offline?'Pique-Offline.html':'Pique.html','Tercer-Toque.html','Polvareda.html','Apogeo.html','Peralte.html',offline?'Torrente-Offline.html':'Torrente.html','Nacar.html','Riendas.html']
  const sword=offline?'Liza-Offline.html':'Liza.html'
  const surf=offline?'Brava-Offline.html':'Brava.html'
  const snow=offline?'FILO-Offline.html':'FILO.html'
  const foil=offline?'Esgrima-Offline.html':'esgrima.html'
  const football=offline?'Tiro-Libre-Offline.html':'tiro-libre.html'
  const bike=offline?'Desnivel-Offline.html':'Desnivel.html'
  const fail=reason=>{errors.push(reason);console.error('menú/deportes',String(reason).slice(0,260))}
  p.on('pageerror',fail)
  p.on('response',r=>{if(r.status()>=400)fail(r.status()+' '+r.url())})
  p.on('requestfailed',r=>fail(r.url().slice(0,180)+' '+r.failure()?.errorText))
  if(offline)await p.context().setOffline(true)
  await setupCamera(p)
  try{
    const menu=offline?pathToFileURL('Jugar.html').href:url+'index.html'
    await p.goto(menu)
    assert.deepEqual(await p.locator('nav a').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),[...games.map(g=>g[1]),tennis,football,golf,fair,foil,bike,snow,surf,wings,sword,...additions])
    assert.ok(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)))
    for(const [width,height] of [[390,844],[844,390],[1280,720]]){
      await p.setViewportSize({width,height})
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.screenshot({path:'qa/menu-'+width+'.jpg',fullPage:true,quality:91})
    }
    for(const [key,expected] of [['ArrowLeft',additions.at(-1)],['ArrowRight',games[0][1]],['ArrowDown',foil],['ArrowUp',games[0][1]],...additions.slice().reverse().map(name=>['ArrowLeft',name]),['ArrowLeft',sword],['ArrowLeft',wings],['ArrowLeft',surf],['ArrowLeft',snow],['ArrowLeft',bike],['ArrowLeft',foil],['ArrowLeft',fair],['ArrowLeft',golf]]){
      await p.keyboard.press(key)
      assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),expected)
    }
    if(!process.env.ONLY||process.env.ONLY==='li'){
      const checkCamera=process.env.LIZA_CAMERA
      if(checkCamera&&!fixture)await p.addInitScript(()=>{
        navigator.mediaDevices.getUserMedia=async()=>{
          const canvas=document.createElement('canvas')
          canvas.width=640;canvas.height=480
          const ctx=canvas.getContext('2d')
          const timer=setInterval(()=>ctx.fillRect(0,0,640,480),100)
          const stream=canvas.captureStream(10)
          stream.oninactive=()=>clearInterval(timer)
          return stream
        }
      })
      await p.locator('nav a[data-sword]').click()
      await p.waitForURL('**/'+sword)
      await p.waitForFunction(()=>window.LISTO,null,{timeout:60000})
      if(checkCamera){
        await p.click('[data-modo="maestro"]')
        await p.click('[data-mode="mano"]')
        await p.waitForFunction(()=>Cam.n>0||!document.querySelector('#serr').hidden,null,{timeout:100000})
        assert.equal(await p.isVisible('#serr'),false,await p.textContent('#serr'))
        assert.ok(await p.evaluate(()=>Cam.ready&&Cam.dots!==undefined))
        await p.click('#sback')
        assert.ok(await p.evaluate(()=>!document.querySelector('#vid').srcObject))
        console.log(sword,'inicio y cierre del seguimiento con cámara simulada OK')
      }
      await p.click('[data-modo="torneo"]')
      await p.click('[data-mode="mouse"]')
      await p.waitForSelector('#hud')
      await p.keyboard.press('Escape')
      await p.click('#quit')
      await p.click('#menu a.lnk')
      await p.waitForURL(menu)
      console.log(sword,'torneo con mouse y vuelta a la biblioteca OK')
      if(process.env.ONLY)return
    }
    if(!process.env.ONLY||['fe','es','arcade'].includes(process.env.ONLY)){
      await testArcade(p,{menu,fair,foil,fixture})
      if(process.env.ONLY)return
      await p.locator('nav a[href="'+golf+'"]').focus()
    }
    if(!process.env.ONLY||process.env.ONLY==='gf'){
      await testGolf(p,{menu,golf,fixture})
      if(process.env.ONLY)return
      await p.locator('nav a[href="'+golf+'"]').focus()
    }
    await p.keyboard.press('ArrowLeft')
    if(!process.env.ONLY||process.env.ONLY==='tl'){
      await p.keyboard.press('Enter')
      await p.waitForURL('**/'+football,{timeout:90000})
      await testFreeKick(p,fixture)
      if(process.env.ONLY)return
      await p.goto(menu)
      await p.locator('nav a[href="'+football+'"]').focus()
    }
    if(process.env.ONLY&&process.env.ONLY!=='te')return
    await p.keyboard.press('ArrowLeft')
    assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),tennis)
    await p.keyboard.press('Enter')
    await p.waitForURL('**/'+tennis,{timeout:90000})
    await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'),null,{timeout:90000})
    const choose=(k,v)=>p.click('[data-k="'+k+'"] [data-v="'+v+'"]')
    await choose('voice',0)
    await choose('replays',0)
    if(process.env.TENIS_CORTAS){await testShortBalls(p);return}
    if(process.env.TENIS_SIM){await testRallies(p);return}
    if(process.env.TENIS_QA)await testCourts(p,choose)
    for(const [mode,n] of [['single',1],['coop',2],['vs',2],['practice',1]]){
      await choose('mode',mode)
      if(mode==='vs'){await choose('hand0','right');await choose('hand1','left')}
      await p.click('#play')
      assert.deepEqual(await p.evaluate(()=>[__tenis.S.mode,__tenis.S.input,__tenis._t.humans.length,__tenis.prac?.tot||0]),[mode,'mouse',n,mode==='practice'?20:0])
      assert.equal(await p.isVisible('#split'),mode==='vs')
      assert.equal(await p.isVisible('#prac'),mode==='practice')
      assert.equal(await p.isVisible('#score'),mode!=='practice')
      if(mode==='single'){
        await p.keyboard.press('Space')
        await p.waitForFunction(()=>__tenis.S.toss&&__tenis.S.gt-__tenis.S.toss.t0>.18)
        const gap=await p.evaluate(()=>{
          const player=__tenis.S.toss.p, rig=player.rig
          const side=rig.hand==='right'?'R':'L', w=rig.A.bi['wrist.'+side]
          const palm=rig.A.grip[side].c.clone().sub(rig.A.B[w].h).applyQuaternion(rig.Wq[w])
            .add(rig.P[w]).applyMatrix4(rig.g.matrixWorld)
          return player.racket.localToWorld(new __tenis.THREE_V(0,-player.racket.userData.grip,0)).distanceTo(palm)
        })
        assert.ok(gap<.001,'Mango separado de la mano durante el saque')
        await p.keyboard.press('Space')
        await p.waitForFunction(()=>__tenis.S.phase==='rally')
        await p.keyboard.press('Escape')
        await p.click('#resume')
        assert.ok(await p.evaluate(()=>!__tenis.S.paused&&!__tenis.S.menu))
      }
      if(mode==='vs'){
        assert.ok(await p.evaluate(()=>{
          const [photo,left,right,hint]=['photoBtn','tag0','tag1','hint'].map(id=>document.getElementById(id).getBoundingClientRect())
          return photo.right<left.left&&left.right<innerWidth/2&&right.left>innerWidth/2&&hint.bottom<Math.min(left.top,right.top)
        }),'Se superponen los controles de pantalla dividida')
        await p.screenshot({path:'qa/te-versus.jpg',quality:91})
        console.log('te agarre en ambas manos',await p.evaluate(checkGrip))
      }
      await p.keyboard.press('Escape')
      await p.waitForSelector('#resume:visible')
    }
    console.log('te menú, saque, pausa, individual, dobles, versus y práctica OK')
    if(fixture){
      await choose('mode','single')
      await p.click('#camBtn')
      await p.waitForFunction(()=>document.querySelector('#camBtn').textContent==='Cámara activa'||!document.querySelector('#camBtn').disabled,null,{timeout:115000})
      assert.match(await p.innerText('#status'),/Cámara lista/)
      await p.click('#play')
      await p.waitForFunction(()=>__tenis.S.input==='camera'&&__tenis.S.phase==='calib')
      await p.waitForFunction(()=>__tenis._t.humans[0].sw0>0&&__tenis.S.phase==='serve',null,{timeout:90000})
      console.log('te cámara simulada, postura y calibración hasta el saque OK')
    }
  }finally{await p.close()}
}
try{
  try{await testMenu()}catch(e){
    console.error(String(e.stack).slice(0,640))
    errors.push(e)
  }
  for(const game of games)if(!process.env.ONLY||process.env.ONLY===game[0]){
    try{await testGame(game)}catch(e){console.error(game[0],String(e).slice(0,450));errors.push(e)}
  }
  assert.equal(errors.length,0)
  console.log('Pruebas completadas')
}finally{await browser.close();serve.close()}
