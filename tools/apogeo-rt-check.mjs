// Compare actual exported PNGs on an identical simulation tick. Keep the
// packaged game unmodified and exercise the public controls and storage.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const [file='Apogeo.html',out='.work/apogeo/qa/rayos']=process.argv.slice(2)
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[],stats={}
const getPage=async(width,height,compact=false)=>{
 const p=await browser.newPage({viewport:{width,height},hasTouch:compact,isMobile:compact,offline:true,deviceScaleFactor:compact?2:1})
 p.setDefaultTimeout(39000)
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE/.test(m.text()))errors.push(m.text().slice(0,450))})
 return p
}
const settled=p=>p.locator('#world[aria-busy]').waitFor({state:'detached'})
const check=async(p,want)=>{
 await settled(p)
 assert.equal(await p.getAttribute('#ray','aria-pressed'),String(want))
}
const plan=async(p,quality,rt)=>{
 await p.click('#configure')
 await p.selectOption('#quality',quality)
 await p.selectOption('#rayTracing',rt)
 await p.check('#stable')
 await p.click('#options button:first-child')
}
const tour=async p=>{
 await p.click('#explore')
 await p.locator('#scenes').waitFor()
 await p.waitForTimeout(1800)
}
const url=pathToFileURL(file).href
try{
 const p=await getPage(1920,1080)
 // Only stop simulation time during paired captures. CSS, downloads,
 // input, WebGL and the production renderer still run normally.
 await p.addInitScript(()=>{
  const frame=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=callback=>frame(t=>callback(window.lockTime??t))
 })
 await p.goto(url)
 await plan(p,'auto','off')
 await p.reload()
 await p.click('#configure')
 assert.equal(await p.inputValue('#rayTracing'),'off')
 await p.click('#options button:first-child')
 await tour(p);await check(p,false)
 assert.ok(await p.isVisible('#ray'),'This comparison needs floating-point colour buffers')
 await p.keyboard.press('KeyT');await check(p,true)
 const capture=async n=>{
  const [dl]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('KeyC')])
  const path=out+'/'+n+'.png'
  await dl.saveAs(path)
  return readFileSync(path).toString('base64')
 }
 const photoPair=async n=>{
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(t=>{window.lockTime=t;resolve()})))
  await p.waitForTimeout(140)
  const first=await capture(n+'-on')
  await p.click('#ray');await check(p,false)
  const second=await capture(n+'-off')
  await p.keyboard.press('KeyT');await check(p,true)
  const again=await capture(n+'-check')
  const metrics=await p.evaluate(async args=>{
   const buf=document.createElement('canvas')
   const load=async bytes=>{
    const i=new Image();i.src='data:image/png;base64,'+bytes
    await i.decode()
    buf.width=i.width;buf.height=i.height
    const ctx=buf.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(i,0,0)
    return ctx.getImageData(0,0,i.width,i.height).data
   }
   const [a,b,c]=await Promise.all(args.map(load))
   const pixels=a.length/4
   let changed=0,noise=0,peak=0
   for(let i=0;i<a.length;i+=4){
    const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    changed+=Number(diff>=8)
    noise+=Number(Math.max(Math.abs(a[i]-c[i]),Math.abs(a[i+1]-c[i+1]),Math.abs(a[i+2]-c[i+2]))>=8)
    peak=Math.max(peak,diff)
   }
   return {width:buf.width,height:buf.height,pixels,changed,noise,peak}
  },[first,second,again])
  stats[n]=metrics
  console.log(n,metrics)
  assert.ok(metrics.changed>500&&metrics.changed>10*metrics.noise)
  await p.evaluate(()=>delete window.lockTime)
 }
 await photoPair('aurora')
 await p.keyboard.press('Digit6');await settled(p);await p.waitForTimeout(1200)
 await photoPair('eclipse')
 await p.keyboard.press('Digit5');await settled(p);await p.waitForTimeout(1650)
 await photoPair('mar')
 await p.click('#homeBtn')
 await plan(p,'auto','on')
 await p.click('#startManual')
 await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('Avanzá'))
 await check(p,true)
 const r=await p.locator('#target').boundingBox()
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down()
 await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('Rearmá'))
 await p.mouse.up();await p.waitForTimeout(1700)
 await photoPair('tablero')
 await p.keyboard.press('Escape')
 await p.getByText('Salir',{exact:true}).click()
 await plan(p,'eco','auto');await tour(p);await check(p,false)
 await p.keyboard.press('Digit6')
 await p.click('#ray');await check(p,true)
 await p.waitForTimeout(400)
 await p.click('#homeBtn')
 await plan(p,'high','auto');await tour(p);await check(p,true)
 await p.keyboard.press('Digit6');await settled(p);await p.waitForTimeout(1400)
 await p.screenshot({path:out+'/alta.jpg',quality:96})
 await p.close()
 console.log('Calidad, tecla T, botón y persistencia OK')
 const touch=await getPage(390,844,true)
 await touch.goto(url)
 await touch.tap('#explore')
 await touch.locator('#scenes').waitFor()
 await touch.waitForTimeout(1200);await check(touch,false)
 await touch.tap('#scenes button:nth-child(6)');await settled(touch);await touch.waitForTimeout(950)
 await touch.screenshot({path:out+'/tactil.jpg',quality:94})
 await touch.tap('#ray');await check(touch,true)
 await touch.waitForTimeout(1100)
 await touch.screenshot({path:out+'/tactil-rt.jpg',quality:94})
 await touch.tap('#scenes button:nth-child(5)');await settled(touch);await touch.waitForTimeout(2000)
 await touch.screenshot({path:out+'/tactil-mar.jpg',quality:94})
 await touch.tap('#homeBtn');await touch.tap('#startManual')
 await touch.waitForFunction(()=>document.querySelector('#task').textContent.includes('Avanzá'))
 await check(touch,false)
 await touch.close()
 console.log('Dispositivo táctil simulado OK')
 const low=await getPage(1120,700)
 await low.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype
  const get=proto.getExtension
  proto.getExtension=function(n){return n==='EXT_color_buffer_float'?null:get.call(this,n)}
 })
 await low.goto(url)
 await plan(low,'auto','on');await tour(low)
 assert.ok(!await low.isVisible('#ray'))
 await low.keyboard.press('KeyT')
 assert.match(await low.textContent('#toast'),/no disponible/)
 for(const n of [6,5,3]){
  await low.keyboard.press('Digit'+n);await settled(low);await low.waitForTimeout(1800)
  await low.screenshot({path:out+'/sin-extension-'+n+'.jpg',quality:92})
 }
 await low.close()
 console.log('Ruta sin EXT_color_buffer_float OK')
 assert.deepEqual(errors,[])
}finally{
 writeFileSync(out+'/diferencias.json',JSON.stringify({stats,errors},null,2))
 await browser.close()
}
