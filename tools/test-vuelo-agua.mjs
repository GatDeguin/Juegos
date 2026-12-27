import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540},offline:true})
 p.setDefaultTimeout(25000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,150))})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,150))}})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new Error('Sin webcam'))})
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Vuelo-Salvaje-Webcam.html')).href+'#qa')
 await p.waitForFunction(()=>window.qa&&window.storyTest)
 const shot=(label)=>process.argv[3]?p.screenshot({path:resolve(process.argv[3],label+'.jpg')}):Promise.resolve()
 await p.click('[data-a="help"]')
 await p.click('[data-a="practice"]')
 await p.waitForFunction(()=>qa.u.game.stage==='live')
 assert.match(await p.innerText('#hint'),/estrellas.*aves/i)
 await shot('vu-aprender')
 // Perfil temporal de Chrome. Elegimos la ronda sin tocar el avance del jugador.
 await p.evaluate(()=>{
   for(let i=0;i<40;i++)storyTest.story.progress.seen[i]=true
   storyTest.start(16)
 })
 await p.waitForFunction(()=>qa.u.game.stage==='live')
 const hud=await p.evaluate(()=>({total:document.getElementById('hits').closest('.stat').innerText,scene:qa.world.biome,kind:qa.u.game.cfg.kind,region:qa.world.surface.uniforms.region.value.toArray(),cover:qa.world.surface.uniforms.cover.value.toArray()}))
 console.log(hud)
 assert.match(hud.total,/aciertos\s+totales/i)
 assert.equal(hud.kind,'bird')
 await p.mouse.click(192,240)
 await p.waitForFunction(()=>qa.u.game.missed>=1)
 const sample=()=>p.evaluate(()=>qa.world.surface.uniforms.waterHit.value.toArray())
 await shot('vu-bosque')
 assert.equal((await sample())[3],0)
 const x=.5+(hud.region[0]-.5)/hud.cover[0],y=.5+(.5-hud.region[1])/hud.cover[1]
 console.log({x,y})
 await p.mouse.click(x*960,y*540)
 await p.waitForFunction(()=>qa.world.surface.uniforms.waterHit.value.w===1)
 const wet=await sample()
 console.log('Impacto sobre el agua',wet)
 await p.waitForFunction(()=>qa.world.surface.uniforms.waterHit.value.z>.22)
 await shot('vu-rio')
 assert.ok(Math.abs(wet[0]-hud.region[0])<.009&&Math.abs(wet[1]-hud.region[1])<.009)
 await p.setViewportSize({width:390,height:844})
 await p.waitForFunction(()=>qa.world.surface.uniforms.cover.value.x<.5)
 const fits=await p.evaluate(()=>[...document.querySelectorAll('.hud .stats,.hud button,.timer')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}))
 await shot('vu-mobile')
 assert.ok(fits)
 assert.deepEqual(errors,[])
 console.log('OK')
}finally{await browser.close()}
