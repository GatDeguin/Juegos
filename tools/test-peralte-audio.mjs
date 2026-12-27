import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const output=process.env.ESTUDIO_OUT||'qa/peralte/audio'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  const bundle=buildSync({entryPoints:['src/peralte/audio.js'],bundle:true,write:false,
    loader:{'.wav':'binary'},format:'iife',globalName:'Mixer'}).outputFiles[0].text
  await page.addScriptTag({content:bundle})
  const data=await page.evaluate(async()=>{
    const rate=24000,c=new OfflineAudioContext(2,rate*9,rate)
    const native=window.AudioContext
    window.AudioContext=function(){return c}
    const mix=new Mixer.Audio()
    mix.start()
    window.AudioContext=native
    await mix.ready
    if(!mix.front)throw Error('Falta el sonido de la tabla')
    const jobs=[],sole={}
    for(let i=1;i<180;i++){
      const t=i/20
      jobs.push(c.suspend(t).then(()=>{
        const v=12+10*Math.min(1,t/3),s=384+22*t,steer=Math.sin(t*1.7)
        const r={v,s,steer,launch:t,tuck:+(t>1&&t<3.4),brake:+(t>4.3&&t<5.1),slide:t>4.45&&t<5?.72:0,
          edge:t>=6.2&&t<6.55,shake:i===112?.8:0}
        if(i===36)mix.cue('pass',1,.7)
        if(i===112)mix.cue('crash',.9,-1)
        if(i===124)mix.cue('edge',.6,1)
        if(i===136||i===152)mix.toggle()
        mix.update(t>8.35?null:r)
        if(i===10)sole.push=mix.sole.gain.value
        if(i===60)sole.idle=mix.sole.gain.value
        if(i===94)sole.brake=mix.sole.gain.value
        if(i===115)sole.released=mix.sole.gain.value
        return c.resume()
      }))
    }
    const rendered=await c.startRendering();await Promise.all(jobs)
    const l=rendered.getChannelData(0),r=rendered.getChannelData(1)
    const pcm=new Int16Array(l.length*2)
    let peak=0,energy=0,stereo=0,muted=0,end=0
    for(let i=0;i<l.length;i++){
      const level=Math.max(Math.abs(l[i]),Math.abs(r[i]))
      peak=Math.max(peak,level)
      energy+=l[i]**2+r[i]**2;stereo+=(l[i]-r[i])**2
      if(i>rate*7.15&&i<rate*7.5)muted=Math.max(muted,level)
      if(i>rate*8.9)end=Math.max(end,level)
      pcm[i*2]=32767*l[i];pcm[i*2+1]=32767*r[i]
    }
    const bytes=new Uint8Array(pcm.buffer)
    let out=''
    for(let i=0;i<bytes.length;i+=16000)out+=String.fromCharCode(...bytes.subarray(i,i+16000))
    return {peak,rms:Math.sqrt(energy/pcm.length),stereo:Math.sqrt(stereo/l.length),muted,end,sole,raw:btoa(out)}
  })
  const {raw,...summary}=data
  console.log(summary)
  const pcm=Buffer.from(raw,'base64'),wav=Buffer.alloc(44)
  wav.write('RIFF');wav.writeUInt32LE(pcm.length+36,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(24000,24);wav.writeUInt32LE(96000,28);wav.writeUInt16LE(4,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length,40)
  writeFileSync(output+'/mezcla.wav',Buffer.concat([wav,pcm]))
  writeFileSync(output+'/mezcla.json',JSON.stringify(summary,null,2))
  assert.ok(data.peak<.98&&data.rms>.012&&data.stereo>.006)
  assert.ok(data.muted<.0001&&data.end<.0001)
  assert.ok(data.sole.push>.05&&data.sole.brake>.09&&data.sole.idle<.0001&&data.sole.released<.0001)
  await page.goto(pathToFileURL('docs/Peralte.html').href)
  await page.click('#configure')
  await page.locator('#volume').fill('45')
  await page.click('#apply')
  await page.reload()
  await page.click('#configure')
  assert.equal(await page.inputValue('#volume'),'45')
  await page.click('#apply')
  await page.click('#audio')
  assert.equal(await page.getAttribute('#audio','aria-label'),'Activar sonido')
  await page.click('#audio')
  assert.equal(await page.getAttribute('#audio','aria-label'),'Silenciar')
  assert.deepEqual(errors,[])
  console.log('Volumen, pausa, silencio, dos canales y muestra de ruedas OK')
}finally{await browser.close()}

