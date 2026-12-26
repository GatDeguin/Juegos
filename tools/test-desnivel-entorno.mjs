import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createRace,surface} from '../src/desnivel/race.mjs'
import {incidents} from './desnivel-caidas.mjs'

const dir='qa/desnivel/entorno/'+(process.argv[2]||'final')+'/'
fs.mkdirSync(dir,{recursive:true})
const file=process.argv[3]||'docs/Desnivel.html'
const {frames,impact}=incidents().block
const scenes=[
  ['mirador',2,'pov'],['tilos',147,'chase'],['parque',285,'pov'],
  ['plaza',521,'chase',-2.1],['salto',713,'pov'],['boveda',945,'pov',-1.6],
  ['puente',1094,'chase',3.7],['rio',1100,'pov',4.1],
  ['ribera',1164,'pov',3.7],['banderas',1238,'chase'],['meta',1265,'pov'],
  ['golpe',0,'chase',0,frames[impact+24]],['choque',0,'pov',0,frames[impact+17]]
]
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|GL_OUT_OF_MEMORY/.test(m.text())){errors.push(m.text());console.error(m.text().slice(0,1200))}})
  await p.context().setOffline(true)
  await p.goto(pathToFileURL(file).href+'#qa')
  for(const id of ['keyboard','pov','start'])await p.click('#'+id)
  await p.waitForFunction(()=>window.__dh?.page==='ride')
  await p.evaluate(()=>{window.requestAnimationFrame=()=>0})
  await p.waitForTimeout(450)
  const metrics={}
  for(const [name,s,mode,x=0,state] of scenes){
    const data=await p.evaluate(([state,mode])=>{
      if(__dh.view!==mode)document.querySelector('#swap').click()
      delete __dh.r.fall
      Object.assign(__dh.r,state)
      const c=document.querySelector('#world'),gl=c.getContext('webgl2')
      const pixels=new Uint8Array(4)
      function render(){
        __dh.simulate(()=>{},0)
        gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      }
      render()
      const times=[]
      for(let i=0;i<7;i++){
        const start=performance.now()
        render()
        times.push(performance.now()-start)
      }
      const shot=c.toDataURL('image/jpeg',.95)
      return {ms:times.sort((a,b)=>a-b)[3],jpeg:shot.split(',')[1],error:gl.getError()}
    },[state||{...createRace(),s,x,v:16,t:s/16,y:surface(s,x),tuck:.5},mode])
    assert.equal(errors.length,0)
    assert.equal(data.error,0)
    const frame=Buffer.from(data.jpeg,'base64')
    assert.ok(frame.length>30000)
    fs.writeFileSync(dir+name+'.jpg',frame)
    metrics[name]=+data.ms.toFixed(2)
    console.log(name,metrics[name],'ms')
  }
  fs.writeFileSync(dir+'tiempos.json',JSON.stringify(metrics,null,2))
}finally{await browser.close()}
