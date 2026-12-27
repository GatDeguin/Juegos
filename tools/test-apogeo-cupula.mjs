import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {HandMenu} from '../src/apogeo/hand-menu.js'
import {lines,crew,chapters} from '../src/apogeo/voyage.js'
for(const rate of [15,30,60,120]){
 const m=new HandMenu()
 const input=(time,target,visible=true,open=true)=>{
  let hits=0
  for(let i=0;i<Math.floor(time*rate);i++)hits+=Number(m.step(target,1/rate,visible,open))
  return hits
 }
 assert.equal(input(.7,'stay'),0)
 assert.equal(input(.7,'day'),0)
 assert.equal(input(2,'day',false),0)
 assert.equal(input(.6,'day'),0)
 assert.equal(input(2,'day',true,false),0)
 assert.equal(input(3,'day'),1)
 assert.equal(input(2,'day'),0)
 input(.2,null)
 assert.equal(input(1.4,'stay'),1)
}
for(const {radio} of Object.values(chapters)){
 for(const [i,[t,id]] of radio.entries()){
  assert.ok(lines[id])
  if(id>=16)assert.ok(crew[id-16])
  if(id<16&&radio[i+1])assert.ok(radio[i+1][0]-t>=4)
 }
}
console.log('Palma, pinza, pérdida y rearmado sintéticos OK. Diálogos OK.')
if(process.argv.includes('--unit'))process.exit(0)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:540},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 p.setDefaultTimeout(135000)
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=()=>Promise.reject(Error('disabled'))
  localStorage.setItem('apogeo.plan',JSON.stringify({quality:'eco',rayTracing:'off'}))
  localStorage.setItem(JSON.stringify(['apogeo.voyage','EVA 1','normal']),JSON.stringify({key:'cupola',points:[800,800,800,800],scores:[800,800,800,800],misses:0}))
 })
 await p.goto(pathToFileURL(process.argv[2]||'Apogeo.html').href)
 await p.click('#resume')
 await p.getByRole('button',{name:'Sin cámara',exact:true}).last().click()
 await p.waitForSelector('#play[data-segment="cupola"] #stay')
 await p.keyboard.press('v')
 assert.match(await p.textContent('#stay'),/cápsula/)
 async function light(label){
  const result=await p.evaluate(async()=>{
   const src=document.querySelector('#world canvas')
   const cv=document.createElement('canvas')
   cv.width=48;cv.height=27
   const ctx=cv.getContext('2d')
   const start=performance.now()
   for(let i=0;i<24;i++){
    await new Promise(res=>requestAnimationFrame(res))
    if(performance.now()-start>2600&&i>=12)break
   }
   ctx.drawImage(src,0,0,cv.width,cv.height)
   const data=ctx.getImageData(0,0,cv.width,cv.height).data
   let total=0
   for(let i=0;i<data.length;i+=4)total+=data[i+1]
   return total/(cv.width*cv.height)
  })
  console.log(label,result)
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+label+'.jpg'})
  return result
 }
 const day=await light('cupola-dia')
 await p.keyboard.press('n')
 assert.equal(await p.textContent('#domeLight'),'Ver día')
 const night=await light('cupola-noche')
 await p.click('#domeLight')
 assert.equal(await p.textContent('#domeLight'),'Ver noche')
 const again=await light('cupola-regreso')
 assert.ok(night<day*.85&&again>night*1.15)
 await p.click('#stay')
 await p.waitForSelector('#play[data-segment="board"]')
 assert.deepEqual(errors,[])
 console.log('Día, noche y vuelta a la cápsula OK')
}finally{await browser.close()}
