import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'

const folder='qa/desnivel/audio/'
fs.mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const capture=HTMLCanvasElement.prototype.captureStream
    window.streams=[]
    HTMLCanvasElement.prototype.captureStream=function(...args){
      const stream=capture.apply(this,args)
      streams.push(stream)
      return stream
    }
    navigator.mediaDevices.getUserMedia=()=>{throw Error('Se pidió acceso a cámara o micrófono')}
  })
  const target=process.argv[2]||'docs/Desnivel.html'
  if(!target.startsWith('https://'))await p.context().setOffline(true)
  await p.goto((target.startsWith('https://')?target:pathToFileURL(target).href)+'#qa')
  const click=id=>p.click('#'+id)
  await click('keyboard')
  await click('practice')
  await p.evaluate(()=>__dh.simulate(r=>({turn:0,go:1,brake:0,jump:r.s>733&&r.s<734}),794))
  await click('replay')
  assert.equal(await p.textContent('#sound'),'Sonido · Sí')
  await p.keyboard.press('m')
  assert.equal(await p.textContent('#sound'),'Sonido · No')
  await click('sound')
  assert.equal(await p.textContent('#sound'),'Sonido · Sí')
  await click('clip')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#swap:enabled')
  const [clip]=await Promise.all([p.waitForEvent('download',{timeout:30000}),click('clip')])
  const name=folder+'Salto.'+clip.suggestedFilename().split('.').at(-1)
  await clip.saveAs(name)
  const tracks=await p.evaluate(()=>streams.map(stream=>[stream.getAudioTracks().length,stream.getVideoTracks().length,stream.active]))
  assert.deepEqual(tracks,[[1,1,false],[1,1,false]])
  const video=await browser.newPage()
  await video.goto(pathToFileURL(name).href)
  const meta=await video.evaluate(async()=>{
    const v=document.querySelector('video')
    v.muted=true
    await v.play()
    await new Promise(resolve=>v.ontimeupdate=()=>{if(v.currentTime>.5)resolve()})
    return {duration:v.duration,audioBytes:v.webkitAudioDecodedByteCount,width:v.videoWidth,height:v.videoHeight}
  })
  console.log(name,meta)
  assert.ok(meta.duration>7.3&&meta.duration<8.8&&meta.audioBytes>0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
