// Synthetic palm landmarks in place of the detector output. Real UI, video,
// calibration, dynamics, sound routing and save slots. No physical device.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lines,crew,chapters,evaCalls,atSite} from '../src/apogeo/voyage.js'

// Checking the start event alone would miss a clipped final syllable.
// Check the actual mono PCM signal in each 4 s slot against the cut.
const tails=[]
for(const [name,count] of [['control',16],['tripulacion',18]]){
 const wav=readFileSync(new URL('../src/apogeo/assets/'+name+'.wav',import.meta.url))
 const rate=wav.readUInt32LE(24),start=wav.indexOf('data')+8
 assert.equal(wav.readUInt16LE(22),1)
 assert.equal(wav.readUInt16LE(34),16)
 assert.equal(wav.length-start,rate*8*count)
 for(let i=0;i<count;i++){
  let j=rate*4-1
  while(j>=0&&Math.abs(wav.readInt16LE(start+(i*rate*4+j)*2))<459)j--
  assert.ok(j>=0,'Toma muda '+tails.length)
  tails.push((j+1)/rate)
 }
}
const checked=new Set(atSite.filter(id=>id!=null))
for(const {radio,seconds} of [...Object.values(chapters),...evaCalls.map(radio=>({radio}))]){
 for(const [i,[time,id]] of radio.entries()){
  const cut=Math.min(time+4,radio[i+1]?.[0]??seconds??Infinity)
  assert.ok(cut-time-tails[id]>.16||cut===time+4,'Corte prematuro en '+id+' '+lines[id])
  checked.add(id)
 }
}
assert.equal(checked.size,lines.length)
if(process.argv.includes('--unit')){console.log('Radio ·',checked.size,'tomas y finales de frase');process.exit(0)}
const b=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
 const p=await b.newPage({viewport:{width:1056,height:594},offline:true})
 const errors=[]
 p.setDefaultTimeout(120000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('EVA:'))console.log(m.text().slice(0,120))})
 await p.addInitScript(()=>{
  localStorage.setItem('apogeo.plan',JSON.stringify({quality:'eco',rayTracing:'off',difficulty:'guided'}))
  window.palm={selector:'',closed:false,frames:0}
  window.log=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   const bank=Math.round(this.buffer?.duration)
   if(args.length===3&&[64,72].includes(bank)){
    const id=Math.floor(args[1]/4)+(bank===64?0:16)
    setTimeout(()=>log.push([id,document.querySelector('#radio span').textContent,document.querySelector('#radio b').textContent]),0)
   }
   return start.apply(this,args)
  }
  const WorkerImpl=window.Worker
  window.Worker=class extends WorkerImpl{
   postMessage(m,transfer){
    if(m.pack){this.tracker=true;return super.postMessage(m,transfer)}
    if(!this.tracker||!m.frame)return super.postMessage(m,transfer)
    m.frame.close()
    palm.frames++
    const rect=palm.selector&&document.querySelector(palm.selector)?.getBoundingClientRect()
    const x=rect?.width ? .5-((rect.left+rect.width/2)*2/innerWidth-1)/4.45:.5
    const y=rect?.height ? .5-(1-(rect.top+rect.height/2)*2/innerHeight)/3.86:.5
    const points=Array.from({length:21},()=>({x,y,z:0}))
    points[9].y-=.13;points[8].x+=palm.closed?.012:.11
    queueMicrotask(()=>this.onmessage({data:{points:palm.lost?null:points,capture:m.time}}))
   }
  }
 })
 if(process.env.INTERRUMPIR_RADIO)await p.addInitScript(()=>{
  window.radioRequests=0
  const append=Node.prototype.appendChild
  Node.prototype.appendChild=function(node){
   if(node?.src?.includes?.('apogeo/radio.js')&&++window.radioRequests===1){
    setTimeout(()=>node.dispatchEvent(new Event('error')),25)
    return node
   }
   return append.call(this,node)
  }
 })
 await p.goto(pathToFileURL(process.argv[2]||'docs/Apogeo.html').href)
 const pose=async(selector='',closed=false,lost=false)=>{
  await p.evaluate(o=>Object.assign(palm,o),{selector,closed,lost,frames:0})
  if(!closed&&!lost&&selector)await p.waitForFunction(()=>palm.frames>=6)
 }
 const wait=n=>p.waitForTimeout(n)
 const until=s=>p.waitForFunction(t=>document.querySelector('#task').textContent.includes(t),s)
 // If the tracker requests release after an interruption, the simulated
 // player must actually open their hand before attempting a new pinch.
 let recovered=0
 const holdUntil=async(text,segment=null)=>{
  for(let attempt=0;attempt<4;attempt++){
   await pose('#target',true)
   const result=await p.waitForFunction(({text,segment})=>{
    const task=document.querySelector('#task').textContent
    if(segment?document.querySelector('#play').dataset.segment!==segment:task.includes(text))return 'done'
    return task.includes('Abrí la mano')?'release':false
   },{text,segment})
   if(await result.jsonValue()==='done')return
   recovered++
   await pose('#target')
   await p.waitForFunction(()=>!document.querySelector('#task').textContent.includes('Abrí la mano'))
  }
  throw Error('No se recuperó el seguimiento en '+(segment||text))
 }
 await p.locator('#startCam').focus()
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>document.querySelector('#sensor')?.textContent.includes('Juntá'))
 await pose('',true)
 await p.waitForSelector('#play[data-segment="eclipse"]')
 await pose()
 await until('Avanzá')
 await wait(1000)
 await pose('#suspend')
 await p.waitForSelector('#options [data-resume]')
 await pose();await wait(450)
 await pose('#options [data-resume]')
 await p.waitForSelector('#modal',{state:'hidden'})
 await pose('',false,true)
 await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('Sin señal'))
 const air=await p.textContent('#percent')
 await wait(800);assert.equal(await p.textContent('#percent'),air)
 await pose()
 await wait(600)
 for(let i=0;i<4;i++){
  await until('Avanzá')
  await pose('#target');await wait(650)
  await holdUntil(['Rearmá','Regulá','Conectá','Sellá'][i])
  await pose('#target')
  await wait(890)
  for(let j=0;j<[3,2,3,2][i];j++){
   await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('Mano'))
   await holdUntil(j+1===[3,2,3,2][i]?'Sistema':'Paso')
   await pose('#target');await wait(490)
  }
  console.log('EVA:',i+1)
 }
 const seq=['hatch','seal','board','undock','burn','chute','escape','retrieve']
 for(const k of seq){
  const s='#play[data-segment="'+k+'"] #target'
  await p.waitForSelector(s)
  await pose('#target');await wait(600);await holdUntil('',k)
  await p.waitForSelector(s,{state:'hidden'})
  await pose()
  console.log('Maniobra',k)
 }
 await p.getByRole('heading',{name:'Rescate completado'}).waitFor()
 const log=await p.evaluate(()=>window.log)
 console.log('Locuciones',log.map(a=>a[0]).join(','))
 for(const [id,line,who] of log){
  assert.equal(line,lines[id]);assert.equal(who,id<16?'CONTROL':crew[id-16])
 }
 assert.equal(new Set(log.map(a=>a[0])).size,lines.length)
 if(process.env.INTERRUMPIR_RADIO)assert.equal(await p.evaluate(()=>window.radioRequests),2)
 // A pause may resume one line. Losing the hand must never restart a line per frame.
 assert.ok(log.length<=lines.length+1,'Se reinició la radio '+(log.length-lines.length)+' veces')
 assert.deepEqual(errors,[])
 console.log('Rescate completado por gestos simulados · nuevas aperturas',recovered)
}catch(e){for(const p of b.contexts()[0]?.pages()||[])console.log((await p.locator('body').innerText()).slice(-510));throw e}
finally{await b.close()}
