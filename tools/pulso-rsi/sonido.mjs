// Run with Chrome and no camera. Only capture the game's Web Audio graph.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const q='qa/pulso-sonido/',label=process.argv[2]||'local'
const offline=process.argv.includes('--offline'),previous=process.argv.includes('--before')
const production=process.env.PUB
const file=previous?q+'base.html':offline?'Pulso.html':'docs/Pulso.html'
mkdirSync(q,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const events=[],clips={},errors=[]
try{
 const p=await browser.newPage({viewport:{width:1120,height:630},offline})
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,150))})
 await p.addInitScript(music=>{
  localStorage.setItem('pulso.boxing.v1',JSON.stringify({version:1,volume:.85,music,effects:.93}))
  const connect=AudioNode.prototype.connect,inputs=new Map()
  window.taps=[]
  AudioNode.prototype.connect=function(n,...args){
    if(n===this.context.destination){
      let tap=inputs.get(this.context)
      if(!tap){
        tap=this.context.createScriptProcessor(2048,2,2)
        inputs.set(this.context,tap)
        const slot={tap,frames:[],armed:false,rate:this.context.sampleRate}
        window.taps.push(slot)
        tap.onaudioprocess=e=>{
          if(slot.armed)slot.frames.push([e.inputBuffer.getChannelData(0).slice(),e.inputBuffer.getChannelData(1).slice()])
        }
        connect.call(tap,n)
      }
      connect.call(this,tap)
    }
    return connect.call(this,n,...args)
  }
 },process.argv.includes('--music')?.58:0)
 const act=name=>p.locator('[data-act="'+name+'"]:visible').first().click()
 const wait=ms=>p.waitForTimeout(ms)
 const start=async()=>p.evaluate(()=>{for(const tap of taps){tap.armed=true;tap.frames=[]}})
 const stop=async name=>{
   const result=await p.evaluate(()=>{
     for(const c of taps)c.armed=false
     const rate=taps[0].rate,n=Math.max(...taps.map(t=>t.frames.length))*2048,data=new Float32Array(n*2)
     for(const t of taps)for(let j=0;j<t.frames.length;j++){
       for(let i=0;i<2048;i++)for(let ch=0;ch<2;ch++)data[2*(2048*j+i)+ch]+=t.frames[j][ch][i]
     }
     const bytes=new Uint8Array(data.length*2),pcm=new DataView(bytes.buffer)
     let over=0,peak=0,sum=0,chunk=''
     for(let i=0;i<data.length;i++){
       const x=data[i]
       peak=Math.max(peak,Math.abs(x));sum+=x*x;over+=Math.abs(x)>=1?1:0
       pcm.setInt16(2*i,Math.max(-32767,Math.min(32767,x*32767)),true)
     }
     for(let i=0;i<bytes.length;i+=16384)chunk+=String.fromCharCode(...bytes.subarray(i,i+16384))
     return {samples:btoa(chunk),rate,seconds:n/rate,peak,over,rms:Math.sqrt(sum/data.length),contexts:taps.length}
   })
   const {samples,...stats}=result
   clips[name]=stats
   const pcm=Buffer.from(samples,'base64'),head=Buffer.alloc(44)
   head.write('RIFF');head.writeUInt32LE(36+pcm.length,4);head.write('WAVEfmt ',8)
   head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
   head.writeUInt32LE(stats.rate,24);head.writeUInt32LE(stats.rate*4,28)
   head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
   head.write('data',36);head.writeUInt32LE(pcm.length,40)
   writeFileSync(q+label+'-'+name+'.wav',Buffer.concat([head,pcm]))
   console.log(name,stats.seconds.toFixed(2),'s · peak',stats.peak.toFixed(3),'RMS',stats.rms.toFixed(4),'ctx',stats.contexts)
   assert.ok(stats.seconds>.22)
   if(!previous)assert.ok(!stats.over&&stats.contexts===1)
   if(['mute','pause','no-fx'].includes(name)){if(!previous)assert.ok(stats.rms<.0001)}
   else assert.ok(stats.peak>.025)
 }
 await p.goto((production||pathToFileURL(file).href)+'?sound='+Date.now()+'#qa')
 await p.waitForFunction(()=>window.pulso)
 await act('training');await act('bagMenu');await act('bag')
 await p.waitForFunction(()=>pulso.fight?.bag?.frame>6)
 const info=await p.evaluate(async()=>{
   const f=storyTest.story.foley,c=f.club
   if(c)await c.ready
   window.contacts=[]
   const play=f.play.bind(f)
   f.play=(kind,x,value,hit)=>{
     if(hit)contacts.push({kind,x,value,power:hit.force??hit.power,blocked:hit.blocked})
     return play(kind,x,value,hit)
   }
   return {bank:Object.keys(c?.bank||{}),volume:pulso.profile.volume,music:pulso.profile.music,ctx:f.ctx?.state,venue:c?.venue}
 })
 console.log(info)
 if(!previous)assert.equal(info.bank.length,11)
 await wait(480);await start()
 for(const key of ['j','m','k','n']){
   await wait(660);await p.keyboard.press(key)
 }
 await wait(800);await stop('bolsa')
 assert.ok(await p.evaluate(()=>pulso.fight.stats.landed>=2))
 await act('pause');await wait(870)
 await start();await wait(600);await stop('pause')
 await act('home');await p.evaluate(()=>storyTest.practice())
 await p.waitForFunction(()=>pulso.fight?.state==='fight')
 await p.evaluate(()=>{
  const f=pulso.fight
  f.opts.fixedMove=0;f.rng=7331;f.ready(40)
 })
 await start()
 for(const key of ['ArrowUp','j','k','m','ArrowDown','j','k']){
   await p.keyboard.down(key);await wait(key.startsWith('Arrow')?540:95);await p.keyboard.up(key)
   await wait(455)
 }
 await wait(650);await stop('ring')
 events.push(...await p.evaluate(()=>contacts))
 if(!previous){
   assert.ok(events.some(e=>e.kind==='boxing'))
   const cue=async name=>p.evaluate(name=>{
     const f=storyTest.story.foley,m=f.club.m
     if(name==='bell')return m.event('bell',0,0)
     const blocked=name==='block'
     f.play('boxing',blocked?.22:.78,name,{high:name!=='body',force:name==='counter'?1.42:.88,blocked,square:.95})
   },name)
   await start()
   for(const kind of ['block','body','counter','bell']){await cue(kind);await wait(kind==='counter'?1450:830)}
   await wait(980);await stop('prueba')
   await p.evaluate(()=>storyTest.story.foley.club.m.mix(0,.5,1))
   await wait(620);await start();await cue('body');await wait(480);await stop('mute')
   await p.evaluate(()=>storyTest.story.foley.club.m.mix(1,0,0))
   await wait(540);await start();await cue('counter');await wait(510);await stop('no-fx')
   await p.evaluate(()=>storyTest.story.foley.club.m.mix(1,0,1))
   await wait(210);await start()
   for(let i=0;i<8;i++){await cue(i%2?'block':'counter');await wait(100)}
   await wait(640);await stop('racha')
 }
 assert.deepEqual(errors,[])
}finally{
 writeFileSync(q+label+'.json',JSON.stringify({events,clips,errors},null,2))
 await browser.close()
}
