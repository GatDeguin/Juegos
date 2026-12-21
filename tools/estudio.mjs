import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY="1"
const [dir,mode,ids,src=dir]=process.argv.slice(2)
if(!dir||!['bench','clips','publico'].includes(mode))throw Error('Uso: node tools/estudio.mjs destino bench|clips|publico pu,ve carpeta-o-URL')
const web=mode==='publico'
const urls={"pu":"Pulso","ve":"VectorZero-Webcam","vu":"Vuelo-Salvaje-Webcam","te":"Tenis","tl":"tiro-libre","gf":"Golf","fe":"Feria_Nocturna","es":"esgrima","de":"Desnivel","br":"Brava","fi":"FILO","ra":"Rasante"}
const clips=mode==='clips'
const titles={pu:'Pulso',ve:'VectorZero-Webcam',vu:'Vuelo-Salvaje-Webcam',te:'Tenis-Offline',tl:'Tiro-Libre-Offline',gf:'Golf-Offline',fe:'Feria-Nocturna-Offline',es:'Esgrima-Offline',fi:'FILO-Offline',br:'Brava-Offline',de:'Desnivel-Offline',ra:'Rasante-Offline'}
const b=await chromium.launch({channel:'chrome'}),viewport={width:1280,height:720}
let bad=false
for(const id of (ids?ids.split(','):Object.keys(titles))){
 const dest=dir+'/'+id
 fs.mkdirSync(dest,{recursive:true})
 const errors=[]
 for(let n=1;n<=(mode==='bench'?3:1);n++){
 const p=await b.newPage({viewport,offline:!web,...(clips?{recordVideo:{dir:dest,size:viewport}}:{})})
 p.setDefaultTimeout(105000)
 p.on('pageerror',e=>errors.push(String(e).slice(0,200)))
 p.on('console',m=>{if(m.type()==='error'&&/SHADER|GL_INVALID|linkProgram/.test(m.text()))errors.push(m.text().slice(0,150))})
 const click=s=>p.locator(s).first().click(),wait=t=>p.waitForTimeout(t),key=k=>p.keyboard.press(k),shot=f=>p.screenshot({path:dest+'/'+f+'.jpg',quality:93})
 try{
 const t=Date.now()
 await p.goto((web?new URL(urls[id]+'.html',src).href:pathToFileURL(path.resolve(src,titles[id]+'.html')).href)+(id==='ra'?'?qa=1':'#qa'),{timeout:115000})
 const load=Date.now()-t
 if(clips){await wait(860);await shot('menu')}
 if(['pu','ve','vu'].includes(id)){
  await p.waitForFunction(()=>!!window.storyTest)
  if(id==='vu')await p.waitForFunction(()=>!!window.qa?.world)
  await p.evaluate(()=>{storyTest.story.progress.seen[0]=true;storyTest.start(0)})
 }else if(id==='te'){await click('#play')}
 else if(id==='tl'){await click('#kbBtn');await p.waitForFunction(()=>document.querySelector('#shot').textContent.startsWith('Tiro'))}
 else if(id==='gf'){await click('#bKey');await p.waitForSelector('#title',{state:'detached'});await key('Space');await p.waitForFunction(()=>GOLF.G.state==='address')}
 else if(id==='fe'){await p.locator('#cards .card').nth(3).click();await p.waitForSelector('#hud.on')}
 else if(id==='es'){await p.check('[name=mode][value=mouse]');await click('#start');await p.waitForSelector('#hud.on')}
 else if(id==='fi'){for(const k of ['begin','next','ready','manual'])await click('#'+k)}
 else if(id==='br'||id==='de'){await click('#keyboard');await click('#start')}
 else if(id==='ra'){await click('[data-do=keys]');await wait(510);await key('Space')}
 if(process.env.ESTUDIO_WARM)await wait(Number(process.env.ESTUDIO_WARM))
 await wait(['fi','es','br','de'].includes(id)?3600:2100)
 if(clips){await shot('vista')}
 const start=Date.now()
 if(mode==='bench')await p.evaluate(()=>{
 window.muestra=new Promise(resolve=>{
 let a=[],start,last
 function step(t){if(last)a.push(t-last);else start=t;last=t
 if(t-start<20000)return requestAnimationFrame(step)
 const gl=[...document.querySelectorAll('canvas')].map(c=>c.getContext('webgl2')||c.getContext('webgl')).find(Boolean)
 const gpu=gl?.getExtension('WEBGL_debug_renderer_info'), hw=gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL)
 resolve({hw,size:gl&&[gl.drawingBufferWidth,gl.drawingBufferHeight],a:a.map(x=>+x.toFixed(2)),ms:t-start,mem:performance.memory?.usedJSHeapSize})
 }
 requestAnimationFrame(step)
 })
 })
 await p.mouse.move(655,328)
 if(id==='pu'){await key('j');await wait(280);await key('k')}
 if(id==='ve'||id==='vu'||id==='fe'||id==='es'){
 let xy=[660,318]
 if(id==='ve')xy=await p.evaluate(()=>{const a=storyTest.game.e.actors.find(a=>a.age>=0&&a.k<20)?.pos,b=document.querySelector('#hud').getBoundingClientRect();return a?[b.x+b.width*a.x,b.y+b.height*a.y]:[660,318]})
 if(id==='vu')xy=await p.evaluate(()=>{const m=qa.world,t=m.current[0],a=t&&m.coords(t);return a?[a.x,a.y]:[660,318]})
 await p.mouse.move(...xy);await p.mouse.down();if(id==='es')await key('Space');await wait(210);await p.mouse.up()
 }
 if(['te','gf','tl'].includes(id)){await p.keyboard.down('Space');await wait(610);await p.keyboard.up('Space')}
 if(['fi','br','ra','de'].includes(id)){await p.keyboard.down('ArrowLeft');await wait(390);await p.keyboard.up('ArrowLeft');await p.keyboard.down('ArrowRight');await wait(510);await p.keyboard.up('ArrowRight')}
 if(clips||web){await wait(155);await shot('accion');await wait(1580);await shot('fin');await wait(1000)}
 if(mode==='bench'){
 const result=await p.evaluate(()=>window.muestra)
 const {a,ms}=result,o=a.slice().sort((x,y)=>x-y),q=n=>o[Math.floor((o.length-1)*n)]
 const metrics={fps:+(a.length*1000/ms).toFixed(2),p50:q(.5),p95:q(.95),p99:q(.99),max:o.at(-1),slow:a.filter(x=>x>25).length}
 fs.writeFileSync(dest+'/bench'+n+'.json',JSON.stringify({id,load,chrome:b.version(),...metrics,...result,errors}))
 console.log(id,n,metrics.fps,metrics.p95,metrics.max)
 }
 if(errors.length)throw Error(errors[0])
 if(clips||web)console.log(id,'OK',Date.now()-start)
 }catch(e){bad=true;console.error(id,String(e).slice(0,300));await shot('error').catch(()=>{});break}
 finally{await p.close();if(clips){const f=await p.video().path();fs.renameSync(f,dest+'/escena.webm')}}
 }
}
await b.close()
if(bad)process.exitCode=1
