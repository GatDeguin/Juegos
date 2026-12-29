// Probar los dos compilados con perfiles temporales en Chrome. El analizador
// se conecta en paralelo a la salida del juego. No usa micrófono.
import assert from 'node:assert/strict'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome'})
const site=resolve('docs'),url=pathToFileURL(resolve('Tiro-Libre-Offline.html')).href
try{
 for(const portable of [false,true]){
  const errors=[],p=await browser.newPage({viewport:{width:1000,height:640},offline:portable})
  p.setDefaultTimeout(100000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{
   if(m.text().includes('Audio de cancha')||m.type()==='error'&&/WebGL|shader/.test(m.text()))errors.push(m.text().slice(0,230))
  })
  if(!portable)await p.route('**/*',r=>{
   const u=new URL(r.request().url()),path=resolve(site,'.'+decodeURIComponent(u.pathname))
   if(u.hostname!=='localhost'||!path.startsWith(site+sep))return r.abort()
   return r.fulfill({path})
  })
  await p.addInitScript(old=>{
   if(!location.pathname.toLowerCase().includes('tiro-libre'))return
   const previous=old?{vol:0,music:0,weather:0,pitch:0,terrace:0}:{}
   localStorage.setItem('tiroLibreCfg',JSON.stringify({q:'baja',autoQ:false,...previous}))
   const connect=AudioNode.prototype.connect
   window.decoded=[]
   const decode=BaseAudioContext.prototype.decodeAudioData
   BaseAudioContext.prototype.decodeAudioData=async function(...args){
    const b=await decode.apply(this,args)
    window.decoded.push(b.duration);return b
   }
   document.addEventListener('click',e=>{if(e.target.id==='kbBtn')window.begin=performance.now()},true)
   AudioNode.prototype.connect=function(...args){
    if(args[0]===this.context.destination&&this instanceof GainNode){
     const a=this.context.createAnalyser(),x=new Float32Array(2048)
     a.fftSize=x.length
     connect.call(this,a)
     window.signal=()=>{
      a.getFloatTimeDomainData(x)
      const rms=Math.sqrt(x.reduce((v,n)=>v+n*n,0)/x.length)
      if(rms>.0001&&window.first===undefined)window.first=Math.round(performance.now()-window.begin)
      return {rms,first:window.first,state:this.context.state,gain:this.gain.value}
     }
     const id=setInterval(()=>{if(window.signal().first!==undefined)clearInterval(id)},16)
    }
    return connect.apply(this,args)
   }
  },portable)
  await p.goto(portable?url:'http://localhost/index.html#tiro-libre')
  if(!portable){await p.click('#tiro-libre');await p.waitForURL('**/tiro-libre.html')}
  const wait=fn=>p.waitForFunction(fn,null,{timeout:90000})
  await wait(()=>document.querySelector('#lightSel').dataset.sky&&document.querySelector('#kbBtn').onclick)
  assert.equal(await p.evaluate(()=>!!window.signal),false)
  await p.click('#kbBtn')
  await wait(()=>window.signal?.().rms>.0001&&document.body.classList.contains('canShoot'))
  await wait(()=>window.decoded.length===4)
  const snapshot=()=>p.evaluate(()=>window.signal())
  const initial=await snapshot()
  assert.ok(initial.gain>.79&&initial.state==='running')
  const durations=await p.evaluate(()=>window.decoded.map(n=>+n.toFixed(3)))
  assert.ok(durations.some(n=>Math.abs(n-43.2)<.05))
  console.log(portable?'Autónomo, silencio previo':'Biblioteca web, perfil nuevo',initial,durations)
  await p.click('#gearBtn')
  if(!portable){
   await p.locator('#music').focus()
   await p.keyboard.press('Home')
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.tiroLibreCfg).music),0)
   await p.keyboard.press('End')
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.tiroLibreCfg).music),1)
  }
  await p.click('#muteAudio')
  await wait(()=>window.signal().rms<.00001&&window.signal().gain<.00001)
  await p.keyboard.press('Escape')
  await p.click('#pauseBtn')
  await wait(()=>window.signal().state==='suspended')
  await p.click('#resumeBtn')
  await wait(()=>window.signal().state==='running')
  await p.waitForTimeout(500)
  assert.ok((await snapshot()).rms<.00001)
  await p.click('#pauseBtn')
  await p.click('#backHome')
  await p.click('#readyBtn')
  await p.click('#kbBtn')
  await wait(()=>window.signal().rms>.0001&&window.signal().gain>.79)
  await p.click('#gearBtn')
  await p.click('#muteAudio')
  await wait(()=>window.signal().rms<.00001)
  await p.click('#muteAudio')
  await wait(()=>window.signal().rms>.0001&&window.signal().gain>.79)
  assert.deepEqual(errors,[])
  console.log('Silencio, pausa, retorno, nueva partida y reactivación OK')
  await p.close()
 }
}finally{await browser.close()}
