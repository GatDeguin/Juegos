import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {segments,samples} from './brava-motion.mjs'

export async function blind(browser,dir,ref){
 const template=readFileSync(new URL('./brava-ciega.html',import.meta.url),'utf8')
 const candidate=createHash('sha256').update(readFileSync(dir+'ahora.html')).digest('hex')
 const config={clips:segments,samples,ref,candidate}
 const target=dir+'ciega.html'
 writeFileSync(target,template.replace('/*SERIE*/null',JSON.stringify(config)))
 // Exercise the controls with synthetic ties. No answers are stored.
 const p=await browser.newPage({viewport:{width:1320,height:780},offline:true,reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 try{
   await p.goto(pathToFileURL(target).href)
   await p.click('#start')
   for(let i=0;i<segments.length*2;i++){
     await p.locator('#trial').waitFor({state:'visible'})
     assert.ok((await p.innerText('#title')).startsWith((i+1)+' / '))
     assert.equal(await p.isVisible('#done'),false)
     await p.locator('#frame').press('ArrowRight')
     assert.equal(await p.inputValue('#frame'),'1')
     if(i===1)await p.setViewportSize({width:390,height:844})
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     await p.click('[data-choice="2"]')
   }
   await p.locator('#done').waitFor({state:'visible'})
   assert.equal(await p.locator('tbody tr').count(),2*segments.length)
   assert.equal(await p.locator('tbody tr td:nth-child(2)').getByText('Actual').count(),segments.length)
   assert.equal(await p.locator('tbody tr td:nth-child(4)').getByText('Empate').count(),segments.length*2)
   assert.deepEqual(errors,[])
 }finally{await p.close()}
 console.log('Prueba a ciegas verificada en escritorio y móvil',target)
}
