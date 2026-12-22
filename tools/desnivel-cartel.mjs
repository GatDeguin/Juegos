// Capturas nativas del salto en el formato de las tarjetas de la biblioteca.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {ride} from './desnivel-piloto.mjs'
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:912,height:756},deviceScaleFactor:1})
  await p.context().setOffline(true)
  await p.goto(pathToFileURL('docs/Desnivel.html').href+'#qa')
  await p.click('#keyboard');await p.click('#pov');await p.click('#start')
  await p.waitForTimeout(1300)
  await p.evaluate(()=>{window.requestAnimationFrame=()=>1})
  await p.waitForTimeout(150)
  const r=await ride(p,749)
  assert.equal(r.falls,0)
  for(const name of ['pov','salto']){
    const src=await p.evaluate(name=>{
      if(name==='salto')document.querySelector('#swap').click()
      __dh.simulate(()=>{},0)
      const canvas=document.querySelector('#world')
      if(!__dh.r.air||canvas.width!==912||canvas.height!==756)throw Error('Toma inválida')
      return canvas.toDataURL('image/webp',.94)
    },name)
    assert.match(src,/^data:image\/webp;base64,/)
    const frame=Buffer.from(src.split(',')[1],'base64')
    assert.ok(frame.length>55000)
    fs.writeFileSync('docs/desnivel-'+name+'.webp',frame)
    console.log(name,frame.length)
  }
}finally{await browser.close()}
