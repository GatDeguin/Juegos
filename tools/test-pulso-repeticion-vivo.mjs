import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const file=process.argv.includes('--web')?'docs/Pulso.html':'Pulso.html'
// node tools/test-pulso-repeticion-vivo.mjs [--web] [--cold] [--gpu]
// Exercise a complete and a skipped insert with the real sound graph.
const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--mute-audio']})
try{
const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
p.setDefaultTimeout(76000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
// Compare actual submitted pictures and source onsets on Chrome's audio
// clock. Only block amplitudes leave the worklet. No user devices.
await p.addInitScript(()=>{
  if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw Error('sin cámara')}
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(target,...args){
    if(target===this.context.destination&&this instanceof WaveShaperNode)window.safety=this
    return connect.call(this,target,...args)
  }
})
await p.goto(pathToFileURL(file).href+'#qa')
await p.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready)
await p.locator('[data-act=options]:visible').first().click()
await p.waitForFunction(()=>storyTest.story.foley.ctx?.state==='running')
await p.keyboard.press('Escape')
await p.evaluate(async profile=>{
 const club=storyTest.story.foley.club,ctx=club.ctx
 await club.ready
 if(!window.safety||safety.context!==ctx)throw Error('sin salida del juego')
 const src=`class PeakMeter extends AudioWorkletProcessor{
   constructor(){super();this.peaks=[]}
   process(inputs){
      let peak=0
      for(const x of inputs[0])for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]))
      this.peaks.push(peak)
      if(this.peaks.length===16){
        this.port.postMessage([currentFrame-128*15,this.peaks])
        this.peaks=[]
      }
      return true
   }
 }
 registerProcessor('peak-meter',PeakMeter)`
 await ctx.audioWorklet.addModule("data:text/javascript;charset=utf-8,"+encodeURIComponent(src))
 function tap(){
   const node=new AudioWorkletNode(ctx,'peak-meter',{numberOfOutputs:0})
   const values=[]
   node.port.onmessage=({data:[at,points]})=>{
     for(let i=0;i<points.length;i++)values.push([(at+128*i)/ctx.sampleRate,points[i]])
   }
   return {node,values}
 }
 const master=tap(),detail=tap()
 safety.connect(master.node)
 window.av={triggers:[],rate:ctx.sampleRate,master:master.values,detail:detail.values,poses:[]}
 const play=club.replay
 const start=AudioBufferSourceNode.prototype.start
 let event
 AudioBufferSourceNode.prototype.start=function(...args){
   if(event&&['body','head','bone','tissue'].includes(event.kind)&&this.context===ctx){
     event.sources++
     this.connect(detail.node)
   }
   return start.apply(this,args)
 }
 club.replay=function(kind,...args){
    event={kind,at:ctx.currentTime,sources:0,now:performance.now(),ms:args[2]?.ms}
    try{return play.call(this,kind,...args)}
    finally{
      event.cpu=performance.now()-event.now
      av.triggers.push(event)
      event=null
    }
 }
 const game=pulso.view,draw=game.draw
 const gl=game.renderer.getContext(),ext=profile&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const pending=[]
 window.glTimes=[]
 const finish=()=>{
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
     for(const [key,q] of pending)gl.deleteQuery(q)
     pending.length=0
     return
   }
   while(pending.length&&gl.getQueryParameter(pending[0][1],gl.QUERY_RESULT_AVAILABLE)){
     const [key,q]=pending.shift()
     glTimes.push([key,+(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6).toFixed(3)])
     gl.deleteQuery(q)
   }
 }
 game.draw=function(delta,f,...args){
    if(ext&&pending.length)finish()
    const query=ext&&f?.replayShot&&gl.createQuery()
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   const t=performance.now()
   const value=draw.call(this,delta,f,...args)
   if(query){
     gl.endQuery(ext.TIME_ELAPSED_EXT)
     pending.push([Math.round(f.replayShot.ms),query])
   }
   if(f?.replayShot){
     const h=f.replayShot
     av.poses.push([h.ms,ctx.currentTime,performance.now()-t,performance.now(),h.fracture])
   }
   return value
 }
},process.argv.includes('--gpu'))

await p.evaluate(()=>{
 const a=pulso,p=a.profile,st=storyTest.story,slot=storyTest.reel,w=a.view
 Object.assign(st.options,{cinematic:true,replayPunch:true,anatomy:true,pov:true})
 Object.assign(p,{reduced:false,flashes:true,quality:2})
 const show=w.draw
 window.q=[],window.trial=(scan,action)=>{
   q.length=glTimes.length=0
   av.poses.length=av.triggers.length=0
   st.options.anatomy=scan
   a.start('arcade',4,-1,501)
   const f=a.fight
   f.resume();f.enemy.hp=1;f.open=33
   for(let i=0;i<50;i++){
     slot.remember(f);f.step(i===9?action:0)
     if(f.state==='count'&&f.enemy.t>=11)break
   }
   if(f.enemy.t!==11)throw Error('sin caída')
 }
 const bone=()=>Array.from(st.stage.fighters.rival.body.skeleton.bones[5].matrixWorld.elements)
 w.draw=function(dt,f,k){
   const z=show.apply(this,arguments)
   if(f?.replayShot){const h=f.replayShot;q.push([performance.now(),h.ms,h.frozen,h.injury,h.age,a.fight.frame,
     ...w.camera.matrixWorld.elements,...bone()])}
   return z
 }
 window.readyReel=()=>q.length>0&&!slot.view
 window.finishStats=()=>{
   const flat=q.filter(a=>a[2]),gap=flat.length?flat.at(-1)[0]-flat[0][0]:0
   const shift=flat.flatMap(a=>a.slice(4).map((b,i)=>Math.abs(flat[0][i+4]-b)))
   return [q.length,Math.round(q.at(-1)[0]-q[0][0]),Math.round(q.at(-1)[1]),new Set(q.map(a=>a[5])).size,flat.length,Math.round(gap),Math.max(0,...shift),document.getElementById('impactReplay').hidden]
 }
})
if(!process.argv.includes('--cold')){
  // Keep the real entrance and bell. A direct resume skips the time
  // normally available to the driver to prepare the focus pass.
  await p.evaluate(()=>pulso.start('arcade',4,-1,501))
  await p.waitForFunction(()=>pulso.fight.frame>130&&pulso.fight.state==='fight')
  await p.waitForTimeout(940)
}
for(const [scan,how,key] of [[true,514,null],[true,8200,null],[false,1,null],[true,8196,'Space'],[true,513,'click']]){
 await p.evaluate(([scan,how])=>trial(scan,how),[scan,how])
 if(key){
   await p.waitForFunction(()=>q.at(-1)?.[2])
   if(key==='click')await p.locator('#impactReplay').click()
   else await p.keyboard.press(key)
 }
 await p.waitForFunction(()=>readyReel())
 const st=await p.evaluate(()=>finishStats())

 await p.waitForTimeout(144)
 const stats=await p.evaluate(()=>{
   const {triggers,poses,detail,master,rate}=av
   const end=poses.at(-1)[1],begin=poses[0][1]
   const gap=poses.slice(1).map((d,i)=>d[3]-poses[i][3])
   function metric(a){
     a.sort((x,y)=>x-y)
     return [.5,.95,1].map(v=>+a[Math.ceil(v*a.length)-1]?.toFixed(2))
   }
   const peak=Math.max(0,...master.filter(([t])=>t>=begin&&t<end).map(r=>r[1]))
   const worst=poses.slice(1).map(([ms,a,dt,t],i)=>[Math.round(ms),Math.round(dt),Math.round(t-poses[i][3])]).sort((a,b)=>b[2]-a[2]).slice(0,5)
   const events=triggers.map(({kind,at,sources,ms,cpu})=>{
     const pose=poses.find(v=>v[0]===ms)
     // A block spans ~2.7 ms at 48 kHz. This is submission time,
     // not the latency of a loudspeaker or display.
     const measured=detail.find(([t,a])=>t>=at-.0031&&t<at+.135&&a>.012)
     return [kind,sources,+cpu.toFixed(2),sources&&measured&&pose?+((measured[0]-pose[1])*1000).toFixed(1):null]
   })
   const gpu=glTimes.length?{frames:glTimes.length,ms:metric(glTimes.map(a=>a[1])),
     worst:glTimes.sort((a,b)=>b[1]-a[1]).slice(0,4)}:null
   return {rate,worst,gpu,cpu:metric(poses.map(p=>p[2])),gap:metric(gap),peak:+peak.toFixed(3),events}
 })
 console.log(JSON.stringify({scan,how,key,st,...stats}))
 assert.ok(stats.peak>.025&&stats.peak<.91)
 for(const event of stats.events.filter(e=>['head','body','bone','tissue'].includes(e[0])))
   assert.ok(event[1]&&Number.isFinite(event[3])&&event[3]>=-4,'audio de '+event[0]+' a '+event[3]+' ms')
 assert.equal(stats.events.filter(e=>e[0]==='head'||e[0]==='body').length,1)
 assert.equal(stats.events.filter(e=>e[0]==='bone'||e[0]==='tissue').length,Number(scan))

 assert.equal(st[3],1)
 assert.equal(st[6],0)
 if(!key)assert.ok(st[2]>(scan?3670:2670))
 if(scan&&!key)assert.ok(st[5]>800)
 assert.ok(st[7])
 if(scan)assert.ok(st[4]>=1)
 else assert.equal(st[4],0)
}

assert.deepEqual(errors,[])
}finally{await b.close()}
