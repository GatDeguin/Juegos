// Prueba los dos caminos de render y la recreación de los destinos HDR.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {ride} from './desnivel-piloto.mjs'

const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|GL_OUT_OF_MEMORY|GL_OOM|INVALID_OPERATION/.test(m.text()))errors.push(m.text())
  })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
  for(const id of ['keyboard','pov','start'])await page.click('#'+id)
  await page.waitForFunction(()=>window.__dh?.page==='ride')
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0})
  await page.waitForTimeout(150)
  assert.equal((await ride(page,935)).falls,0)
  const pause=async id=>page.evaluate(id=>document.querySelector('#'+id).click(),id)
  const sample=()=>page.evaluate(()=>{
    const canvas=document.querySelector('#world')
    const gl=canvas.getContext('webgl2')
    // Leer el buffer dentro de la misma llamada de dibujo.
    __dh.simulate(()=>{},0)
    const data=new Uint8Array(4*canvas.width*canvas.height)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
    let avg=0,sq=0,sig=0
    for(let j=0;j<data.length;j+=4){
      const y=(data[j]+2*data[j+1]+data[j+2])/4
      avg+=y;sq+=y*y
      sig=(Math.imul(31,sig)+data[j]+data[j+1]*11+data[j+2]*13)>>>0
    }
    avg*=4/data.length
    return {w:canvas.width,h:canvas.height,avg,sd:Math.sqrt(sq*4/data.length-avg*avg),sig,error:gl.getError(),t:__dh.r.t,view:__dh.view}
  })
  const check=frame=>{
    assert.equal(frame.error,0)
    assert.ok(frame.avg>20&&frame.avg<235&&frame.sd>15,JSON.stringify(frame))
  }
  const toggle=async()=>{
    for(const id of ['pause','quality','resume'])await pause(id)
    const frame=await sample()
    check(frame)
    return frame
  }
  for(const mode of ['chase','pov']){
    await pause('swap')
    const a=await sample(),b=await toggle(),c=await toggle()
    check(a)
    assert.equal(a.view,mode)
    assert.equal(a.t,b.t);assert.equal(a.t,c.t)
    assert.ok(b.w*b.h<=680000&&a.w>b.w&&a.h>b.h)
    assert.equal(a.w,1280);assert.equal(a.h,720)
    assert.equal(a.w,c.w);assert.equal(a.h,c.h)
    assert.notEqual(b.sig,c.sig)
    assert.ok(Math.abs(a.avg-c.avg)<.25&&Math.abs(a.sd-c.sd)<.25)
    console.log(mode,'Alta / Ligera / Alta',a.sig,b.sig,c.sig)
  }
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
  const mobile=await sample()
  assert.equal(mobile.w,390);assert.equal(mobile.h,844)
  check(mobile)
  assert.deepEqual(errors,[])
  console.log('Vista vertical y WebGL sin errores')
}finally{await browser.close()}
