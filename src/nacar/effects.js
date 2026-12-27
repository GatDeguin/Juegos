import crystal from './audio/cristal.mp3'
import music from './audio/deriva.mp3'
import coast from './audio/colonia.mp3'
import exhale from './audio/aire.mp3'
import {clamp,height,maxAir} from './game.js'

// The master protects peaks. A short stereo return follows the width of the reef.
const lerp=(a,b,t)=>a+(b-a)*t
const mix=(param,value,time,tau=.06)=>param.setTargetAtTime(value,time,tau)
const panOf=x=>Math.tanh(.58*x)*.91
const rand=(a,b)=>lerp(a,b,Math.random())
export function effects(){
  const clips={},levels={music:.55,sea:.78,fx:.86}
  let ctx,out,master,score,bed,events,send,space,airflow,regulator,noise,low,theme,reef
  let muted=false,active=false,nextUpdate=0,nextPulse=0,exhaled=-1,duck=0,stroke=0,breath=0
  let lastTime=null,lastSpeed=0,decay=.046,breathTone,exhalation,cycle=0,room,boosted=false
  const gain=(value,dest)=>{
    const g=ctx.createGain();g.gain.value=value;g.connect(dest);return g
  }
  function filter(type,hz,q,dest){
    const f=ctx.createBiquadFilter()
    f.type=type;f.frequency.value=hz;f.Q.value=q;f.connect(dest)
    return f
  }
  function stereo(pan,dest){
    const p=ctx.createStereoPanner()
    p.pan.value=pan;p.connect(dest);return p
  }
  function sound(buffer,target,loop=false,rate=1,time=ctx.currentTime){
    const s=ctx.createBufferSource()
    s.buffer=buffer;s.loop=loop;s.playbackRate.value=rate
    s.connect(target);s.start(time)
    return s
  }
  async function decode(name,uri){
    const bytes=Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)),c=>c.charCodeAt(0))
    const buffer=await ctx.decodeAudioData(bytes.buffer)
    clips[name]=buffer
    if(name==='coast')sound(buffer,room,true)
    if(name==='music')sound(buffer,low,true)
  }
  function start(){
    if(!ctx){
      ctx=new AudioContext({latencyHint:'interactive'})
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-10;limiter.knee.value=8;limiter.ratio.value=10
      limiter.attack.value=.004;limiter.release.value=.23
      limiter.connect(ctx.destination)
      master=limiter
      out=gain(muted?0:.96,limiter)
      bed=gain(levels.sea,out);score=gain(levels.music,out);events=gain(levels.fx,out)
      exhalation=gain(0,bed)
      send=gain(1,events)
      const echo=ctx.createConvolver(),impulse=ctx.createBuffer(2,Math.floor(.73*ctx.sampleRate),ctx.sampleRate)
      for(let i=0;i<2;i++){
        const channel=impulse.getChannelData(i)
        for(let k=0;k<channel.length;k++){
          const t=k/ctx.sampleRate
          channel[k]=t<.021?0:rand(-1,1)*Math.exp(-t*8.7)
        }
      }
      echo.buffer=impulse;send.connect(echo)
      space=gain(.19,events)
      echo.connect(filter('lowpass',1740,.45,space))
      const n=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const v=n.getChannelData(0)
      for(let i=0;i<v.length;i++)v[i]=rand(-1,1)
      noise=n
      theme=gain(0,score)
      low=filter('lowpass',4800,.35,theme)
      reef=gain(0,bed)
      room=filter('lowpass',4900,.45,reef)
      airflow=gain(0,bed);regulator=gain(0,bed)
      const stream=sound(n,filter('bandpass',138,.63,airflow),true)
      breathTone=filter('bandpass',955,1.42,regulator)
      stream.connect(breathTone)
      stream.connect(filter('bandpass',466,2.96,gain(.79,regulator)))
      for(const [key,uri] of [['coast',coast],['music',music],['breath',exhale],['crystal',crystal]]){
        decode(key,uri).catch(()=>console.warn('No se pudo decodificar el sonido',key))
      }
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  function mute(value){
    muted=value
    if(out)mix(out.gain,value?0:.96,ctx.currentTime,.012)
  }
  // This tap contains only the game's post-limiter stereo signal. The webcam is video only.
  function capture(){
    if(!master||!ctx.createMediaStreamDestination)return null
    const target=ctx.createMediaStreamDestination()
    master.connect(target)
    return {track:target.stream.getAudioTracks()[0],close:()=>master.disconnect(target)}
  }
  function preview(enable){
    if(!ctx)return
    const now=ctx.currentTime
    if(enable){
      mix(airflow.gain,.152,now,.095)
      mix(reef.gain,.63,now,.18)
      mix(theme.gain,.625,now,.2)
      mix(room.frequency,4370,now)
      mix(low.frequency,4300,now)
      mix(space.gain,.18,now)
      play('test')
    }else{
      for(const node of [airflow,reef,theme])mix(node.gain,0,now,.04)
    }
  }
  function balance(type,value){
    levels[type]=clamp(value,0,1)
    if(ctx)mix(({music:score,sea:bed,fx:events})[type].gain,levels[type],ctx.currentTime,.03)
  }
  function envelope(dest,amp,pan,t,rise,duration){
    const p=stereo(pan,dest),v=gain(.00001,p)
    v.gain.setValueAtTime(.00001,t)
    v.gain.linearRampToValueAtTime(amp,t+rise)
    v.gain.exponentialRampToValueAtTime(.00001,t+duration)
    return v
  }
  function tone(from,to,duration,amp,pan=0,delay=0,attack=.008){
    const t=ctx.currentTime+delay,o=ctx.createOscillator()
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration)
    o.connect(envelope(send,amp,pan,t,attack,duration));o.start(t);o.stop(t+duration+.015)
  }
  function swish(hz,to,amp,pan,seconds,delay=0){
    const t=ctx.currentTime+delay
    const v=envelope(send,amp,pan,t,seconds*.18,seconds)
    const f=filter('bandpass',hz,.84,v)
    f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(to,t+seconds)
    const s=sound(noise,f,false,rand(.88,1.12),t)
    s.stop(t+seconds+.02)
  }
  // Stick-slip friction under load. The two hinges have different resonances
  // and move together in short, irregular bursts as the lid gains momentum.
  function friction(hz,seconds,amp,pan,delay=0){
    const t=ctx.currentTime+delay
    const body=filter('lowpass',1150,.67,envelope(send,amp,pan,t,.07*seconds,seconds))
    const o=ctx.createOscillator()
    o.type='triangle'
    const scratch=filter('bandpass',hz*3,4.2,gain(.86,body))
    const grit=sound(noise,scratch,false,1,t)
    for(const [a,p] of [[0,.76],[.07,.91],[.13,1.14],[.22,1.04],[.36,1.21],[.59,.87],[.71,.98],[1,.65]]){
      const f=hz*p*rand(.91,1.09)
      o.frequency.linearRampToValueAtTime(f,t+a*seconds)
      scratch.frequency.linearRampToValueAtTime(f*3.27,t+a*seconds)
    }
    o.connect(body);o.start(t);o.stop(t+seconds);grit.stop(t+seconds)
  }
  function bubbles(count,pan,amp,delay=0){
    for(let i=0;i<count;i++){
      const hz=rand(202,810)*(1+.42*i/count)
      tone(hz,hz*rand(1.44,1.93),rand(.083,.205),rand(.53,1)*amp,
        clamp(pan+rand(-.2,.2),-1,1),delay+i*rand(.03,.055),.004)
    }
  }
  // All offsets are in decoded seconds. These four attacks share a file so
  // each cue can be triggered without starting a new decoder or waiting on I/O.
  function touch(section,volume,pan,rate=1,after=0){
    if(!clips.crystal)return
    const source=ctx.createBufferSource()
    source.buffer=clips.crystal;source.playbackRate.value=rate
    const p=stereo(pan,send)
    const color=section===3?filter('lowpass',5450,.48,p):p
    source.connect(gain(volume,color))
    source.start(ctx.currentTime+after,[0,1,2,2.5][section],[.92,.87,.48,2.49][section])
  }
  function play(event,g,obj){
    if(!ctx||muted)return
    const pan=obj&&g?panOf(obj.x-g.x):0
    const now=ctx.currentTime
    if(event==='pearl'||event==='won'){
      const finish=event==='won',center=!!obj?.perfect
      const quality=center?1:.78
      const pitch=rand(.944,1.02)*(1+.014*Math.min(8,g?.chain||0))
      const f=642*pitch
      touch(center||finish?0:2,.48,pan,pitch)
      touch(1,.21,-pan*.72,rand(.88,1.08),.051)
      tone(f*1.01,f,.75,.066*quality,pan,0,.006)
      tone(f*2.44,f*2.39,.38,.019,-pan,.017)
      tone(f*1.495,f*1.49,1.09,.034*quality,pan,.054)
      swish(762,125,.36,pan,.44)
      duck=now+.29
      if(finish){
        touch(3,.61,0,.84,.078)
        touch(2,.41,.38,.83,.22)
        bubbles(9,-.16,.032,.12)
        decay=.52
      }
    }
    if(event==='wedge'||event==='give'||event==='snap'){
      // Damped, inharmonic modes of iron. The last break throws the sound to the left.
      const snap=event==='snap',insert=event==='wedge'
      const amp=snap?1:insert?.52:.73,side=snap?-.16:.12
      const body=(insert?424:337-23*(g.chest.strokes-1))*rand(.97,1.03)
      for(const [ratio,a,d] of [[1,.11,.65],[1.58,.073,.54],[2.76,.051,.58],[4.43,.027,.27]]){
        tone(body*ratio,body*ratio*.963,d*amp,a*amp,side,0,.0018)
      }
      swish(2470,450,.56*amp,side,.091)
      swish(463,81,.71*amp,side,.26,.028)
      if(snap){
        tone(159,43,.46,.21,side)
        swish(3100,245,.45,-.28,.35,.079)
        bubbles(10,-.28,.029,.12)
        swish(330,84,.57,-.41,.36,.68)
        tone(167,80,.25,.058,-.41,.686)
        duck=now+.68
      }
    }
    if(event==='strain'||event==='creak'){
      const lid=event==='creak'
      const hz=lid?154:284+g.chest.strokes*36
      swish(595,1477,.34,.23,.23)
      for(let i=0;i<7;i++){
        const a=hz*(1+.062*i)*rand(.89,1.1)
        const t=.024*i+rand(0,.012)
        tone(a,.86*a,.077,rand(.019,.044),.19,t,.003)
        swish(1870,321,.22,.13,.052,t)
      }
    }
    if(event==='hinges'){
      duck=now+.94
      friction(132,.84,.138,-.32)
      friction(179,.68,.071,.38,.116)
      friction(103,.74,.109,.2,.41)
      for(const t of [.04,.105,.238,.26,.29,.478,.591,.82]){
        swish(rand(380,870),163,rand(.09,.23),.2,.21,t)
      }
      swish(116,358,.67,0,1.07)
      bubbles(13,-.4,.027,.16);bubbles(9,.39,.019,.47)
      tone(147,56,.42,.14,0,1.2)
      swish(605,95,.56,-.14,.32,1.21)
      for(let i=0;i<7;i++)touch(2,rand(.075,.15),rand(-.7,.7),rand(.8,1.5),1.24+rand(0,.43))
    }
    if(event==='start'||event==='air'){
      swish(300,70,.66,pan,.78)
      bubbles(event==='air'?14:8,pan,.043,.035)
      if(event==='air'){
        touch(1,.73,pan,.89)
        touch(2,.39,-pan,.95,.27)
        swish(2370,590,1.06,pan,.27,.06)
        touch(2,.43,pan,.81,1.18)
      }
    }
    if(event==='miss'){swish(400,94,.34,pan,.65);tone(247,142,.46,.066,pan)}
    if(event==='zone'){swish(105,410,.47,-.42,.95);swish(282,130,.39,.52,.92,.23)}
    if(event==='sting'){
      tone(154,41,.62,.23,pan);swish(1780,184,.61,pan,.44)
      for(let i=0;i<6;i++)swish(rand(1450,3800),420,.24,pan,.088,.031*i)
      duck=now+.72
    }
    if(event==='low'){
      tone(368,335,.36,.074);tone(368,335,.27,.047,0,.3)
    }
    if(event==='lost'){decay=.38;tone(179,54,1.27,.138);swish(290,70,.53,0,1.45)}
    if(event==='ui')tone(675,960,.117,.038)
    if(event==='test'){play('pearl');bubbles(4,.49,.05,.28)}
  }
  function ambient(t,g,fast=false){
    if(!ctx)return
    const now=ctx.currentTime
    if(t==null||!g){
      if(active)for(const node of [theme,reef,regulator,airflow,exhalation])mix(node.gain,0,now,node===theme||node===reef?decay:.046)
      decay=.046
      active=false;nextUpdate=0;lastTime=null
      return
    }
    if(!active){
      if(t<.4){stroke=0;cycle=0;breath=0;exhaled=-1;nextPulse=0;lastSpeed=0;duck=0;boosted=false}
      mix(exhalation.gain,1,now)
      active=true
    }
    if(now<nextUpdate)return
    nextUpdate=now+.032
    const dt=lastTime==null?0:clamp(t-lastTime,0,.22)
    lastTime=t
    const deep=clamp((g.depth-6)/16,0,1),tension=g.chest?0:1-clamp(g.air/(.34*maxAir),0,1)
    const effort=g.chest?0:clamp((g.speed-3.15)/2.6,0,1)
    const rate=1+effort*.18+tension*.27
    const moving=g.chest?0:Math.min(1,Math.hypot(g.vx,g.vy)/10)
    breath+=dt*rate/4.9
    g.respiration=breath
    const phase=breath%1,inhale=Math.sin(Math.PI*clamp(phase/.416,0,1))**1.28
    const flutter=1+.064*Math.sin(t*30)+.083*Math.sin(t*16)
    mix(regulator.gain,.117*inhale*flutter,now,.062)
    mix(breathTone.frequency,910+156*inhale+89*Math.sin(t*.72)-155*deep,now,.09)
    mix(airflow.gain,.094+.119*effort+.068*moving,now,.12)
    mix(reef.gain,.69-.32*deep,now,.68)
    mix(room.frequency,4900-3100*deep,now,.65)
    mix(low.frequency,4700-2550*deep,now,.75)
    mix(theme.gain,(.625+.13*deep)*(1-.28*tension)*(now<duck?.54:1),now,now<duck?.04:.33)
    mix(space.gain,.145+.22*(g.zone===1?1:.4*deep),now,.4)
    if(muted)return
    if(phase>.441&&exhaled!==Math.floor(breath)){
      exhaled=Math.floor(breath)
      if(clips.breath){
        const p=stereo(rand(-.16,.16),exhalation)
        p.pan.setValueAtTime(p.pan.value,now)
        p.pan.linearRampToValueAtTime(rand(-.48,.48),now+1.9/rate)
        sound(clips.breath,gain(.263,p),false,rate*rand(.96,1.04))
      }
      bubbles(6,-.12,.016,.44)
    }
    if(!boosted&&fast&&g.speed>lastSpeed)swish(210,481,.32,0,.69)
    boosted=fast
    lastSpeed=g.speed
    if(g.chest)return
    cycle=g.stroke/Math.PI
    if(Math.floor(cycle)>stroke){
      stroke=Math.floor(cycle)
      swish(rand(270,336),95,.14+.18*effort+.24*moving,stroke%2?.61:-.61,.52)
    }
    // Nearby air and jellyfish have contrasting signatures. Limit repeats per pass.
    if(now>=nextPulse){
      let target=null,distance=7
      for(const o of g.objects){
        if(o.done||o.kind==='pearl'||o.z<g.distance||o.z-g.distance>6.6)continue
        const dx=o.x-g.x,dy=height(o,t)-g.y
        const range=Math.hypot(dx,dy,o.z-g.distance)
        if(range<distance){distance=range;target=o}
      }
      if(target){
        const dx=target.x-g.x,dy=height(target,t)-g.y,dz=target.z-g.distance
        const pan=panOf(dx),strength=clamp(1-distance/7,.07,1)
        // Project velocity onto the line of sight. Slightly exaggerate the
        // pitch variation at game scale so an approaching warning is legible.
        const radial=clamp((g.vx*dx+g.vy*dy+g.speed*dz)/Math.max(.1,distance),-10,10)
        const pitch=1+radial*.009+clamp(dy*.024,-.074,.074)
        if(target.kind==='air'){
          bubbles(4,pan,.038*strength)
          tone(704*pitch,1025*pitch,.39,.048*strength,pan)
        }else{
          tone((123+g.speed*5)*pitch,70*pitch,.44,.113*strength,pan)
          swish(850,255,.29*strength,pan,.35)
        }
        nextPulse=now+.88-.54*strength
      }
    }
  }
  return {start,mute,preview,capture,balance,play,ambient,ready:()=>Object.keys(clips).length}
}
