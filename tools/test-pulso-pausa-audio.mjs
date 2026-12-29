// Actual game and mixer, isolated profile. Chrome headless keeps tabs visible,
// so exercise visibilitychange explicitly and measure on the audio clock.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:960,height:540},offline:true})
  p.setDefaultTimeout(75000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara')}
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
      window.lastLine=this
      return play.apply(this,args)
    }
    window.nThemes=0
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop&&this.buffer?.duration>20)nThemes++
      return start.apply(this,args)
    }
    const decode=BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData=async function(bytes,...args){
      if(new DataView(bytes).getUint32(0)===0x4f676753){ // OggS
        if(location.search==='?codec=disabled')throw new Error('Ogg no disponible')
        await new Promise(ready=>{window.releaseTheme=ready})
      }
      return decode.call(this,bytes,...args)
    }
  })
  await p.goto(pathToFileURL(process.argv[2]||'docs/Pulso.html').href+'#qa')
  await p.waitForFunction(()=>window.storyTest&&window.pulso)
  const click=act=>p.locator('[data-act="'+act+'"]:visible').first().click()
  const hide=hidden=>p.evaluate(h=>{
    if(h)Object.defineProperty(document,'hidden',{value:true,configurable:true})
    else delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await hide(true);await hide(false)
  assert.equal(await p.evaluate(()=>!!storyTest.story.foley.ctx),false)
  await click('options')
  await p.waitForFunction(()=>storyTest.story.foley.ctx?.state==='running'&&!!window.releaseTheme)
  const check=async(label,sound,bus='master')=>{
    const [gain,volume,rms,paused]=await p.evaluate(async bus=>{
      const m=storyTest.story.foley.club.m
      const a=m.ctx.createAnalyser(),d=new Float32Array(4096)
      a.fftSize=d.length
      m[bus].connect(a)
      const time=m.ctx.currentTime
      const abort=performance.now()+5000
      // The gong can ring for 1.90 s plus the second strike at +0.278 s.
      while(m.ctx.currentTime-time<(m.mode==='pause'?2.35:.45)){
        if(performance.now()>abort)throw Error('Reloj de audio detenido')
        await new Promise(ok=>setTimeout(ok,50))
      }
      a.getFloatTimeDomainData(d)
      m[bus].disconnect(a)
      return [m.master.gain.value,pulso.profile.volume,Math.sqrt(d.reduce((sum,x)=>sum+x*x,0)/d.length),m.mode==='pause'&&!document.hidden]
    },bus)
    if(bus==='master')assert.ok(Math.abs(gain-(sound||paused?volume:0))<.001,label+' ganancia '+gain)
    assert.ok(sound?rms>.0001:rms<.00001,label+' RMS '+rms)
  }
  await check('sin partitura durante la carga',false,'score')
  await p.evaluate(()=>releaseTheme())
  await p.waitForFunction(()=>nThemes===1)
  await check('tema del club',true,'music')
  await click('audio')
  await p.locator('[data-act=volume]').focus()
  await p.keyboard.press('ArrowLeft')
  const master=await p.evaluate(()=>pulso.profile.volume)
  await hide(true);await check('ajustes ocultos',false)
  await hide(false);await check('ajustes visibles',true)
  await click('options');await click('studio')
  await p.locator('[data-job=listen]').click()
  await p.waitForFunction(()=>window.lastLine?.currentTime>0)
  await hide(true)
  assert.equal(await p.evaluate(()=>lastLine.paused&&!lastLine.ended),true)
  await hide(false);await p.keyboard.press('Escape');await click('home')
  await click('mute');await hide(true);await hide(false);await check('silencio',false)
  await click('mute');await click('campaign')
  await p.waitForFunction(()=>storyTest.story.active&&!lastLine.paused&&lastLine.currentTime>0)
  await hide(true);await check('capítulo oculto',false)
  await hide(false);await check('capítulo aún en pausa',false)
  assert.equal(await p.evaluate(()=>storyTest.story.cut.paused&&lastLine.paused),true)
  await p.keyboard.press('Escape');await check('capítulo reanudado',true)
  assert.ok(await p.evaluate(()=>!storyTest.story.cut.paused&&!lastLine.paused))
  await p.keyboard.press('Escape');await check('pausa de escena',false)
  await p.keyboard.press('s')
  await p.waitForFunction(()=>!storyTest.story.active&&pulso.fight?.state==='fight')
  await check('omitir en pausa',true)
  await hide(true);await hide(false);await check('pelea en pausa',false)
  await click('resume');await check('pelea reanudada',true)
  await p.keyboard.press('Escape');await click('home');await click('training')
  await click('bagMenu');await click('bag')
  await p.waitForFunction(()=>pulso.fight?.bag?.frame>8)
  await hide(true);await hide(false);await check('bolsa en pausa',false)
  await click('resume');await check('bolsa reanudada',true)
  assert.deepEqual(await p.evaluate(()=>[pulso.profile.volume,nThemes]),[master,1])
  await p.goto(p.url().split('#')[0]+'?codec=disabled#qa')
  await p.waitForFunction(()=>window.storyTest&&window.pulso)
  await click('options')
  assert.equal(await p.evaluate(()=>storyTest.story.foley.club.m.theme.ready),false)
  await check('partitura alternativa sin Ogg',true,'score')
  assert.equal(await p.evaluate(()=>nThemes),0)
  assert.deepEqual(errors,[])
  console.log('OK · pausa, visibilidad, volumen, voces, combate y gimnasio')
}finally{await browser.close()}
