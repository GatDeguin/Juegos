import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {statSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'qa/torrente/20261226-RSI01'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},offline:true,acceptDownloads:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL('Torrente-Offline.html').href+'#qa')
 await p.click('#format')
 await p.selectOption('#kind','1')
 await p.selectOption('#section','10')
 await p.click('#content [data-action=confirm]')
 await p.click('#keys')
 await p.waitForSelector('body[data-mode=ride]',{state:'attached'})
 // Aim left for the gate, then cross back before the lip. The longer
 // flight puts the rock close to the landing on the left.
 await p.keyboard.down('ArrowLeft')
 await p.waitForTimeout(175)
 await p.keyboard.up('ArrowLeft')
 await p.waitForFunction(()=>torrente.state.s>=2093)
 await p.keyboard.down('ArrowRight')
 await p.waitForFunction(()=>torrente.state.u>=.4)
 await p.keyboard.up('ArrowRight')
 await p.waitForSelector('body[data-mode=result]',{state:'attached',timeout:25000})
 console.log(await p.locator('#content').textContent())
 const promise=p.waitForEvent('download',{timeout:30000})
 await p.click('#content [data-action=export]')
 const download=await promise
 const path=dir+'/Gran-Cascada.webm'
 await download.saveAs(path)
 await p.goto(pathToFileURL(path).href)
 await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
 const probe=await p.evaluate(async()=>{
  const v=document.querySelector('video')
  v.muted=true
  await v.play()
  while(!v.ended&&v.currentTime<3.6)await new Promise(resolve=>requestAnimationFrame(resolve))
  return {width:v.videoWidth,height:v.videoHeight,time:v.currentTime,withSound:v.webkitAudioDecodedByteCount>0}
 })
 console.log('Exportación desde Práctica',probe,statSync(path).size,errors)
 assert.ok(probe.width>0&&probe.height>0&&probe.time>=3)
 assert.deepEqual(errors,[])
}finally{await b.close()}
