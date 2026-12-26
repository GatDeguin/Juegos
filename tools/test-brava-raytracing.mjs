// node tools/test-brava-raytracing.mjs [evidence directory] [compiled game]
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {run} from './brava-cases.mjs'

const dir=process.argv[2]||'qa/brava/rayos'
const game=process.argv[3]||'docs/Brava.html'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1440,height:810}})
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,500))})
 await p.goto(pathToFileURL(game).href+'#qa')
 await p.waitForFunction(()=>window.brava)
 const option=p.locator('#rayTracing'),quality=p.locator('#quality')
 await p.click('#setup')
 assert.ok(await option.isChecked())
 await quality.selectOption('eco')
 assert.ok(!await option.isChecked()&&await option.isDisabled())
 await quality.selectOption('high')
 assert.ok(await option.isChecked()&&await option.isEnabled())
 await p.screenshot({path:dir+'/ajustes.png'})
 const states=run('grab')
 const shots=[[385,false],[542,false],[558,true],[925,true],[1320,false,true]]
 // Compare the same pixels at the same resolution. A camera cut followed
 // by a backward seek must match within one 8-bit rounding step. Even two
 // consecutive draws of the same HDR scene can differ by that amount.
 for(const [i,pov,wind=false] of shots){
   const {flat,traced,changed,maxDrift,error}=await p.evaluate(([s,pov,other])=>{
     const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2')
     const rt=document.querySelector('#rayTracing')
     function snap(enable,image=true){
       if(rt.checked!==enable)rt.click()
       brava.draw(s,pov,false)
       const bytes=new Uint8Array(canvas.width*canvas.height*4)
       gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
       return {bytes,png:image?canvas.toDataURL().split(',')[1]:null}
     }
     const a=snap(false),b=snap(true)
     brava.draw(other,!pov,false)
     const x=a.bytes,y=b.bytes,z=snap(true,false).bytes
     let changed=0,maxDrift=0
     for(let j=0;j<x.length;j+=4){
       maxDrift=Math.max(maxDrift,Math.abs(y[j]-z[j]),Math.abs(y[j+1]-z[j+1]),Math.abs(y[j+2]-z[j+2]))
       if(Math.max(Math.abs(x[j]-y[j]),Math.abs(x[j+1]-y[j+1]),Math.abs(x[j+2]-y[j+2]))>=8)changed++
     }
     return {flat:a.png,traced:b.png,changed,maxDrift,error:gl.getError()}
   },[{...states[i],wind},pov,states[118]])
   writeFileSync(dir+'/plano-'+i+'.png',Buffer.from(flat,'base64'))
   writeFileSync(dir+'/rayos-'+i+'.png',Buffer.from(traced,'base64'))
   console.log({i,pov,wind,changed,maxDrift,error})
   assert.equal(error,0)
   assert.ok(maxDrift<=1)
   assert.ok(changed>800&&changed<1440*810*.65)
 }
 await option.uncheck()
 await p.reload()
 await p.waitForFunction(()=>window.brava)
 await p.click('#setup')
 assert.equal(await quality.inputValue(),'high')
 assert.ok(!await option.isChecked())
 await p.setViewportSize({width:390,height:844})
 await quality.selectOption('auto')
 await option.check()
 await p.screenshot({path:dir+'/movil.png'})
 assert.ok(await p.evaluate(()=>document.querySelector('main').scrollWidth<=innerWidth))
 assert.deepEqual(issues,[])
}finally{await browser.close()}
