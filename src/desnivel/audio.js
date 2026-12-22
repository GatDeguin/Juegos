import {stairs,deck,bank} from './race.mjs'
export class RideAudio{
  enable(){
    if(!this.ctx){
      const a=this.ctx=new AudioContext()
      const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
      const vals=noise.getChannelData(0)
      for(let i=0;i<vals.length;i++)vals[i]=Math.random()*2-1
      this.volume=a.createGain();this.volume.gain.value=.32
      this.bus=a.createDynamicsCompressor()
      this.bus.threshold.value=-11;this.bus.ratio.value=5;this.bus.knee.value=7
      this.bus.attack.value=.004;this.bus.release.value=.14
      this.volume.connect(this.bus).connect(a.destination)
      this.noise=noise
      this.room=a.createGain();this.room.gain.value=0
      const echo=a.createDelay(.22),diffuse=a.createBiquadFilter()
      echo.delayTime.value=.105;diffuse.frequency.value=1190
      this.volume.connect(echo).connect(diffuse).connect(this.room).connect(this.bus)
      this.wind=this.layer(noise,440)
      this.road=this.layer(noise,150)
      this.rumble=this.layer(noise,115)
      this.rotor=this.layer(noise,2400,'bandpass')
      this.crowd=this.layer(noise,930,'bandpass')
      this.bell=this.layer(noise,233,'bandpass')
    }
    this.ctx.resume().catch(()=>{})
  }
  layer(buffer,hz,type='lowpass'){
    const a=this.ctx,n=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
    gain.gain.value=0;filter.type=type;filter.frequency.value=hz
    const pan=a.createStereoPanner()
    n.buffer=buffer;n.loop=true;n.connect(filter).connect(gain).connect(pan).connect(this.volume);n.start(0,Math.random())
    return {gain:gain.gain,hz:filter.frequency,pan:pan.pan}
  }
  drive(r){
    if(!this.ctx)return
    const now=this.ctx.currentTime,v=r?r.v/20:0
    const s=r?.s||0,rolling=r&&!r.air?v:0
    const steps=stairs(s),wood=deck(s)||bank(s,r?.x||0)>0
    const tunnel=s>=900&&s<1024
    const thump=.5+.5*Math.cos(s*(steps?4:wood?2:3)*Math.PI)
    this.wind.gain.setTargetAtTime(v*(tunnel?.21:r?.air?.52:.41),now,.06)
    this.wind.hz.setTargetAtTime(240+v*(tunnel?690:1250),now,.04)
    this.road.gain.setTargetAtTime(rolling*(steps?.66:wood?.32:.48),now,.03)
    this.road.hz.setTargetAtTime(r?.brake>.1?1160:steps?650:wood?190:370,now,.025)
    this.rumble.gain.setTargetAtTime(rolling*(steps?1.1:wood?.93:.41)*(.25+.75*thump),now,.012)
    this.rumble.hz.setTargetAtTime((steps?135:wood?95:68)+v*57,now,.02)
    if(!this.room)return
    const crowd=r?Math.min(1,Math.max(0,(s-1192)/56)):0
    const dx=s-756,range=1/(1+(dx/12)**2)
    this.room.gain.setTargetAtTime(r?tunnel?.37:s>380&&s<480?.19:.035:0,now,.14)
    this.rotor.gain.setTargetAtTime((r?.brake||0)*rolling*.135,now,.018)
    this.rotor.hz.setTargetAtTime(1150+1500*v,now,.024)
    this.road.pan.setTargetAtTime((r?.lean||0)*.45,now,.05)
    this.crowd.gain.setTargetAtTime(crowd*(.23+.043*Math.sin(now*17)+.07*Math.cos(now*4)),now,.1)
    this.crowd.pan.setTargetAtTime(.38*Math.sin(s*.22),now,.11)
    this.bell.gain.setTargetAtTime(range*.69,now,.04)
    this.bell.pan.setTargetAtTime(Math.tanh(dx*.18),now,.048)
    this.bell.hz.setTargetAtTime(360-63*v*Math.tanh(dx/5),now,.027)
    if(!r){this.joint=null;return}
    const joint=steps?Math.floor(s*2):wood?Math.floor(s*5):Math.floor(s/2)
    if(!r.air&&this.joint!=null&&joint!==this.joint&&r.v>2){
      this.hit((steps?510:wood?840:1420)*(1+.12*Math.sin(joint*17)),steps?.061:.029,
        v*(steps?.36:wood?.105:.071),r.lean*.5)
    }
    this.joint=joint
  }
  hit(hz,duration,strength,side=0){
    const a=this.ctx
    if(!a||a.state!=='running')return
    const t=a.currentTime,n=a.createBufferSource(),g=a.createGain(),filter=a.createBiquadFilter(),p=a.createStereoPanner()
    filter.type='bandpass';filter.frequency.value=hz;p.pan.value=side
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(strength,t+.002)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    n.buffer=this.noise;n.connect(filter).connect(g).connect(p).connect(this.volume)
    n.start(t,Math.random());n.stop(t+duration)
  }
  note(hz,len,wait=0,volume=.36){
    const a=this.ctx
    if(!a||a.state==='suspended')return
    const n=a.createOscillator(),g=a.createGain(),t=a.currentTime+wait
    n.frequency.value=hz;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+len)
    n.connect(g).connect(this.volume);n.start(t);n.stop(t+len)
  }
  cue(event,r){
    if(event==='slide'){
      const pan=(r.fall?.side||0)*.43
      this.hit(126,.27,2.3,pan)
      this.hit(1290,.47,.87,pan)
      this.hit(3140,.25,.45,-pan)
      this.note(92,.21,0,.55)
      this.note(418,.17,.063,.14)
    }
    if(event==='preload'){this.note(121,.17,0,.4);this.note(190,.11,.043,.12)}
    if(event==='fall'&&r?.fall?.kind==='drop'){
      this.hit(540,.27,.66)
      this.hit(303,.62,.71)
      return
    }
    if(event==='land'||event==='fall'){
      const force=event==='land'?.19+.78*(r?.impact??.75):1
      this.note(event==='land'?76:49,.34,0,.89*force)
      this.hit(218,.24,1.9*force)
      this.hit(deck(r?.s||0)?920:1680,.16,.91*force)
      this.note(147,.12,.062,.18*force)
    }
    if(event==='gate'||event==='finish'||event==='tram')this.note(880,.36)
    if(event==='tram'){this.note(902,.64,.16,.22);this.note(1322,.47,.16,.12)}
    if(event==='jump')this.note(295,.24,0,.12)
    if(event==='finish')[988,1175,1480].forEach((f,i)=>this.note(f,.72,.13*(i+1)))
  }
}
