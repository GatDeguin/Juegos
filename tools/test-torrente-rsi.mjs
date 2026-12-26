import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {advance,step,fresh,score} from '../src/torrente/course.mjs'
import {Rower} from '../src/torrente/pose.mjs'

function simulate(hz){
 const f=fresh()
 for(let frame=0;frame<hz*94;frame++){
  const k=Math.floor(frame*30/hz)
  const input={turn:Math.sin(k*.049)*.53,side:k%118<54?1:-1,paddle:k%74<42,brake:k%189>168,strength:.98}
  for(let tick=0;tick<120/hz;tick++)advance(f,input,step)
 }
 return [f.s,f.u,f.speed,f.hit,f.passed,f.strokes,f.power,score(f)]
}
const reference=simulate(120)
for(const fps of [30,60])assert.deepEqual(simulate(fps),reference)
console.log('Física equivalente a 30, 60, 120 Hz',reference)
for(const hz of [12,24,60]){
 const row=new Rower()
 let t=0
 const pose=(hands,seconds,off=0)=>{
  for(let i=0;i<hz*seconds;i++){
   row.feed(hands?{tilt:.011*Math.cos(t*.009),x:.515+off,width:.19,hands}:null,t)
   t+=1000/hz
  }
  return row.read(t)
 }
 assert.ok(pose([.61,.68],1.4).ready)
 assert.ok(Math.abs(row.read(t).turn)<.04)
 pose([-.24,.62],.18)
 const left=pose([.78,.77],.08)
 assert.ok(left.paddle&&left.side===-1)
 pose([.66,.69],.51)
 pose([.6,-.2],.2)
 assert.equal(pose([.67,.75],.08).side,1)
 assert.ok(pose([-.05,-.1],.65).brake)
 assert.ok(!pose([.64,.74],.07).paddle)
 pose([-.3,.72],.24)
 pose(null,.42)
 assert.ok(!pose([.73,.6],.07).paddle)
 assert.ok(pose(null,1.7).lost)
}
console.log('Seguimiento sintético, gesto bilateral y oclusión correctos')
if(process.argv[2]==='physics')process.exit(0)
const [file,dir]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},offline:true,acceptDownloads:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,350));console.log(errors.at(-1))}})
 const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
 const mode=m=>p.waitForFunction(k=>torrente.mode===k,m,{timeout:45000})
 const button=id=>p.click('#content [data-action="'+id+'"]')
 const go=async()=>{await p.click('#keys');await mode('ride')}
 await p.addInitScript(()=>{
  window.game={axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
  navigator.getGamepads=()=>[game]
 })
 await p.goto(pathToFileURL(file).href+'#qa')
 await mode('home')
 await p.evaluate(async()=>await document.fonts.ready)
 await shot('inicio')
 await p.click('#format')
 await p.selectOption('#kind','1')
 await p.selectOption('#section','2')
 await shot('practica')
 await button('confirm')
 await go()
 assert.ok(await p.evaluate(()=>torrente.state.s>=490))
 await p.keyboard.down('KeyQ')
 await p.waitForFunction(()=>torrente.state.side===-1&&torrente.state.stroke>.2)
 await p.keyboard.up('KeyQ')
 await p.keyboard.down('KeyE')
 await p.waitForFunction(()=>torrente.state.side===1&&torrente.state.stroke>.2)
 await p.keyboard.up('KeyE')
 await p.keyboard.down('s')
 await p.waitForFunction(()=>torrente.state.braking>.65)
 await p.keyboard.up('s')
 await p.evaluate(()=>{game.axes[0]=-.7;game.buttons[0].pressed=true})
 await p.waitForFunction(()=>torrente.state.turn<-.49&&torrente.state.stroke>.21)
 await p.evaluate(()=>{game.axes[0]=0;game.buttons[0].pressed=false})
 await p.keyboard.press('Escape');await mode('paused')
 await shot('pausa')
 const frozen=await p.evaluate(()=>JSON.stringify(torrente.state))
 async function download(action,name){
  const ready=p.waitForEvent('download',{timeout:35000})
  await button(action);const file=await ready
  const path=dir+'/'+name+(action==='photo'?'.png':file.suggestedFilename().slice(file.suggestedFilename().lastIndexOf('.')))
  await file.saveAs(path);assert.ok(fs.statSync(path).size>10000);return path
 }
 await download('photo','foto')
 await button('watch');await mode('replay');await shot('repeticion');await p.click('#rate');await p.click('#stop');await mode('paused')
 assert.equal(await p.evaluate(()=>JSON.stringify(torrente.state)),frozen)
 const exported=await download('export','repeticion')
 await mode('paused')
 assert.equal(await p.evaluate(()=>JSON.stringify(torrente.state)),frozen)
 console.log('Foto y video guardados',exported)
 await button('continue')
 await mode('ride')
 await p.evaluate(()=>torrente.seek(698))
 await mode('result')
 await shot('parcial')
 assert.equal(await p.evaluate(()=>localStorage.getItem('torrente-best')),null)
 await button('choose')
 await p.selectOption('#kind','2')
 await p.selectOption('#size','2')
 await p.locator('input[type=text]').first().fill('Luz & Sol')
 await p.locator('input[type=text]').last().fill('Juan')
 await shot('copa')
 await button('confirm')
 await go()
 for(const i of [0,1,2,3]){
  await p.evaluate(()=>torrente.seek(2394))
  await mode('result')
  if(i<3){await button('next');await mode('handoff');await button('keys');await mode('ride')}
 }
 await shot('clasificacion')
 assert.ok((await p.locator('#content').textContent()).includes('Luz & Sol'))
 await button('again');await mode('handoff');await button('home')
 for(const [width,height] of [[390,844],[844,390],[320,598]]){
  await p.setViewportSize({width,height})
  await shot('inicio-'+width)
  await p.click('#format')
  await p.selectOption('#kind','0')
  await button('confirm')
 }
 await p.setViewportSize({width:390,height:844})
 await p.click('#setup')
 await p.selectOption('#paint','1')
 await shot('ajustes')
 await p.check('[name=eco]')
 await p.check('[name=still]')
 await button('back')
 await go()
 await p.mouse.move(80,460);await p.mouse.down()
 await p.waitForFunction(()=>torrente.state.turn<-.4);await p.mouse.up()
 await p.keyboard.down('Space')
 await p.waitForFunction(()=>torrente.state.stroke>.36&&torrente.state.stroke<.46)
 await shot('movil')
 await p.keyboard.press('Escape');await mode('paused')
 await button('home')
 assert.deepEqual(errors,[])
 console.log('Pasaron práctica, medios, copa, revancha, mando simulado, puntero y Eco vertical')
}finally{await browser.close()}
