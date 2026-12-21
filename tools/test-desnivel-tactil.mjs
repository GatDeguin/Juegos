import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
 await p.tap('#keyboard');await p.tap('#start')
 await p.waitForFunction(()=>__dh.count===0)
 const touch=await p.context().newCDPSession(p)
 const point=async (key,id)=>{
  const q=await p.locator('[data-key="'+key+'"]').boundingBox()
  return {x:q.x+q.width/2,y:q.y+q.height/2,id}
 }
 const dispatch=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
 const gas=await point('w',0),right=await point('d',1)
 await dispatch('touchStart',gas)
 await p.waitForFunction(()=>__dh.r.tuck>.8)
 await dispatch('touchStart',gas,right)
 await p.waitForFunction(()=>__dh.r.steer>.6)
 assert.ok(await p.evaluate(()=>__dh.r.tuck>.8))
 await dispatch('touchEnd')
 await p.tap('[data-key=" "]')
 await p.waitForFunction(()=>__dh.r.air)
 await p.tap('#swap')
 assert.equal(await p.evaluate(()=>__dh.view),'chase')
 await p.tap('#pause')
 const t=await p.evaluate(()=>__dh.r.t)
 await p.waitForTimeout(300)
 assert.equal(await p.evaluate(()=>__dh.r.t),t)
 await p.tap('#resume')
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(450)
 const swap=await p.locator('#swap').boundingBox()
 assert.ok(swap.y>=0&&swap.x>=0&&swap.x+swap.width<=390,JSON.stringify(swap))
 await p.tap('#swap')
 assert.equal(await p.evaluate(()=>__dh.view),'pov')
 await p.screenshot({path:'qa/desnivel/rsi/final/tactil.jpg'})
 console.log('Multitáctil, salto, dos vistas, pausa y rotación OK')
 await p.tap('#pause')
 const progress=await p.evaluate(()=>{
   const c=document.createElement('canvas')
   const draw=()=>c.getContext('2d').fillRect(0,0,300,150)
   window.feed=setInterval(draw,50)
   navigator.mediaDevices.getUserMedia=async()=>c.captureStream(20)
   return __dh.r.s
 })
 await p.tap('#activate')
 await p.waitForFunction(()=>__dh.camera?.active)
 await p.evaluate(()=>{
   window.track=__dh.camera.video.srcObject.getVideoTracks()[0]
   track.dispatchEvent(new Event('ended'))
   clearInterval(window.feed)
 })
 await p.waitForFunction(()=>__dh.page==='error')
 assert.deepEqual(await p.evaluate(()=>[window.track.readyState,__dh.camera]),['ended',null])
 await p.tap('#manual')
 assert.equal(await p.evaluate(()=>__dh.r.s),progress)
 console.log('Desconexión simulada y continuación sin perder distancia OK')
}finally{await b.close()}
