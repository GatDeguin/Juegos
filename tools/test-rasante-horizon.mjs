import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'

const out='qa/rasante/rsi5/'
fs.mkdirSync(out,{recursive:true})
const before=process.argv.includes('--before'),opening=process.argv.includes('--canopy')
const tag=opening?'brake':before?'A':'B'
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(-650));console.log(errors.at(-1))}})
 await p.goto(pathToFileURL(before?out+'base.html':'Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('valley');await __flight.prepare(false);__flight.act('home')})
 // Save fixed states for inspecting a different build at the exact same instant.
 const photos=[[0,'pov'],[55],[310],[625,'pov'],[1050],[1495,'pov'],[1605],[1652],[1652,'pov'],[1907],[2095,'pov'],[2270],[3100],[3510,'pov'],[3790],[4000,'chase',2.5],[1915,'front'],[1685,'pov']]
 const {frames}=run('valley')
 const fixtures=photos.map(([s,mode='chase',fin=0])=>({s,mode,fin,f:frames.find(v=>v.s>=s)}))
 if(before)fs.writeFileSync(out+'states.json',JSON.stringify(fixtures))
 const moments=[0,.04,.08,.12,.16,.2,.24,.28,.32,.36,.4,.5,.6,.7,.8,.95,1.1,1.45]
 const samples=opening?moments.map(fin=>({s:Math.round(fin*100),mode:'chase',fin,f:frames.at(-1)})):!before&&fs.existsSync(out+'states.json')?JSON.parse(fs.readFileSync(out+'states.json')):fixtures
 for(const {s,mode,fin,f} of samples){
  const result=await p.evaluate(({mode,fin,f})=>{
   const {view}=__flight.current,canvas=document.querySelector('#world')
   const init=JSON.stringify(f)
   view.render(f,mode,false,fin)
   if(JSON.stringify(f)!==init)throw Error('La cámara modificó la simulación')
   if(!view.cam.projectionMatrix.elements.concat(view.cam.matrixWorld.elements).every(Number.isFinite))throw Error('Cámara inválida')
   const url=canvas.toDataURL('image/jpeg',.95)
   return {url}
  },{f,mode,fin})
  const jpg=Buffer.from(result.url.split(',')[1],'base64')
  assert(jpg.length>30000,'Captura sin detalle en '+s+' '+mode)
  fs.writeFileSync(out+tag+'-'+s+'-'+mode+'.jpg',jpg)
 }
 await p.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat(3,400px)}img{display:block;width:400px}</style>'+samples.map(({s,mode})=>'<img src="'+pathToFileURL(out+tag+'-'+s+'-'+mode+'.jpg').href+'">').join(''))
 await p.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth))
 await p.setViewportSize({width:1200,height:1350})
 await p.screenshot({path:out+tag+'-overview.jpg',quality:94})
 assert.deepEqual(errors,[])
 console.log(tag,samples.length,'encuadres sin errores de WebGL')
}finally{await b.close()}
