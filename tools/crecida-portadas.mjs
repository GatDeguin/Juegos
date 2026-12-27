import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  await p.goto(pathToFileURL('docs/Riendas.html').href+'?qa')
  await p.waitForFunction(()=>window.rideState!==undefined)
  await p.evaluate(()=>document.fonts.ready)
  const ride='qa/crecida/revision/local-rutas/rescate-galopando.jpg'
  // La guía muestra el indicador de postura de una partida con entrada simulada.
  if(fs.existsSync(ride))fs.copyFileSync(ride,'docs/jugando-riendas.jpg')
  for(const [name,m,s] of [['riendas-desierto','botiquin',28],['riendas','rescate',175]]){
    await p.evaluate(([m,s])=>{inspectRide(m,s);document.querySelectorAll('header,#ride').forEach(el=>el.style.display='none')},[m,s])
    await p.waitForTimeout(200)
    await p.screenshot({path:'docs/'+name+'.jpg',quality:93})
  }
}finally{await browser.close()}
