// Check the player-facing link without QA hooks, cookies, webcam or an account.
// Local comparison uses the same URL with a route fulfilled from this build.
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const live=process.argv.includes('--public')
const current=process.argv.includes('--require-current')
const out=path.join(process.env.RASANTE_FRAMES||'qa/rasante/link',live?'publicado':'local')
const url='https://gatdeguin.github.io/Juegos/Rasante.html'
const offline='docs/Rasante.html'
const sha=data=>createHash('sha256').update(data).digest('hex')
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=d3d11']})
const p=await b.newPage({viewport:{width:1152,height:648},permissions:[],serviceWorkers:'block',acceptDownloads:false})
const data={url,mode:live?'Enlace público de GitHub Pages':'Intercepción local para control previo a la publicación',date:new Date().toISOString(),requests:[],errors:[],denied:[],browser:b.version(),staged:sha(fs.readFileSync(offline))}
p.on('pageerror',e=>data.errors.push(e.message.slice(0,200)))
p.setDefaultTimeout(25000)
const shot=k=>p.screenshot({path:path.join(out,k+'.png'),animations:'disabled'})
const txt=async()=>p.locator('main').innerText({timeout:3000}).catch(()=>'')
const click=k=>p.locator('[data-do="'+k+'"]').first().click()
try{
 await p.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url())
  if(u.protocol==='data:'||u.protocol==='blob:')return route.continue()
  if(req.method()!=='GET'||u.origin!==new URL(url).origin||!u.pathname.startsWith('/Juegos/')||req.postData()){
   data.denied.push([req.method(),u.hostname,u.pathname]);return route.abort()
  }
  data.requests.push(u.pathname)
  if(live)return route.continue()
  const f=path.resolve('docs',decodeURIComponent(u.pathname.substring(8))||'index.html')
  if(!f.startsWith(path.resolve('docs')+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404})
  return route.fulfill({path:f})
 })
 const initial=Date.now()
 const res=await p.goto(url,{timeout:40000,waitUntil:'domcontentloaded'})
 data.status=res.status()
 data.hash=sha(await res.body())
 data.same=data.hash===data.staged
 if(!live||current)assert(data.same,'La página todavía no entrega la compilación prevista')
 await p.evaluate(()=>document.fonts.ready)
 data.title=await p.title()
 data.home=await txt();data.load=Date.now()-initial
 console.log(data.mode,data.status,data.title,data.hash,data.home.slice(0,230))
 if(current){
  assert.match(data.home,/cruzá sin chocar/i)
  assert.match(data.home,/webcam opcional/i)
  data.back=await p.locator('a[data-fichines]').first().getAttribute('href')
  assert(/index\.html#rasante$/.test(data.back))
 }
 await shot('inicio')
 assert.match(data.title+' '+data.home,/rasante/i)
 assert.ok(await p.locator('[data-do=ice]').count(),'No hay acceso directo a Ojo de Hielo')
 await click('ice')
 await click('keys')
 await p.waitForSelector('.ready',{state:'attached',timeout:60000})
 data.ready=Date.now()-initial
 await shot('preparado')
 await p.keyboard.press('Space')
 const actions=await p.evaluate(async()=>{
  const t0=performance.now(),moves=[],held={}
  const input=(code,on,t)=>{
   if(!!held[code]===!!on)return
   held[code]=on
   document.body.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
   moves.push([t,code,on])
  }
  while(!document.querySelector('[data-do=openChute],.finish')&&performance.now()-t0<37000){
   const str=document.querySelector('#clock')?.textContent||''
   const t=Number(str.replace(',','.').split(':').at(-1))
   if(t>0){
    input('ArrowRight',t>=3.87&&t<4.75,t)
    input('ArrowLeft',t>=6.59&&t<7.42,t)
    input('ArrowUp',t>=9.34&&t<9.53,t)
   }
   await new Promise(requestAnimationFrame)
  }
  return moves
 })
 data.controls=actions
 await shot('meta')
 if(await p.locator('[data-do=openChute]').count()){
  data.pull=await txt()
  await click('openChute')
 }
 await p.waitForSelector('.finish',{state:'attached'})
 data.result=await txt()
 await shot('resultado')
 data.again=await p.locator('[data-do=restart]').count()>0
 assert.ok(data.result.length>20&&data.again)
 await click('restart')
 await p.waitForSelector('.ready,.flight',{state:'attached'})
 data.ok=data.errors.length===0&&data.denied.length===0
 if(current)assert(data.ok)
 console.log('Fin y reintento',data.ok,data.same?'misma copia':'versión diferente',data.result.slice(0,172))
}catch(e){
 data.failure=e.message.slice(0,520);data.page=await txt();await shot('incidente').catch(()=>{})
 console.log('No finalizó',data.failure,data.page.slice(-300))
 process.exitCode=1
}finally{
 fs.writeFileSync(path.join(out,'acceso.json'),JSON.stringify(data,null,2))
 await b.close()
}
