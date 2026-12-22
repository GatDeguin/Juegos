import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {titles,reference,shots} from './desnivel-percepcion.mjs'
const [folder,base]=process.argv.slice(2)
if(!base)throw Error('Indicá dos carpetas, primero la versión nueva y después la anterior.')
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1360,height:900}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.context().setOffline(true)
  await p.goto(pathToFileURL(folder+'/Comparar.html').href)
  assert.equal(await p.locator('nav button').count(),shots.length)
  const see=async()=>p.evaluate(async()=>{await Promise.all([...document.querySelectorAll('img[src]')].map(i=>i.decode()))})
  await see()
  await p.click('#old');await p.click('#split')
  assert.equal(await p.locator('#slider').inputValue(),'50')
  await p.locator('#slider').press('ArrowRight')
  assert.equal(await p.locator('#slider').inputValue(),'51')
  await p.click('#new')
  assert.equal(await p.locator('#slider').inputValue(),'0')
  await p.setViewportSize({width:360,height:740})
  await p.click('#ref');await p.click('#split')
  await p.evaluate(()=>window.scrollTo(0,0))
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360)
  await p.waitForFunction(()=>{
    const {left,right}=document.querySelector('nav [aria-pressed=true]').getBoundingClientRect()
    return left>=0&&right<=window.innerWidth
  })
  await p.screenshot({path:folder+'/comparador-movil.jpg',quality:90})
  await p.click('#switch')
  await see()
  await p.screenshot({path:folder+'/ciega-movil.jpg',quality:91})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360)
  for(let i=0;i<shots.length;i++){
    await see()
    await p.locator('#pair button').first().click()
  }
  assert.ok(await p.locator('#again').isVisible())
  await p.click('#again')
  assert.ok(await p.locator('#pair').isVisible())
  await p.click('#switch')
  await p.locator('nav button').first().click()
  assert.match(await p.locator('#caption').textContent(),/05 .*0 m/)
  await p.locator('nav button').last().click()
  assert.match(await p.locator('#caption').textContent(),/19 .*751 m/)
  assert.deepEqual(errors,[])
  const img=path=>'data:image/jpeg;base64,'+fs.readFileSync(path).toString('base64')
  const sheet=async (cols,rows,tag,width)=>{
    const html=rows.map(i=>{
      const [file,n]=shots[i]
      const files=[reference(n),base+'/'+file+'.jpg',folder+'/'+file+'.jpg']
      return '<div class="tag">'+titles[i]+' &nbsp; / &nbsp; '+parseInt(file)+' m</div>'+cols.map(c=>'<img src="'+img(files[c])+'">').join('')
    }).join('')
    await p.setViewportSize({width,height:1})
    await p.setContent('<!doctype html><meta charset="utf-8"><style>body{background:#0b0e10;color:#faf6ed;padding:24px 32px 32px;margin:0;font:italic 26px Impact,Arial,sans-serif;text-transform:uppercase}header{font-size:50px;margin-bottom:12px}em{color:#d5ff21}article{display:grid;gap:6px;grid-template-columns:repeat('+cols.length+',1fr)}img{width:100%;aspect-ratio:16/9;object-fit:cover}.tag{grid-column:1/-1;font:700 13px Arial,sans-serif;color:#ced2d3;letter-spacing:1px;margin:10px 0 3px}</style><header>Desnivel <em>/ Praga</em></header><article>'+cols.map(c=>'<div>'+['Referencia','Antes','<em>Después</em>'][c]+'</div>').join('')+html+'</article>')
    await see()
    await p.screenshot({path:folder+'/'+tag+'.jpg',quality:94,fullPage:true})
  }
  await sheet([0,1,2],[8,7,13],'referencia',2460)
  await sheet([0,1,2],[8,7,13],'referencia-movil',1156)
  await sheet([1,2],[8,7,10],'antes-despues',1690)
  await sheet([1,2],[3,2,8,9],'paisaje',1160)
  await sheet([1,2],[1,6,7],'materiales',1504)
  await sheet([0,1,2],[0,2,6,9,10,11,12],'recorrido',1640)
  console.log('Comparación, teclado, 14 pares y reinicio verificados. Entradas automáticas excluidas de la evaluación humana.')
}finally{await browser.close()}
