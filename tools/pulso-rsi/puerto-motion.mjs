// Record only the game's WebGL canvas, without the desktop, camera or audio.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const folder=process.env.VIDEO_QA||'qa/pulso-puerto'
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [label,file] of [['antes',folder+'/antes.html'],['actual','docs/Pulso.html']]){
  if(label==='antes'&&process.argv.includes('--current'))continue
  const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240))})
  const act=name=>p.locator('[data-act="'+name+'"]:visible').first().click()
  await p.goto(pathToFileURL(file).href+'#qa')
  await p.waitForFunction(()=>!!window.pulso)
  await act('training');await act('bagMenu');await act('bag')
  await p.waitForFunction(()=>pulso.fight?.bag?.frame>12)
  for(const [name,camera] of [['saco',2],['lateral',0],['ring',2]]){
    if(name==='ring'){
      await act('pause');await act('home')
      await p.evaluate(()=>storyTest.practice())
      await p.waitForFunction(()=>pulso.fight?.state==='fight')
      await p.evaluate(()=>{const f=pulso.fight;f.opts.fixedMove=0;f.rng=7331;f.ready(60)})
    }
    await p.evaluate(n=>storyTest.story.options.pov=n,camera)
    await p.waitForTimeout(1450)
    const clip=folder+'/'+label+'-'+name+'.webm'
    await p.evaluate(()=>{
      const canvas=pulso.view.renderer.domElement
      const stream=canvas.captureStream(24)
      const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3400000})
      const parts=[]
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      rec.onstop=()=>{
        const url=URL.createObjectURL(new Blob(parts,{type:'video/webm'}))
        const a=document.createElement('a')
        a.download='toma.webm';a.href=url;a.click()
        setTimeout(()=>URL.revokeObjectURL(url),4000)
        stream.getTracks().forEach(t=>t.stop())
      }
      window.finishShot=()=>rec.stop()
      // Wait for a real encoded packet before performing any strokes.
      return new Promise(resolve=>{
        rec.addEventListener('dataavailable',()=>resolve(true),{once:true})
        rec.start(320)
      })
    })
    for(const key of ['j','k','n','m','j','k']){
      await p.keyboard.down(key)
      await p.waitForTimeout(84)
      await p.keyboard.up(key)
      await p.waitForTimeout(600)
    }
    await p.waitForTimeout(750)
    const capture=p.waitForEvent('download')
    await p.evaluate(()=>window.finishShot())
    const download=await capture
    await download.saveAs(clip)
    console.log(clip,await p.evaluate(()=>pulso.fight?.stats?.landed))
    assert.deepEqual(errors,[])
  }
  await p.close()
 }
 const html=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Pulso · Puerto Sur</title>
 <style>
 *{box-sizing:border-box}body{background:#080f1c;color:#f2f5ff;font:16px system-ui;margin:0 auto;max-width:1600px;padding:3vw}
 h1{font:italic 900 clamp(36px,6vw,84px) system-ui;margin:0;letter-spacing:-.06em}h2{margin:34px 0 12px}
 h1 span,figcaption{color:#ffbd37}section{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
 figure{margin:0}video{display:block;width:100%;border-radius:6px;}figcaption{padding:6px 0;font-weight:bold}
 button{background:#ffbe28;color:#15202c;padding:10px 16px;margin:10px 8px 0 0;font:bold 15px system-ui;border:0;border-radius:4px;cursor:pointer}
 p{color:#b7c9dd}@media(max-width:780px){section{grid-template-columns:1fr}}
 </style><h1>PULSO <span>/ PUERTO SUR</span></h1>
 <p>Comparación del juego en ejecución en Chrome. Las tomas registran el lienzo 3D sin interfaz ni audio. Mismas teclas en sesiones separadas. El instante del impacto puede variar.</p>
 ${[['saco','01 · Bolsa en primera persona'],['lateral','02 · Cámara lateral'],['ring','03 · Combate']].map(([file,title])=>
   '<article><h2>'+title+'</h2><section>'+['antes','actual'].map((s,i)=>'<figure><video controls playsinline muted preload="auto" src="'+s+'-'+file+'.webm"></video><figcaption>'+(i?'Puerto Sur':'Versión anterior')+'</figcaption></figure>').join('')+'</section><button>Reproducir ambas</button><button>A media velocidad</button></article>').join('')}
 <script>
 document.querySelectorAll('article').forEach(a=>a.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
   document.querySelectorAll('video').forEach(v=>v.pause())
   a.querySelectorAll('video').forEach(v=>{v.currentTime=0;v.playbackRate=i?.5:1;v.play()})
 }))
 </script></html>`
 writeFileSync(folder+'/comparar.html',html)
 const tab=await browser.newPage()
 await tab.goto(pathToFileURL(folder+'/comparar.html').href)
 await tab.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.readyState>=2&&v.videoWidth>0))
 for(const row of await tab.locator('article').all()){
   await row.locator('button').first().click()
   await tab.waitForTimeout(570)
   await tab.waitForFunction(el=>[...el.querySelectorAll('video')].every(clip=>clip.currentTime>.2),await row.elementHandle())
 }
 const timings=await tab.evaluate(async()=>{
    const videos=[...document.querySelectorAll('video')]
    for(const v of videos){v.playbackRate=3;v.currentTime=0}
    await Promise.all(videos.map(v=>v.play()))
    await Promise.all(videos.map(v=>v.ended?Promise.resolve():new Promise(r=>v.addEventListener('ended',r,{once:true}))))
    return videos.map(v=>[v.getAttribute('src'),v.duration,v.getVideoPlaybackQuality().totalVideoFrames])
 })
 console.log(timings)
 assert.ok(timings.every(v=>v[1]>=4&&v[2]>40))
}finally{await browser.close()}
