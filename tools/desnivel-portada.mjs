// Generate both library previews from the same in-game frame.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:912,height:756}})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL('docs/Desnivel.html').href+'#qa')
  await page.evaluate(()=>document.fonts.ready)
  await page.click('#keyboard');await page.click('#practice')
  await page.waitForTimeout(1200)
  const views=await page.evaluate(()=>{
    const canvas=document.querySelector('#world')
    const images={}
    for(const mode of ['chase','pov']){
      if(__dh.view!==mode)document.querySelector('#swap').click()
      __dh.simulate(r=>({go:1,brake:0,turn:0,jump:r.s>=733&&r.s<733.2&&!r.hold}),750)
      if(!__dh.r.tram||!__dh.r.air)throw Error('El salto no se ejecutó')
      images[mode]=canvas.toDataURL('image/webp',.91)
    }
    return images
  })
  for(const [key,name] of [['chase','salto'],['pov','pov']]){
    assert.match(views[key],/^data:image\/webp;base64,/)
    writeFileSync('docs/desnivel-'+name+'.webp',Buffer.from(views[key].split(',')[1],'base64'))
  }
}finally{await browser.close()}
