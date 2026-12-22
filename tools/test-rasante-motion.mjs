import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const name=process.argv[2]
assert(/^[a-z0-9_-]{1,48}$/i.test(name||''))
const dir='qa/rasante/'+name+'/',file='informes/rasante/Prueba-'+name.toUpperCase()+'.html'
const receipt=JSON.parse(fs.readFileSync(dir+'motion.json'))
const testClip=process.env.RASANTE_TEST_CLIP||dir+'Rasante.mp4'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
try{
 const p=await browser.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
 await p.goto(pathToFileURL(file).href)
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#a').disabled&&document.querySelector('#position').value!=='')
 for(const width of [1380,390]){
  await p.setViewportSize({width,height:850})
  await ready()
  await p.locator('#seek').press('End')
  assert.equal(await p.locator('output').innerText(),'48 / 48')
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  const capture=()=>p.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>c.toDataURL('image/jpeg',.6)))
  const before=await capture()
  await p.locator('#seek').press('Home')
  const after=await capture()
  assert(before.every((f,i)=>f.length>4000&&f!==after[i])&&before[0]!==before[1])
  await p.screenshot({path:dir+'blind-'+width+'.jpg',quality:88,fullPage:true})
  const target=p.locator('canvas').first()
  await target.click({position:{x:67,y:54}})
  assert(await p.locator('#clear').isVisible())
  await p.click('#clear')
  assert(await p.locator('#clear').isHidden())
  await target.click({position:{x:82,y:31}})
  await p.selectOption('#cue',{label:'Hielo y roca'})
  for(let i=0;i<3;i++)await p.click('#tie')
  assert((await p.innerText('h1')).includes('0 de 3'))
  const download=p.waitForEvent('download')
  await p.click('#save')
  const report=JSON.parse(fs.readFileSync(await (await download).path()))
  assert.match(report.batchId,/^[0-9a-f]{32}$/)
  assert.equal(report.build,receipt.images[1])
  assert.equal(report.base,receipt.images[0])
  assert.deepEqual(report.votes.map(v=>v.cue),['Hielo y roca','',''])
  assert.equal(report.votes.length,3)
  const [one,two,three]=report.votes
  assert(one.pin.side==='A'&&one.pin.frame===0&&one.pin.x>0&&one.pin.x<640&&one.pin.y>0&&one.pin.y<360)
  assert(!two.pin&&!three.pin)
  assert(receipt.scenes.find(s=>s.label===one.scene).stations.length===48)
  assert.equal(new Set(report.votes.map(v=>v.scene)).size,3)
  await p.click('#retry')
 }
 await ready()
 await p.click('summary')
 await p.click('#load')
 assert((await p.innerText('#notice')).includes('archivo'))
 // The fixture only exercises local decoding and scoring. It is gameplay.
 await p.locator('input[type=file]').first().setInputFiles(testClip)
 await p.click('#load')
 await p.locator('#tie').waitFor({state:'hidden'})
 await ready()
 assert.equal(await p.innerText('h1'),'¿Cuál es la filmación?')
 await p.click('#a')
 assert((await p.innerText('h1')).includes('de 1'))
 assert(!(await p.innerText('body')).includes('mp4'))
 assert.deepEqual(errors,[])
 assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),receipt.hash)
 fs.writeFileSync(dir+'room.json',JSON.stringify({hash:receipt.hash,desktop:true,mobile:true,videoFixture:'simulator'}))
 console.log('Comparación ciega, votos, descarga y lectura local de video verificadas')
}finally{await browser.close()}
