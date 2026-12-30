import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {resolve} from 'node:path'

// La ruta en tiempo real se mide a la salida del campo 3D, antes de un
// silencio digital. Nunca usa parlantes, volumen de Windows ni micrófono.
const src=buildSync({stdin:{contents:`
  export {soundField} from './audio-space.js'
  export {Mission} from './mission.js'
  export {checkpoint} from './case.js'`,resolveDir:resolve('src/vector02')},
  bundle:true,globalName:'VZ',format:'iife',write:false}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking']})
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addScriptTag({content:src})
  const result=await page.evaluate(async()=>{
    const sector=()=>({camera:{x:0,y:1.54,z:0},phase:'fight',sector:{m:5},boxes:[],units:[]})
    const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
    async function burst(from,turn=0,hp=0,name='throw'){
      const ctx=new OfflineAudioContext(2,12000,48000)
      const g=sector(),field=VZ.soundField(ctx,ctx.destination)
      g.turn=turn
      g.boxes.push({x:0,z:-2,width:2,height:2,hp,surface:'steel'})
      field.update(g)
      const out=field.event(name,from,ctx.destination,.001)
      if(!out)throw Error('Emisor sin posición '+name)
      const source=ctx.createOscillator()
      source.frequency.value=6177
      source.connect(out)
      source.start(.001);source.stop(.21)
      const wave=await ctx.startRendering()
      field.dispose()
      return [0,1].map(i=>rms(wave.getChannelData(i).subarray(1400,9500)))
    }
    const c={x:0,y:1.54,z:-5}
    const rows={
      center:await burst(c),wall:await burst(c,0,2),distant:await burst({...c,z:-22}),
      left:await burst({...c,x:-3}),right:await burst({...c,x:3}),
      turn:await burst(c,1),back:await burst(c,Math.PI),
      contact:await burst({u:{x:-2,y:0,z:-5,weak:1.4},impact:{x:.22,y:1.2,z:.2}},0,0,'hit')
    }
    const sim=new VZ.Mission(VZ.checkpoint(23,1))
    const offline=new OfflineAudioContext(2,16000,48000)
    const test=VZ.soundField(offline,offline.destination)
    test.update(sim)
    let allocated=0
    for(let i=0;i<32;i++)if(test.event('squad',{side:1,slot:i%4},offline.destination,.02))allocated++
    test.pause(true)
    const muted=!test.at(c)
    test.pause(false)
    const resumed=!!test.at(c)
    test.dispose()
    const disposed=!test.at(c)
    return {rows,allocated,muted,resumed,disposed}
  })
  const r=result.rows
  assert.ok(r.center[0]>.1&&Math.abs(r.center[0]-r.center[1])<.0001)
  assert.ok(r.left[0]>r.left[1]*2&&r.right[1]>r.right[0]*2)
  assert.ok(r.turn[1]>r.turn[0]*2&&r.contact[0]>r.contact[1])
  assert.ok(r.distant[0]<r.center[0]*.55&&r.wall[0]<r.center[0]*.20&&r.back[0]<r.center[0])
  assert.ok(result.allocated===16&&result.muted&&result.resumed&&result.disposed)
  const live=await page.evaluate(async()=>{
    const ctx=new AudioContext({latencyHint:'interactive'})
    await ctx.resume()
    const muted=ctx.createGain(),split=ctx.createChannelSplitter(2)
    muted.gain.value=0;muted.connect(ctx.destination)
    const meters=[0,1].map(i=>{
      const a=ctx.createAnalyser()
      a.fftSize=4096
      split.connect(a,i);a.connect(muted)
      return a
    })
    const pan=ctx.createPanner.bind(ctx),nodes=[]
    ctx.createPanner=()=>{const p=pan();nodes.push(p);return p}
    const f=VZ.soundField(ctx,split)
    const u={kind:'drone',id:3,age:1,hp:2,x:-5,y:2,z:-3,weak:0}
    const g={camera:{x:0,y:1.62,z:0},sector:{m:3},phase:'fight',units:[u],boxes:[],t:4}
    const delay=d=>new Promise(ok=>setTimeout(ok,d))
    const sample=async d=>{
      f.update(g)
      await delay(d)
      return meters.map(a=>{
        const data=new Float32Array(a.fftSize)
        a.getFloatTimeDomainData(data)
        return Math.sqrt(data.reduce((sum,p)=>sum+p*p,0)/data.length)
      })
    }
    const left=await sample(450)
    u.x=5
    const right=await sample(360)
    u.disarmed=true
    const off=await sample(310)
    u.disarmed=false
    for(const kind of ['boss','hound','guard','drone']){
      g.units.push({...u,x:1,kind,run:1,id:g.units.length+5})
    }
    f.update(g)
    let footsteps=0
    for(let i=0;i<32;i++)if(f.at(u,split,ctx.currentTime,.2))footsteps++
    if(footsteps!==14||!f.event('throw',u,split)||!f.event('kill',{u},split)||f.at(u,split))
      throw Error('Presupuesto espacial sin reserva para combate')
    const hrtf=nodes.filter(n=>n.panningModel==='HRTF').length
    f.dispose();await ctx.close()
    return {left,right,off,hrtf}
  })
  console.log({live,offline:r,allocated:result.allocated})
  assert.ok(live.hrtf===7)
  assert.ok(live.left[0]>live.left[1]&&live.right[1]>live.right[0])
  assert.ok(live.left[0]>.001&&live.right[1]>.001&&Math.max(...live.off)<.00001)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
