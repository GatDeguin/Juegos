// Compare the identical rendered camera rays with and without the cortical
// fissure, then encode and decode the real game canvas in memory. No local
// player profile, recording, microphone, webcam or filesystem output.
import assert from 'node:assert/strict'
import {gestures,bodyGestures} from './pulso-rsi/poses-caida.mjs'
import {chromium} from 'playwright'
import {insertMs,freezeAt,freezeMs} from '../src/vision/impact-replay.mjs'
const file=process.argv.includes('--web')?'docs/Pulso.html':'Pulso.html'
const wide=process.argv.includes('--wide')
const video=process.argv.includes('--video'),angles=process.argv.includes('--angles')?5:1
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'&&!/Failed to load resource/.test(e.text()))errors.push(e.text().slice(-230))})
  await page.addInitScript(()=>{
    let seed=3642
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    window.PERFIL='alto'
    window.requestAnimationFrame=()=>1
    Object.defineProperty(performance,'now',{value:()=>6340})
  })
  await page.goto(new URL('../'+file+'#qa',import.meta.url).href)
  await page.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready,null,{polling:80,timeout:30000})
  const result=await page.evaluate(async({video,insertMs,freezeAt,freezeMs,motions,angles})=>{
    const {world:w,reel:r,story}=storyTest
    Object.assign(pulso.profile,{reduced:false,flashes:true,quality:2})
    Object.assign(story.options,{cinematic:true,replayPunch:true,anatomy:true})
    w.draw(0,null,0)
    const g=w.renderer,old=g.render,canvas=g.domElement
    const W=canvas.width,H=canvas.height
    function begin(code,id){
      pulso.start('arcade',id,-1,501)
      const f=pulso.fight
      f.resume();f.enemy.hp=1;f.open=33
      for(let i=0;i<60;i++){
        r.remember(f);f.step(i===9?code:0)
        if(f.state==='count'&&f.enemy.t>=11)break
      }
      if(!r.begin(f))throw Error('sin caída '+[code,id])
      w.draw(0,r.seek(0),0)
      return r.view.replayShot
    }
    function motion(row){
      const {rival,seed,frames,delay,id}=row
      const f=new storyTest.fight.constructor({rival,seed,mode:'arcade',rounds:2,seconds:60,difficulty:1,
        arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,esquina:1,distancia:1,duel:1,cuentaPropia:1,amarre:1})
      w.select(rival)
      const advance=frame=>{r.remember(f);f.step(0,frame)}
      f.enemy.hp=1
      for(let i=0;i<90+delay;i++)advance(frames[0])
      outer:for(const frame of frames)for(let tick=0;tick<2;tick++){
        advance(frame)
        if(f.down==='enemy'){
          for(let n=0;n<11&&f.state==='count'&&f.enemy.t<11;n++)advance(frame)
          break outer
        }
      }
      if(!r.begin(f)||!r.view.replayShot.tracked)throw Error('sin derribo '+id)
      w.draw(0,r.seek(0),0)
      return r.view.replayShot
    }
    let unmarked=false
    // This switch changes only the pigment and surface relief of the
    // actual cortical fissure. Muscles, sweat, shadow and pose are shared.
    g.render=function(s){
      if(this.getRenderTarget()?.texture.name==='Pulso · anatomía'){
        const m=s.children[0].material
        if(!m.userData.qa){
          m.userData.qa=true
          m.fragmentShader=m.fragmentShader.replace('if(cortex>.5&&ageRX>0.){','if(cortex>.5&&ageRX>0.&&lighting.w>=0.){')
          m.needsUpdate=true
        }
        if(unmarked)m.uniforms.lighting.value.w=-1
      }
      return old.apply(this,arguments)
    }
    const draw=ms=>w.draw(1/60,r.seek(ms),0)
    function copy(){
      const a=document.createElement('canvas')
      a.width=W;a.height=H
      return a.getContext('2d',{alpha:false,willReadFrequently:true})
    }
    const ctx=copy(),decoderTarget=copy()
    function area(){
      const f=g.properties.get(story.stage.fighters.rival.body.material).uniforms.xFrame.value
      const side=Math.ceil(W/f.z)
      const x=Math.round((1+f.x)*W/2)-Math.floor(side/2),y=Math.round((1-f.y)*H/2)-Math.floor(side/2)
      return [x,y,side,side]
    }
    const last=freezeAt+freezeMs
    function rayPair(ms){
      // Settle the exact same skinned geometry, iris and shadow history
      // on the held frame before subtracting the two cortical passes.
      draw(ms)
      unmarked=true
      draw(ms)
      const rect=area()
      ctx.drawImage(canvas,0,0)
      const base=ctx.getImageData(...rect).data
      unmarked=false
      draw(ms)
      ctx.drawImage(canvas,0,0)
      const stamped=ctx.getImageData(...rect).data
      const mask=[]
      let strength=0
      for(let i=0;i<base.length;i+=4){
        const gap=base[i]+base[i+1]+base[i+2]-stamped[i]-stamped[i+1]-stamped[i+2]
        if(gap>42){
          mask.push(i)
          strength+=Math.min(2,gap/150)
        }
      }
      return {mask,base,stamped,rect,strength}
    }
    async function compressed(code,id,angle){
      if(angle!==undefined){
        // Replay the most oblique takes even if the preceding clip
        // already used the same edit in the animation deck.
        r.takes=[0,1,2,3,4].filter(v=>v!==angle)
        r.previous=[]
      }
      const take=code==='pose'?motion(motions[id]):begin(code,id),fps=30
      let bytes=0,n=0,c=0,error,stats
      const bitrate=2250000
      const codec='vp09.00.10.08'
      const opts={codec,width:W,height:H,bitrate,framerate:fps,latencyMode:'quality',hardwareAcceleration:'prefer-software'}
      if(!(await VideoEncoder.isConfigSupported(opts)).supported)throw Error('no hay VP9')
      const target=Math.round((last-20)/1000*fps)
      let measure
      const decoder=new VideoDecoder({error:e=>{error=e},output(frame){
        ++c
        try{
          if(Math.round(frame.timestamp*fps/1e6)!==target)return
          const {mask,base,stamped,rect}=measure
          decoderTarget.drawImage(frame,0,0)
          const raw=decoderTarget.getImageData(...rect).data
          let retained=0,signal=0,noise=0
          for(const i of mask){
            const bg=base[i]+base[i+1]+base[i+2]
            signal+=bg-stamped[i]-stamped[i+1]-stamped[i+2]
            retained+=bg-raw[i]-raw[i+1]-raw[i+2]
          }
          for(let i=0;i<raw.length;i+=4){
            const delta=.213*(raw[i]-stamped[i])+.715*(raw[i+1]-stamped[i+1])+.072*(raw[i+2]-stamped[i+2])
            noise+=delta*delta
          }
          stats={crackPx:mask.length,contrast:+(retained/Math.max(1,signal)).toFixed(3),
            aperturePSNR:+(10*Math.log10(255*255*raw.length/4/noise)).toFixed(2)}
        }finally{frame.close()}
      }})
      const encoder=new VideoEncoder({error:e=>{error=e},output(packet,info){
        if(info?.decoderConfig)decoder.configure(info.decoderConfig)
        decoder.decode(packet);bytes+=packet.byteLength
      }})
      try{
        encoder.configure(opts)
        for(let i=0;i<Math.ceil(insertMs/1000*fps);i++){
          const ms=1000*i/fps
          if(i===target)measure=rayPair(ms)
          else draw(ms)
          const frame=new VideoFrame(canvas,{timestamp:Math.round(ms*1000)})
          encoder.encode(frame,{keyFrame:i===0||i===60});frame.close();++n
          if(encoder.encodeQueueSize>7)await new Promise(resolve=>encoder.addEventListener('dequeue',resolve,{once:true}))
          if(error)throw error
        }
        await encoder.flush();await decoder.flush()
        if(error)throw error
        if(!stats)throw Error('falta el cuadro de control')
        return {code,id,take:take.study.index,codec,fps,n,c,kbps:Math.round(8*bytes*fps/n/1000),...stats}
      }finally{
        if(encoder.state!=='closed')encoder.close()
        if(decoder.state!=='closed')decoder.close()
        r.finish()
      }
    }
    const clips=[],rows=[],tracked=[],soft=[]
    try{
      for(let id=0;id<18;id++)for(const code of [516,520,8196,8200,513,514,1025,1026])for(let angle=0;angle<angles;angle++){
        const take=begin(code,id)
        if(take.study.kind==='bone'){
          const read=rayPair(last)
          if(!take.fracture)throw Error('sin receptora '+[code,id])
          rows.push([code,id,take.study.index,read.mask.length,+read.strength.toFixed(2)])
        }
        r.finish()
      }
      for(const row of motions)for(let angle=0;angle<angles;angle++){
        const take=motion(row)
        const {id,low,side,technique}=row
        if(take.hit.technique!==technique||take.hit.high===low||take.hit.side!==side)throw Error('gesto '+id)
        const read=rayPair(last)
        if(take.study.kind==='bone'){
          if(!take.fracture)throw Error('falta soporte en gesto '+id)
          tracked.push([id,technique,low,take.study.index,read.mask.length,+read.strength.toFixed(2)])
        }else{
          if(read.mask.length||take.fracture||take.bends)throw Error('marca en tejido '+id)
          soft.push([id,technique,low,take.study.index])
        }
        if(low){
          if(!take.touch||!Number.isFinite(take.touch.length()))throw Error('sin punto en la piel '+id)
          if((Math.abs(take.touch.x)<.119||take.touch.y<.589)&&take.fracture)throw Error('fisura en abdomen '+id)
        }
        r.finish()
      }
      if(video){
        const shots=[[514,4],[1025,1],[520,8],[8200,8],['pose',3],['pose',7]]
        if(motions.length>16)shots.push(['pose',24,2],['pose',63,1],['pose',58,1],['pose',73,1])
        for(const shot of shots)clips.push(await compressed(...shot))
      }
    }finally{g.render=old}
    return {clips,rows,tracked,soft,source:[W,H]}
  },{video,insertMs,freezeAt,freezeMs,motions:wide?gestures().concat(bodyGestures()):gestures(),angles})
  assert.deepEqual(errors,[])
  const {clips,rows,source,tracked,soft}=result
  assert.deepEqual(source,[1280,720])
  assert.ok(rows.length>=100*angles)
  assert.equal(tracked.length+soft.length,(wide?80:16)*angles)
  assert.ok(tracked.length>=(wide?55:5)*angles&&soft.length>=10*angles)
  for(const kinds of [[516,520],[8196,8200],[513,514],[1025,1026]]){
    const v=rows.filter(r=>kinds.includes(r[0])).sort((a,b)=>a[4]-b[4])
    console.log(kinds.join('/'),v.length,'menores',v.slice(0,4),'mediana',v[v.length>>1][4])
  }
  console.log('Gestos',tracked.length,tracked.sort((a,b)=>a[5]-b[5]).slice(0,14))
  for(const c of clips)console.log(JSON.stringify(c))
  for(const row of rows)assert.ok(row[3]>=5,'corte no legible '+row)
  for(const [id,k,low,angle,pixels,contrast] of tracked){
    assert.ok(pixels>=5&&contrast>=3,'gesto '+[id,k,low,angle,pixels,contrast])
  }
  for(const v of clips){
    assert.equal(v.n,v.c)
    assert.ok(v.aperturePSNR>26&&v.crackPx>4&&v.contrast>.3,'inspeccioná el video '+JSON.stringify(v))
  }
}finally{await browser.close()}
