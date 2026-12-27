import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {race,advance,cones} from '../src/peralte/route.js'
import {fallPose,duration,boardGap,remount} from '../src/peralte/fall.js'

function collision(hz,cone,side,offset=0){
  const r=race(),events=[],poses=[]
  Object.assign(r,{v:19,gate:cone?2:0,s:cone?cones[0].s-.66:35,
    x:cone?cones[0].x+offset:3.62*side,vx:cone?0:side*4.4})
  for(let i=0;i<(duration+1)*hz;i++){
    advance(r,{brake:0,tuck:0,steer:0},1/hz,e=>events.push(e))
    if(r.fall){
      const a=fallPose(r,false)
      assert.equal(fallPose(r,true).bank,0)
      poses.push({...a,gap:boardGap(r.fall,a.t),launch:r.launch})
    }
  }
  return {r,events,poses}
}
for(const cone of [true,false])for(const side of [-1,1]){
  for(const hz of [30,60,120]){
    const {r,events,poses}=collision(hz,cone,side)
    assert.equal(r.falls,1)
    assert.deepEqual(events.filter(k=>['fall','land','recover'].includes(k)),['fall','land','recover'])
    assert.ok(poses.some(p=>p.drop>.99&&p.brace>.99))
    const pickup=poses.filter(p=>p.t>=1.48&&p.t<2.88)
    assert.ok(pickup[0].gap>2&&pickup.at(-1).gap<.5)
    assert.ok(pickup.every((p,i)=>p.loose&&(!i||p.gap<=pickup[i-1].gap)))
    assert.ok(poses.every(p=>!p.blink&&p.gap>=-.6))
    assert.ok(poses.some(p=>p.rise===1&&p.stand>0&&p.stand<1&&p.loose))
    assert.ok(poses.some(p=>p.t>remount&&!p.loose&&p.launch>.23&&p.launch<.64))
    assert.ok(poses.every(p=>p.skid===!cone))
    if(!cone)assert.ok(poses.every(p=>p.side===side))
    assert.equal(r.fall,null)
    assert.ok(r.v>6)
  }
}
const graze=collision(60,true,1,.43)
assert.equal(graze.r.strikes,1)
assert.equal(graze.r.falls,0)
console.log('Dos tipos de caída, roce leve, recuperación y cámara estable a 30/60/120 Hz OK')
if(process.argv.includes('--sim'))process.exit(0)
const dir=process.env.ESTUDIO_OUT||'qa/peralte/caidas'
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1280,height:720}})
p.setDefaultTimeout(45000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message.slice(-400)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
const wait=s=>p.waitForSelector('body[data-state='+s+']')
const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:96})
try{
  await p.goto(pathToFileURL('docs/Peralte.html').href)
  await p.click('#configure')
  await p.selectOption('#tracing','on')
  await shot('ajustes')
  await p.click('#apply')
  await p.reload()
  await p.click('#configure')
  assert.equal(await p.inputValue('#tracing'),'on')
  await p.click('#apply')
  await p.click('#manual')
  await wait('run')
  await p.keyboard.down('ArrowUp')
  await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>=37)
  await p.keyboard.down('ArrowRight')
  await p.waitForFunction(()=>document.getElementById('pace').textContent==='Caída')
  await p.keyboard.up('ArrowRight')
  await p.keyboard.up('ArrowUp')
  await p.waitForTimeout(490)
  await shot('banquina')
  await p.keyboard.press('Escape')
  await wait('pauseMenu')
  await p.click('#resume')
  await wait('run')
  await p.waitForFunction(()=>document.getElementById('message').textContent==='De vuelta en pista')
  await p.keyboard.press('Escape')
  await p.click('#reviewFall')
  await wait('cinema')
  assert.equal(await p.textContent('#angle'),'Ver POV')
  await p.click('#angle')
  assert.equal(await p.textContent('#angle'),'Ver exterior')
  await p.click('#angle')
  assert.equal(await p.textContent('#angle'),'Ver POV')
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
  assert.equal(d.suggestedFilename(),'Peralte-caida.webm')
  await d.saveAs(dir+'/caida.webm')
  assert.ok(fs.statSync(dir+'/caida.webm').size>60000)
  await wait('pauseMenu')
  await p.click('#again')
  await wait('run')
  await p.keyboard.press('Escape')
  await wait('pauseMenu')
  assert.ok(await p.isHidden('#reviewFall'))
  assert.deepEqual(errors,[])
  console.log('Ray tracing, caída real en partida, pausa, recuperación, repetición a ½×, WebM y reinicio OK')
}finally{await browser.close()}
