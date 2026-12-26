import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'

// Exercise the production graph at a fixed seed. No microphone or output device.
const script=buildSync({entryPoints:['src/torrente/audio.js'],bundle:true,write:false,
  loader:{'.wav':'binary'},globalName:'TorrenteMix',format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())})
 await page.addScriptTag({content:script})
 const result=await page.evaluate(async()=>{
  let seed=421
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const rate=48000,ctx=new OfflineAudioContext(2,rate*13,rate)
  window.AudioContext=function(){return ctx}
  const mix=TorrenteMix.soundscape()
  mix.open()
  await mix.ready
  mix.run(true)
  const tasks=[]
  for(let n=1;n<260;n++){
   tasks.push(ctx.suspend(n/20).then(()=>{
    const t=n/20
    // First four seconds isolate the paddle and rubber impact layers.
    if(n===4||n===26)mix.effect('stroke',n===4?-.72:.72,1)
    if(n===46)mix.effect('rock',-.81,.9)
    if(n===64)mix.effect('bank',.81,1)
    if(n===136)mix.effect('land',0,1)
    if(n===167)mix.effect('stroke',-.68,1.2)
    if(n===193)mix.set(false)
    if(n===212)mix.set(true)
    if(n===235)mix.run(false)
    if(n>=80)mix.frame({
     s:t<5.4?38:t<6.8?2134:t<8?2170:550,
     air:t>=5.4&&t<6.8?{t:t-5.4}:null,
     speed:25,u:0,vel:0,turn:0,impact:Math.max(0,1-Math.abs(t-6.8)*2),force:1,braking:0,t
    })
    return ctx.resume()
   }))
  }
  const rendered=await ctx.startRendering()
  await Promise.all(tasks)
  const data=[rendered.getChannelData(0),rendered.getChannelData(1)]
  const rms=(a,b)=>data.map(d=>{
   let total=0
   for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)total+=d[i]*d[i]
   return Math.sqrt(total/((b-a)*rate))
  })
  let peak=0
  for(const channel of data)for(const v of channel)peak=Math.max(peak,Math.abs(v))
  return {peak,left:rms(.28,.94),right:rms(1.38,2.04),rock:rms(2.3,2.8),bank:rms(3.2,3.7),
    sideFall:rms(4.38,5.26),air:rms(6.01,6.6),landing:rms(6.8,7.24),cave:rms(8.42,9.35),
    mute:rms(10.1,10.56),resumed:rms(11.1,11.68),pause:rms(12.3,12.96)}
 })
 console.log(JSON.stringify(result,null,2))
 assert.deepEqual(errors,[])
 assert.ok(result.peak>.12&&result.peak<.99)
 for(const k of ['left','rock'])assert.ok(result[k][0]>2*result[k][1],k)
 for(const k of ['right','bank'])assert.ok(result[k][1]>2*result[k][0],k)
 assert.ok(result.sideFall[1]>1.15*result.sideFall[0])
 assert.ok(Math.min(...result.landing)>Math.max(...result.air)*1.35)
 assert.ok(Math.max(...result.mute,...result.pause)<.0001)
 assert.ok(Math.min(...result.cave,...result.resumed)>.012)
}finally{await browser.close()}
