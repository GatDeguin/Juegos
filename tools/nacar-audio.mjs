import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [source='Nacar.html',out='qa/nacar/inmersion/audio',seconds='15',scenario='ruta']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('No se pudo decodificar'))errors.push(m.text().slice(0,150))})
try{
 await p.addInitScript(()=>{
  // Capture only the Web Audio output of the page. The source is never a physical device.
  const link=AudioNode.prototype.connect
  const samples=[]
  let context,analyser
  window.beginTake=()=>samples.splice(0).length
  window.getMix=()=>({frames:samples.length*2048,rate:context?.sampleRate})
  window.take=()=>samples.splice(0,36).map(data=>btoa(String.fromCharCode(...new Uint8Array(data.buffer)))).join(':')
  AudioNode.prototype.connect=function(dest,...args){
    const result=link.call(this,dest,...args)
    if(dest===this.context.destination&&!analyser){
      context=this.context
      analyser=true
      const url='data:text/javascript;base64,'+btoa(`
        class Tap extends AudioWorkletProcessor{
          constructor(){super();this.data=new Int16Array(4096);this.i=0}
          process([pair]){
            if(!pair.length)return true
            const [l,r=l]=pair
            for(let i=0;i<l.length;i++){
              this.data[this.i++]=Math.max(-32767,Math.min(32767,Math.round(32767*l[i])))
              this.data[this.i++]=Math.max(-32767,Math.min(32767,Math.round(32767*r[i])))
            }
            if(this.i===4096){this.port.postMessage(this.data);this.i=0}
            return true
          }
        }
        registerProcessor('tap',Tap)`)
      context.audioWorklet.addModule(url).then(()=>{
        analyser=new AudioWorkletNode(context,'tap')
        analyser.port.onmessage=e=>samples.push(e.data)
        link.call(this,analyser)
        link.call(analyser,context.destination)
      }).catch(e=>console.error('AudioWorklet',e.message))
    }
    return result
  }
 })
 await p.goto(pathToFileURL(source).href+'?qa')
 await p.click('#manual')
 await p.waitForFunction(()=>diveState().game?.time>.12)
 await p.evaluate(()=>beginTake())
 await p.mouse.move(768,400)
 await p.mouse.down()
 const log=[]
 let previous=0,initial=Date.now(),last=0,done=false
 while(Date.now()-initial<1000*Number(seconds)){
   const {game,state,audioReady}=await p.evaluate(()=>diveState())
   if(state==='end'){await p.waitForTimeout(1700);break}
   if(game.pearls!==previous||game.time>last+.5){
     previous=game.pearls;last=game.time
     log.push([Date.now()-initial,game.time,game.pearls,game.air,game.x,game.y,game.zone])
   }
   if(game.time>2&&audioReady!==undefined)assert.equal(audioReady,4)
   if(game.chest){
     const c=game.chest
     if(c.phase==='pry'&&!c.stroke&&!c.queued&&c.age>.53&&c.time-c.hit>.64){
       await p.mouse.up()
       await p.keyboard.press('ArrowDown')
       log.push([Date.now()-initial,'palanca',c.strokes+1])
     }
     if(c.phase==='lift'&&c.age>.75&&!c.stroke){
       await p.keyboard.press('ArrowUp')
       log.push([Date.now()-initial,'tapa'])
     }
     await p.waitForTimeout(80)
     continue
   }
   const target=game.objects.find(o=>o.kind==='pearl'&&!o.done)
   if(target){
    let {x,y}=target
    if(scenario==='peligro'){
      const obstacle=game.objects.find(o=>o.kind==='jelly'&&!o.done&&o.z>game.distance&&o.z-game.distance<9)
      if(obstacle)({x,y}=obstacle)
      if(game.distance>45&&game.distance<52){const air=game.objects.find(o=>o.kind==='air'&&!o.done);if(air)({x,y}=air)}
      if(game.time>11&&!done){
        await p.mouse.up();await p.keyboard.press('Escape')
        await p.waitForTimeout(2100);await p.click('#actions button:first-child')
        await p.waitForFunction(()=>diveState().state==='play')
        await p.mouse.down()
        done=true
      }
    }
    await p.mouse.move(1280*(.5+x/3.8*.4),720*(.5-y/2.35*.4))
   }
   await p.waitForTimeout(82)
 }
 const end=await p.evaluate(()=>{const {state,game:g}=diveState();return {state,result:g.result,pearls:g.pearls,stings:g.stings,refills:g.refills}})
 const {frames,rate}=await p.evaluate(()=>getMix()),parts=[]
 if(!(frames>rate*2))console.log({frames,rate,errors})
 assert.ok(frames>rate*2)
 while(true){
   const c=await p.evaluate(()=>take())
   if(!c)break
   for(const s of c.split(':'))parts.push(Buffer.from(s,'base64'))
 }
 const header=Buffer.alloc(44),data=Buffer.concat(parts)
 header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
 header.write('data',36);header.writeUInt32LE(data.length,40)
 const samples=new Int16Array(data.buffer,data.byteOffset,data.length/2)
 let peak=0,squares=0,spread=0,blocked=0,silence=0,clipped=0
 for(let i=0;i<samples.length;i+=2){
   const l=samples[i]/32767,r=samples[i+1]/32767
   peak=Math.max(peak,Math.abs(l),Math.abs(r));squares+=l*l+r*r;spread+=Math.abs(l-r)
   if(Math.max(Math.abs(l),Math.abs(r))>=1)clipped++
   silence=Math.max(Math.abs(l),Math.abs(r))<.0001?silence+1:0
   blocked=Math.max(blocked,silence)
 }
 const stats={seconds:samples.length/(2*rate),rate,peakDbfs:20*Math.log10(peak),rmsDbfs:10*Math.log10(squares/samples.length),stereo:2*spread/samples.length,clipped,silence:blocked/rate,errors}
 console.log(stats,end)
 fs.writeFileSync(out+'.wav',Buffer.concat([header,data]))
 fs.writeFileSync(out+'.json',JSON.stringify({stats,log,end},null,1))
 assert.ok(peak>.03&&clipped===0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
