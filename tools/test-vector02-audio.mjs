import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

// Exportar el mezclador sólo en memoria. Las escenas aisladas no necesitan
// simular el reloj de la música ni cargar el juego, su webcam o las voces.
const src=resolve('src/vector02')
const script=buildSync({stdin:{contents:readFileSync(resolve(src,'audio.js'),'utf8')+`
export {mixer}
export {makeActor} from './actors.js'
export {Mission} from './mission.js'
export {fresh,checkpoint} from './case.js'`,
  resolveDir:src},bundle:true,write:false,globalName:'VZ',format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<button>Jugar</button>')
  await page.addScriptTag({content:script})
  await page.evaluate(()=>{
    document.querySelector('button').onclick=async()=>{
      const audio=VZ.createAudio()
      audio.pause(true)
      const start=performance.now()
      if(!await audio.unlock())throw Error('No se pudo habilitar la salida')
      const startupMs=Math.round(performance.now()-start)
      const ctx=audio.context,meter=ctx.createAnalyser(),silent=ctx.createGain()
      silent.gain.value=0
      audio.master.disconnect()
      audio.master.connect(meter).connect(silent).connect(ctx.destination)
      const pcm=new Float32Array(meter.fftSize)
      const level=async()=>{
        await new Promise(ok=>setTimeout(ok,165))
        meter.getFloatTimeDomainData(pcm)
        return Math.max(...pcm.map(Math.abs))
      }
      const volume=audio.volume
      audio.pause(false)
      let counter=0
      const clock=setInterval(()=>audio.update(.02,2,++counter%40/40),20)
      audio.play('shot')
      const first=await level()
      audio.setVolume(.52)
      audio.pause(true)
      const pause=await level()
      audio.pause(false)
      const resume=await level(),retained=audio.volume
      audio.setVolume(0)
      audio.pause(true);audio.pause(false);audio.play('blast')
      const mute=await level()
      audio.setVolume(.52)
      // Contar el primer y segundo pulso reales, y cancelar tras la baja.
      const target={hp:2},shots=[],original=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer.duration-.026*7)<.0001)shots.push(args[0])
        return original.apply(this,args)
      }
      audio.play('squad',.83,0,{side:-1,duration:1.06,u:target})
      const back=await level()
      await new Promise(ok=>setTimeout(ok,95));target.hp=0
      await new Promise(ok=>setTimeout(ok,185))
      AudioBufferSourceNode.prototype.start=original
      clearInterval(clock)
      audio.setVolume(0)
      audio.dispose()
      window.sessionResult={startupMs,volume,first,pause,resume,retained,mute,back,shots,newVolume:VZ.createAudio().volume}
    }
  })
  await page.click('button')
  await page.waitForFunction(()=>window.sessionResult)
  const live=await page.evaluate(()=>sessionResult)
  assert.deepEqual(errors,[])
  assert.ok(live.volume>0&&live.newVolume>0&&live.retained===.52)
  assert.ok(Math.min(live.first,live.resume,live.back)>.001)
  assert.ok(Math.max(live.pause,live.mute)<.00001)
  assert.ok(live.shots.length===2&&Math.abs(live.shots[1]-live.shots[0]-.17)<.038,'Ráfaga y baja')
  console.log(live)
  // Tomar los eventos de Mission, sin inyectar una panorámica sintética
  // en el mezclador. La dirección del disparo se decide en el combate.
  const health=await page.evaluate(async()=>{
    const rows={}
    for(const label of ['left','right','heavy','critical','stored','heal','reserve','muted']){
      const ctx=new OfflineAudioContext(2,48000,48000),mix=VZ.mixer(ctx)
      const g=new VZ.Mission(VZ.checkpoint(9,1))
      mix.setVolume(label==='muted'?0:.88)
      g.phase='fight'
      g.events.length=0
      if(['stored','heal','reserve','muted'].includes(label)){
        if(label==='heal')g.hp--
        const k=g.kit
        g.aim=g.project(k.x,k.y,k.z)
        g.shoot()
        if(!g.kit.broken)throw Error('No se liberó el botiquín')
        if(label==='reserve')g.events.length=0
      }
      if(!['stored','heal'].includes(label)){
        if(label==='critical')g.hp=2
        g.damage({kind:label==='heavy'?'boss':'guard',x:label==='left'?-3:3,y:1.38,z:-6})
      }
      const names=[]
      for(const e of g.events)if(['medkit','damage','heal'].includes(e.name)){
        mix.play(e.name,e.point?.x??.5,e.weapon,e.p??e)
        names.push(e.name)
      }
      const wave=await ctx.startRendering()
      const track=i=>{
        let e=0,peak=0
        for(const v of wave.getChannelData(i)){e+=v*v;peak=Math.max(peak,Math.abs(v))}
        return [Math.sqrt(e/wave.length),peak]
      }
      const [l,lp]=track(0),[r,rp]=track(1)
      rows[label]={l,r,peak:Math.max(lp,rp),names:names.join('/')}
      mix.dispose()
    }
    return rows
  })
  assert.equal(health.reserve.names,'damage/heal')
  assert.equal(health.muted.peak,0)
  assert.ok(health.left.l>health.left.r&&health.right.r>health.right.l)
  for(const [name,row] of Object.entries(health))if(name!=='muted')assert.ok(row.peak>.01&&row.peak<1,name)
  assert.notEqual(health.heal.l,health.stored.l)
  assert.notEqual(health.critical.r,health.right.r)
  assert.notEqual(health.heavy.r,health.right.r)
  console.log('Blindaje y botiquín · 8 mezclas OK, pico',Math.max(...Object.values(health).map(r=>r.peak)))

  // Desprender una placa con el integrador real. El pico llega cuando el
  // soporte toca el piso y el mezclador consume la señal una sola vez.
  const drops=await page.evaluate(()=>{
    const g=new VZ.Mission(VZ.fresh()),u=g.units[0],rig=VZ.makeActor(u.kind)
    const ctx=new OfflineAudioContext(2,48000,48000),mix=VZ.mixer(ctx)
    const impacts=[]
    rig.root.position.set(u.x,u.y,u.z)
    rig.update(u,1/60,1)
    u.serialHit=1;u.zone='core';u.damage.core=1
    for(let i=1;i<=120;i++){
      rig.update(u,1/60,1+i/60)
      if(u.debrisCue){
        impacts.push({frame:i,...u.debrisCue})
        mix.update(g.sector.m,0,g)
        if(u.debrisCue)throw Error('Contacto sin consumir')
      }
    }
    mix.dispose();rig.dispose()
    return impacts
  })
  console.log('Contactos de placa',drops)
  assert.ok(drops.length>=1&&drops.length<=4&&drops[0].frame>15&&drops[0].velocity>2)
  // Salida de un único canal y menor frecuencia con la patrulla en escena.
  // Cotejar las reflexiones de dos espacios con el mismo arma y distancia.
  const narrow=await page.evaluate(async()=>{
    const results=[]
    for(const mission of [3,6]){
      const ctx=new OfflineAudioContext(1,64000,32000)
      const taps=[],delay=ctx.createDelay.bind(ctx)
      ctx.createDelay=(max)=>{
        const node=delay(max)
        if(max===.32)taps.push(node)
        return node
      }
      const mix=VZ.mixer(ctx),g=new VZ.Mission({...VZ.fresh(),index:mission*3})
      g.phase='fight'
      g.units[0].run=1
      mix.setVolume(1)
      for(let i=0;i<16;i++)ctx.suspend(i*.1+.03).then(()=>{
        mix.update(mission,.75,g)
        if(i===5)mix.play('shot',.5,0)
        if(i===7)mix.play('blast',.5,0,{kind:'guard',distance:5})
        if(i===13)mix.setVolume(0)
        return ctx.resume()
      })
      const data=(await ctx.startRendering()).getChannelData(0)
      results.push({mission,firstMs:taps[0].delayTime.value*1000,
        peak:Math.max(...data.map(Math.abs)),mute:Math.max(...data.slice(50000).map(Math.abs))})
    }
    return results
  })
  console.log('Mono 32 kHz',narrow)
  assert.ok(narrow.every(x=>x.peak>.2&&x.peak<.99&&!x.mute))
  assert.ok(narrow[0].firstMs*4<narrow[1].firstMs)
  for(const hz of [48000,44100]){
    // Misma semilla y gesto por superficie. Comparar el PCM de salida con
    // todos los demás materiales, aun cuando comparten un banco de muestras.
    const materials=await page.evaluate(async rate=>{
      const windows={},delays=[]
      let peak=0
      for(const surface of ['steel','alloy','polymer','concrete','timber','glass','field']){
        const ctx=new OfflineAudioContext(1,rate*7,rate),mix=VZ.mixer(ctx)
        const cues=['cover','block','uncover','hit','break'],times=[]
        mix.setVolume(1)
        const events=cues.map((name,i)=>ctx.suspend(.1+i*1.4).then(()=>{
          times[i]=Math.round(ctx.currentTime*rate)
          const b={surface,x:0,z:-8}
          mix.play(name,.5,0,i<3?{surface}:{b})
          return ctx.resume()
        }))
        const pcm=(await ctx.startRendering()).getChannelData(0)
        await Promise.all(events)
        for(const v of pcm)peak=Math.max(peak,Math.abs(v))
        cues.forEach((name,i)=>{
          if(surface==='field'&&name!=='block')return
          const start=times[i],part=pcm.slice(start,start+Math.round(rate*.3))
          ;(windows[name]??=[]).push(part)
          if(name==='hit'||name==='break')delays.push(part.findIndex(v=>Math.abs(v)>.0002)*1000/rate)
        })
        mix.dispose()
      }
      const contrast={}
      for(const [name,parts] of Object.entries(windows)){
        let min=Infinity
        parts.forEach((a,i)=>{
          for(const b of parts.slice(i+1)){
            let diff=0,power=0
            for(let j=0;j<a.length;j++){
              diff+=(a[j]-b[j])**2;power+=a[j]**2+b[j]**2
            }
            min=Math.min(min,Math.sqrt(diff/power))
          }
        })
        contrast[name]=min
      }
      return {contrast,peak,first:Math.min(...delays),last:Math.max(...delays)}
    },hz)
    console.log('Coberturas',hz,materials)
    assert.ok(materials.peak>.1&&materials.peak<.99)
    assert.ok(materials.first>22&&materials.last<38,'Contacto a ocho metros')
    assert.ok(Object.values(materials.contrast).every(v=>v>.04),'Respuesta por material y evento')
    const offline=await page.evaluate(async rate=>{
      const ctx=new OfflineAudioContext(2,rate*29,rate),mix=VZ.mixer(ctx)
      const tasks=[]
      function at(t,fn){
        tasks.push(ctx.suspend(t).then(()=>{fn();return ctx.resume()}))
      }
      const cue=(t,...args)=>at(t,()=>mix.play(...args))
      mix.setVolume(1)
      cue(.1,'shot',.5,0);cue(1.2,'shot',.5,1);cue(2.3,'shot',.5,2)
      cue(3.7,'squad',.94,0,{side:-1,duration:.58})
      cue(4.7,'squad',.06,0,{side:1,duration:.58})
      cue(5.7,'throw',.09,0,{thrown:false,duration:.31,endX:2.9})
      cue(6.8,'blast',.5,0,{kind:'guard',distance:2})
      cue(8.8,'blast',.5,0,{kind:'guard',distance:20})
      cue(10.8,'evac',.91);cue(12,'breach',.2);cue(13.4,'ricochet',.12)
      at(14,()=>mix.update(9,1))
      for(let i=0;i<24;i++)at(14.1+i*.085,()=>{
        const x=i%2?.93:.07
        mix.play('shot',x,i%7===0?2:1)
        mix.play('hit',x)
        if(i%3===0){mix.play('kill',x);mix.play('blast',x,0,{kind:'boss',distance:1})}
        if(i%5===0){mix.play('danger',x);mix.play('throw',1-x,0,{thrown:false,duration:.31})}
        if(i%7===0){mix.play('squad',x,0,{side:x>.5?-1:1});mix.play('damage',x)}
      })
      at(16.2,()=>mix.setVolume(0));cue(16.4,'shot')
      at(16.8,()=>mix.setVolume(.74));cue(16.86,'reload')
      at(17.3,()=>mix.pause(true));cue(17.4,'shot')
      at(18,()=>mix.pause(false))
      const incoming={thrown:false,duration:.31,endX:.1}
      cue(18.16,'throw',.91,0,incoming)
      // Cambiar la posición a cubierto durante el silencio también cuenta.
      at(18.72,()=>mix.setVolume(0));cue(18.84,'cover')
      at(19.02,()=>mix.setVolume(.74));cue(19.15,'throw',.91,0,incoming)
      cue(19.72,'uncover');cue(20.15,'throw',.91,0,incoming)
      cue(21,'throw',.07,0,{kind:'guard',side:1,from:{z:-6},duration:.224,thrown:false})
      cue(22,'hit',.5,0,{u:{kind:'guard'},zone:'head'})
      cue(23,'hit',.5,0,{u:{kind:'guard'},zone:'core'})
      cue(24,'hit',.5,0,{u:{kind:'drone'},zone:'rotorL'})
      cue(25,'hit',.5,0,{})
      cue(26,'debris',.04,0,{velocity:5})
      cue(27,'debris',.96,0,{velocity:1.5})
      at(28,()=>mix.footsteps(.75,{index:28,m:9,s:1},1,true))
      const buf=await ctx.startRendering()
      await Promise.all(tasks)
      const l=buf.getChannelData(0),r=buf.getChannelData(1)
      function windowStats(from,to){
        let L=0,R=0,M=0,peak=0,high=0,prev=0
        const a=Math.round(from*rate),b=Math.round(to*rate)
        for(let i=a;i<b;i++){
          L+=l[i]**2;R+=r[i]**2;M+=((l[i]+r[i])*.5)**2
          const mono=(l[i]+r[i])*.5
          high+=(mono-prev)**2;prev=mono
          peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
        }
        const rms=v=>Math.sqrt(v/(b-a))
        return {l:rms(L),r:rms(R),mono:rms(M),peak,edge:Math.sqrt(high/(M||1))}
      }
      return Object.fromEntries(Object.entries({
        all:[0,29],v9:[.1,.18],auto:[1.2,1.28],heavy:[2.3,2.38],tail:[2.81,3.05],
        left:[3.7,3.74],right:[4.7,4.74],enemy:[5.7,5.78],
        near:[6.8,7.26],far:[8.8,9.26],evac:[10.8,11.6],breach:[12,12.8],
        ricochet:[13.4,13.6],stress:[14.1,16.1],mute:[16.31,16.78],
        reload:[16.86,17.06],pause:[17.45,17.98],open:[18.16,18.24],
        covered:[19.15,19.23],again:[20.15,20.23],
        origin:[21,21.05],arrival:[21.182,21.223],
        visor:[22.03,22.1],plate:[23.03,23.1],rotor:[24.03,24.1],panel:[25.03,25.1],
        fragment:[26,26.07],bounce:[27,27.07],step:[28,28.09]
      }).map(([name,range])=>[name,windowStats(...range)]))
    },hz)
    console.log(hz,'Hz')
    console.table(Object.fromEntries(Object.entries(offline).map(([k,v])=>[k,
      Object.fromEntries(Object.entries(v).map(([key,x])=>[key,+x.toFixed(5)]))])))
    assert.deepEqual(errors,[])
    assert.ok(Math.max(offline.mute.peak,offline.pause.peak)<.00001)
    const {all,left,right,enemy,near,far,v9,auto,heavy,tail,stress}=offline
    assert.ok(all.peak>.25&&all.peak<.99,'Pico fuera de rango')
    assert.ok(left.l>left.r*2&&right.r>right.l*2&&enemy.l>enemy.r*1.5,'Posición de las fuentes')
    assert.ok(near.mono>far.mono*1.45&&far.mono>.002,'Atenuación de la onda')
    assert.ok(heavy.mono>v9.mono&&v9.mono>auto.mono&&auto.mono>.01,'Contraste de las armas')
    assert.ok(tail.mono>.0001&&tail.mono<v9.mono*.25,'Cola de sala')
    assert.ok(stress.peak>3*stress.mono&&stress.mono>.02,'Dinámica en combate')
    assert.ok(stress.mono>(stress.l+stress.r)*.4,'Plegado a mono')
    const {origin,arrival,visor,plate,rotor,panel,fragment,bounce,step}=offline
    assert.ok(origin.l>2*origin.r&&arrival.r>arrival.l*1.3,'Cruce de izquierda a derecha')
    assert.ok(visor.edge>plate.edge*1.4&&rotor.edge>panel.edge*1.15,'Contraste del brillo de las piezas')
    assert.ok(fragment.l>fragment.r*2&&fragment.mono>bounce.mono*1.5&&step.peak>.055,'Fragmentos y apoyos')
    assert.ok(Math.min(offline.open.r,offline.again.r)>offline.covered.r*1.4,'Oclusión y salida')
    for(const name of ['evac','breach','ricochet','reload'])assert.ok(offline[name].mono>.001,name)
  }
}finally{await browser.close()}
