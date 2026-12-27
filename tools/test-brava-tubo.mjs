import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {create,step} from '../src/brava/surf.mjs'
import {wipeout} from '../src/brava/wipeout.mjs'

function spill(release){
 const s=create()
 while(!s.failed&&!s.done)step(s,{low:+(s.t<release),reach:1})
 assert.equal(s.failed,'Te alcanzó el labio')
 return wipeout([s]).at(95)
}
const early=spill(8),later=spill(9)
assert.notEqual(early.bank,later.bank)
assert.notEqual(early.wash,later.wash)
assert.deepEqual(early,spill(8))

const url=pathToFileURL(process.argv[2]||'docs/Brava.html').href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:900,height:520},offline:true,permissions:[]})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await p.goto(url)
 await p.click('#keyboard')
 await p.evaluate(()=>{
  const start=performance.now()
  window.stages=[]
  new MutationObserver(()=>{
   const s=document.querySelector('#stage')?.textContent||document.body.dataset.page
   if(s!==stages.at(-1)?.[0])stages.push([s,Math.round(performance.now()-start)])
  }).observe(document.querySelector('main'),{subtree:true,childList:true})
  document.querySelector('#start').click()
 })
 await p.waitForSelector('#move',{timeout:90000})
 const stages=await p.evaluate(()=>stages.slice(0,4))
 console.log('Preparación en ms',stages)
 assert.deepEqual(stages.map(([s])=>s[0]),['1','2','3','r'])
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await p.goto(url+'?tubo#qa')
 const result=await p.evaluate(()=>{
  const $=id=>document.getElementById(id)
  $('keyboard').click();$('start').click()
  const advance=(turn,n)=>{
   for(let i=0;i<n;i++)brava.advance({low:1,reach:1,turn})
   brava.paint()
   const {near,touch,streak}=brava.state
   return {near,touch,streak,guide:!$('gap').hidden,hint:$('hint').textContent,move:$('move').textContent}
  }
  const far=advance(0,515),close=advance(1,117)
  // Alternate ticks with and without a render. Both paths must remember
  // the fingertips, not the nominal target at z = -0.505.
  const last=brava.state.rails[0].brush
  const samples=brava.state.rails.map(r=>r.brush.z)
  brava.advance({low:1,reach:1,turn:1})
  samples.push(brava.state.rails[0].brush.z)
  return [far,close,samples,last===brava.state.rails[1].brush]
 })
 const [far,close,samples,retained]=result
 assert.ok(retained&&samples.every(z=>Number.isFinite(z)&&z>-.504&&z<-.425),'La espuma no nace en las yemas')
 assert.ok(!far.touch&&far.near>.5&&far.guide&&far.hint.includes('cm'))
 assert.ok(close.touch&&close.near<=0&&!close.guide&&close.streak>=60&&close.move.includes('Roce'))
 console.log({far,close,brushRange:[Math.min(...samples),Math.max(...samples)]})
 assert.deepEqual(errors,[])
}finally{await browser.close()}
