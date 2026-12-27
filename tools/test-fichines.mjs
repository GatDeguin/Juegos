import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {biblioteca} from './fichines-privado.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const local=process.argv[2]!=='web',mode=local?'local':'web'
const out='qa/fichines-23/'+mode
if(!process.env.MEMORIA)fs.mkdirSync(out,{recursive:true})
const guardar=!process.env.MEMORIA
const serve=biblioteca()
if(!local)await new Promise(r=>serve.listen(0,'127.0.0.1',r))
const menu=local?pathToFileURL('Jugar.html').href:'http://127.0.0.1:'+serve.address().port+'/index.html'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const selectors=['[data-act=campaign]','[data-a=campaign]','[data-a=play]','#play','#kbBtn','#bKey','#cards button','#start','main button','#begin','main button','button','[data-modo]','#pant[data-id=menu] button','#menu.on button','#portada button','#p-portada.ve button','#ui .menu button','#startManual','#manual','#keys','#manual']
selectors.push('#rescate')
const files=Array.from(fs.readFileSync(local?'Jugar.html':'docs/index.html','utf8').matchAll(/href="([\w-]+\.html)"/g),m=>m[1])
assert.equal(new Set(files).size,files.length)
const results=[]
const compact={width:390,height:844}
if(!process.env.MEMORIA)fs.mkdirSync(out+'/vertical',{recursive:true})
import {createHash} from 'node:crypto'
import os from 'node:os'
const probe=await b.newPage()
const env=await probe.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2')
 const info=gl?.getExtension('WEBGL_debug_renderer_info')
 return {renderer:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),ua:navigator.userAgent}})
await probe.close()
if(guardar)fs.writeFileSync(out+'/equipo.json',JSON.stringify({...env,browser:b.version(),cpu:os.cpus()[0].model,ram:Math.round(os.totalmem()/1073741824),os:os.version(),node:process.version},null,2))
async function layout(page){
 return page.evaluate(()=>{
 const a=document.querySelector('a[data-fichines]:not(:where([hidden]))')
 const visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0
 const links=Array.from(document.querySelectorAll('a[data-fichines]')).filter(visible)
 const target=links.find(el=>{const {x,y,width,height}=el.getBoundingClientRect();return el.contains(document.elementFromPoint(x+width/2,y+height/2))})
 if(!a||!target)return {ok:false,links:links.length}
 const r=target.getBoundingClientRect()
 const clashes=[...document.querySelectorAll('button,input,select,[role=button]')].filter(e=>{
  const t=e.getBoundingClientRect()
  return visible(e)&&t.right>r.x+1&&t.left<r.right-1&&t.bottom>r.y+1&&t.top<r.bottom-1
 }).map(e=>e.id||e.innerText.slice(0,25))
 return {ok:r.x>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&!clashes.length,clashes,rect:[r.x,r.y,r.width,r.height].map(Math.round)}
 })
}
try{
 for(let i=0;i<files.length;i++){
 if(process.argv[3]&&!process.argv.slice(3).includes(String(i+1)))continue
 const p=await b.newPage({offline:local,reducedMotion:'reduce',viewport:{width:1280,height:720}})
 p.setDefaultTimeout(115000)
 const start=Date.now()
 const item={n:i+1,errors:[],date:new Date().toISOString()}
 results.push(item)
 p.on('pageerror',e=>item.errors.push(e.message.slice(0,140)))
 p.on('console',m=>{if(m.type()==='error')item.errors.push(m.text().slice(0,135))})
 p.on('response',r=>{if(r.status()>=400)item.errors.push([r.status(),r.url().slice(0,125)])})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(menu).origin)item.errors.push(r.url().slice(0,96))})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{console.error('Solicitud de cámara no esperada');throw Error('Cámara bloqueada en QA')}})
 try{
 await p.goto(menu)
 assert.deepEqual(await p.locator('nav a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),files)
 assert.equal(await p.getByRole('heading',{name:'FICHINES',exact:true,level:1}).count(),1)
 const link=p.locator('nav a').nth(i)
 item.game=await link.locator('h2').textContent()
 item.file=await link.getAttribute('href')
 item.id=await link.getAttribute('id')
 item.sha256=createHash('sha256').update(fs.readFileSync((local?'':'docs/')+item.file)).digest('hex')
 const enter=Date.now()
 await link.click()
 await p.waitForURL(new URL(item.file,menu).href)
 await p.waitForSelector((selectors[i]||'button')+':visible:enabled')
 if(item.id==='liza')await p.locator('#carga').waitFor({state:'hidden',timeout:150000})
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(180)
 item.title=await p.title()
 item.buttons=(await p.locator('button:visible:enabled').allInnerTexts()).slice(0,4).map(t=>t.replace(/\s+/g,' ').slice(0,48))
 assert.ok(item.title&&item.buttons.length)
 if(guardar)await p.screenshot({path:out+'/'+String(i+1).padStart(2,'0')+'.jpg',quality:81})
 item.ms=Date.now()-enter
 const back=p.locator('a[data-fichines]:visible').last()
 await back.waitFor({timeout:9000})
 item.desktop=await layout(p)
 item.cover=await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').slice(0,720))
 if(local){
  await p.setViewportSize(compact)
  await p.waitForTimeout(280)
  item.vertical=await layout(p)
  if(guardar)await p.screenshot({path:out+'/vertical/'+String(i+1).padStart(2,'0')+'.jpg',quality:77})
  await p.setViewportSize({width:1280,height:720})
  await p.waitForTimeout(280)
 }
 assert.ok((await back.getAttribute('aria-label')).includes('biblioteca de FICHINES'))
 if(local)await back.click({timeout:8500})
 else await back.press('Enter',{timeout:8500})
 await p.waitForURL(menu+'#'+item.id,{timeout:12000})
 assert.equal(await p.getAttribute('nav a.active','id',{timeout:5000}),item.id)
 assert.deepEqual(await p.locator('nav a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),files)
 item.returned=true
 }catch(e){
 item.errors.push(String(e).slice(0,260))
 try{item.text=(await p.locator('body').innerText({timeout:3000})).slice(0,140);if(guardar)await p.screenshot({path:out+'/'+(i+1)+'-error.jpg',timeout:7000})}catch{}
 }finally{await p.close()}
 item.seconds=+((Date.now()-start)/1000).toFixed(1)
 console.log(item.n,item.game,item.desktop?.ok,item.vertical?.ok,item.returned,item.errors.join().slice(0,120))
 if(guardar)fs.writeFileSync(out+'/'+item.n+'.json',JSON.stringify(item,null,2))
 if(guardar)fs.writeFileSync(out+(process.argv[3]?'/retest':'/pruebas')+'.json',JSON.stringify(results,null,2))
 }
}finally{await b.close();if(!local)serve.close()}
assert.ok(results.every(x=>x.returned&&x.desktop.ok&&(!local||x.vertical.ok)&&!x.errors.length))

