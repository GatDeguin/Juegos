import {physics} from './ragdoll.js'
import {gates} from './route.js'
import {stance} from './stance.js'
import recording from './rodaje.wav'

// El final de la toma contiene el contacto seco. Para el rodamiento se
// solapan 320 ms del extremo inicial con el final de la parte continua.
function rollingLoop(c,sample){
  const n=t=>Math.round(t*sample.sampleRate)
  const raw=sample.getChannelData(0),start=n(.36),length=n(4.32),fade=n(.32)
  const loop=c.createBuffer(1,length,sample.sampleRate)
  const a=loop.getChannelData(0)
  a.set(raw.subarray(start+fade,start+fade+length))
  for(let i=0;i<fade;i++){
    const phase=Math.PI*.5*i/fade
    a[length-fade+i]=a[length-fade+i]*Math.cos(phase)+raw[start+i]*Math.sin(phase)
  }
  return loop
}

const clamp=x=>Math.max(0,Math.min(1,x))
const joints=[443,489,1138,1190,1640,1799]
const approach=(p,value,t,tau=.064)=>p.setTargetAtTime(value,t,tau)

// Solo se crea un contexto tras una interacción del jugador.
export class Audio {
  enabled=true
  volume=.8
  previous=null
  level(value){
    this.volume=clamp(value)
    if(this.master)approach(this.master.gain,this.enabled?this.volume**1.4:0,this.ctx.currentTime,.018)
  }
  // Salida exclusiva del juego, después de la compresión. Nunca se captura
  // el micrófono ni el audio del sistema.
  capture(){
    if(!this.ctx?.createMediaStreamDestination||!this.enabled||!this.volume)return null
    const output=this.ctx.createMediaStreamDestination()
    this.limit.connect(output)
    return {track:output.stream.getAudioTracks()[0],release:()=>this.limit.disconnect(output)}
  }
  start(){
    if(!this.enabled||!window.AudioContext)return
    if(this.ctx){this.ctx.resume();return}
    const c=this.ctx=new AudioContext()
    this.master=c.createGain();this.master.gain.value=this.volume**1.4
    this.limit=c.createDynamicsCompressor()
    this.limit.threshold.value=-11;this.limit.knee.value=9
    this.limit.ratio.value=5;this.limit.attack.value=.004;this.limit.release.value=.13
    this.master.connect(this.limit).connect(c.destination)
    const echo=c.createDelay(.3),bounce=c.createGain(),wall=c.createBiquadFilter()
    this.send=c.createGain();this.send.gain.value=0
    echo.delayTime.value=.073;bounce.gain.value=.31
    wall.frequency.value=2100
    const left=c.createStereoPanner(),right=c.createStereoPanner(),early=c.createDelay(.1)
    early.delayTime.value=.026;left.pan.value=-.76;right.pan.value=.67
    this.send.connect(early).connect(left).connect(this.master)
    this.send.connect(echo).connect(wall).connect(right).connect(this.master)
    wall.connect(bounce).connect(echo)
    const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate),arr=buf.getChannelData(0)
    for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1
    this.noise=buf
    const layer=(mode,freq,side=0,source=buf,offset=0)=>{
      const noise=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
      noise.buffer=source;noise.loop=true
      filter.type=mode;filter.frequency.value=freq
      gain.gain.value=0
      const pan=c.createStereoPanner()
      pan.pan.value=side
      noise.connect(filter).connect(gain).connect(pan).connect(this.master)
      pan.connect(this.send)
      noise.start(0,offset)
      return {noise,filter,gain:gain.gain,pan:pan.pan}
    }
    this.streamers=[layer('bandpass',1200,-.84,buf,.271),layer('bandpass',910,.84,buf,1.43)]
    this.gravel=layer('highpass',3800,.3,buf,2.49)
    this.air=layer('lowpass',330,-.52)
    this.wind=layer('lowpass',380,.52,buf,.672)
    this.wheel=layer('bandpass',125,0,buf,1.26)
    this.skid=layer('bandpass',1560,0,buf,.43)
    this.skid.filter.Q.value=2.4
    this.breakers=layer('bandpass',530,.78,buf,1.8)
    this.hiss=layer('highpass',4300,-.7,buf,1.01)
    this.body=layer('bandpass',185,0,buf,.193)
    this.body.filter.Q.value=3
    this.rubber=layer('bandpass',670,0,buf,1.33)
    this.rubber.filter.Q.value=13
    this.sole=layer('bandpass',1250,.58,buf,2.14)
    this.sole.filter.Q.value=.69
    this.ready=c.decodeAudioData(recording.slice().buffer).then(sample=>{
      this.sample=sample
      const loop=rollingLoop(c,sample)
      this.front=layer('lowpass',4200,-.18,loop)
      this.rear=layer('lowpass',2500,.15,loop,1.9)
    }).catch(()=>{this.sample=null})
  }
  toggle(){
    this.enabled=!this.enabled
    if(this.enabled)this.start()
    this.level(this.volume)
  }
  update(r,speed=1){
    if(!this.ctx)return
    const t=this.ctx.currentTime, k=r?r.v/25:0
    if(!r){
      this.previous=null
      for(const layer of [...this.streamers,this.gravel,this.air,this.wind,this.wheel,this.skid,this.breakers,this.body,this.hiss,this.rubber,this.sole,this.front,this.rear]){
        if(layer)approach(layer.gain,0,t,.026)
      }
      approach(this.send.gain,0,t,.022)
      return
    }
    const {s,brake,tuck}=r,slide=r.slide||0,force=r.load??r.steer
    const hit=r.fall&&physics(r.fall).contacts[0]
    const scrape=hit?clamp((r.t-r.fall.t-hit.t)*15)*clamp(1.56-r.t+r.fall.t):0
    const pitch=Math.sqrt(speed),grit=r.edge?1:0
    const cover=clamp(Math.max(Math.min(s-441,493-s),Math.min(s-1135,1193-s))/5)
    const gust=.89+.1*Math.sin(.122*s)+.06*Math.sin(.42*s)
    const flow=k*k*(1-.46*tuck)*(1-.45*cover)*gust
    const airHz=(290+490*k)*(1-.23*tuck)*pitch
    // Air from each fabric panel sweeps independently, even on a miss.
    let next=gates[0]
    for(const gate of gates)if(Math.abs(gate.s-s)<Math.abs(next.s-s))next=gate
    for(let i=0;i<2;i++){
      const side=i?1:-1,dx=next.x+side*next.half-(r.x||0),dz=next.s-s
      const d=Math.hypot(dx,dz,.57),pass=dz/d,sheet=this.streamers[i]
      const flutter=.7+.26*Math.sin((r.t??t)*41+i*3)+.16*Math.sin((r.t??t)*78+i)
      approach(sheet.gain,k*.21*flutter/(1+.72*d*d),t,.017)
      approach(sheet.filter.frequency,pitch*(1120+615*pass+120*flutter),t,.018)
      approach(sheet.pan,.85*dx/d,t,.016)
    }
    const load=Math.min(1,Math.abs(force))
    approach(this.gravel.gain,k*(.007+.056*grit+.018*load*brake)*(.7+.3*Math.cos(s*4.72)),t,.018)
    approach(this.gravel.pan,.71*force,t,.024)
    approach(this.gravel.filter.frequency,(3500+770*k-1300*grit)*pitch,t)
    approach(this.air.gain,flow*(.35+.09*force),t,.11)
    approach(this.wind.gain,flow*(.35-.09*force),t,.11)
    approach(this.air.filter.frequency,airHz,t,.1)
    approach(this.wind.filter.frequency,airHz*1.14,t,.1)
    approach(this.hiss.gain,.012*flow*(1+Math.abs(force)),t)
    approach(this.send.gain,.036+.48*cover,t,.06)
    approach(this.breakers.gain,(1-cover)*(.034+.132*clamp((s/1750)**4))*(.78+.22*Math.sin(t*1.43)),t,.2)

    // El eje delantero carga al frenar. Los dos ejes tienen velocidades
    // levemente distintas para evitar que se perciba el período de la toma.
    if(this.front){
      const roll=Math.sqrt(k)*(.88+.18*grit)
      const rate=(.41+.86*k)*pitch
      approach(this.front.noise.playbackRate,rate*(1+.015*force),t)
      approach(this.rear.noise.playbackRate,rate*(.94-.024*force),t)
      approach(this.front.gain,roll*(1+.24*brake),t)
      approach(this.rear.gain,roll*(.85-.35*slide),t)
      approach(this.front.pan,-.16+.34*force,t)
      approach(this.rear.pan,.16-.32*force,t)
    }
    const texture=.89+.09*Math.sin(s*1.12)+.07*Math.sin(s*2.71)
    const push=stance(r).push
    const friction=brake*Math.sqrt(k)*(.35-.19*slide)+push*.13
    approach(this.sole.gain,friction*texture,t,.021)
    approach(this.sole.filter.frequency,(680+1580*k+119*Math.sin(s*7))*pitch,t,.028)
    approach(this.wheel.gain,k*texture*((this.front ? .19 : .51)+.24*grit),t)
    approach(this.wheel.filter.frequency,(90+k*188)*pitch,t)
    approach(this.wheel.noise.playbackRate,(.48+k*.83)*pitch,t)
    approach(this.skid.gain,k*(brake*.19+slide*.31+grit*.16+.021*Math.abs(force))+r.shake*.12+scrape*.23,t,.035)
    approach(this.skid.filter.frequency,(880+680*k+slide*310)*pitch,t,.04)
    approach(this.skid.pan,force*.62+scrape*(r.fall?.side||0)*.49,t,.04)
    approach(this.rubber.gain,k*slide*.43,t,.026)
    approach(this.rubber.filter.frequency,(465+510*k+64*Math.sin(2.8*s))*pitch,t,.023)
    approach(this.rubber.pan,-force*.61,t,.04)
    approach(this.body.filter.frequency,(84+125*k)*pitch,t,.028)
    approach(this.body.gain,k*(.12+.22*Math.abs(force)+.54*r.shake),t,.045)
    if(r.v>0&&this.previous!==null&&s>this.previous&&s-this.previous<6){
      for(const joint of joints)if(this.previous<joint&&s>=joint){
        this.clack(.35*k,-.2,t,pitch)
        this.clack(.28*k,.2,t+.77/(r.v*speed),pitch*.87)
      }
    }
    this.previous=s
  }
  clack(power,side,t,rate){
    if(!this.sample||!this.enabled)return
    const c=this.ctx,hit=c.createBufferSource(),env=c.createGain(),pan=c.createStereoPanner()
    hit.buffer=this.sample;hit.playbackRate.value=rate
    pan.pan.value=side
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(power,t+.005)
    env.gain.setTargetAtTime(0,t+.11/rate,.034)
    hit.connect(env).connect(pan).connect(this.master);pan.connect(this.send)
    hit.start(t,5.35,.24)
    const deck=c.createOscillator(),body=c.createGain()
    deck.frequency.setValueAtTime(174*rate,t);deck.frequency.exponentialRampToValueAtTime(68*rate,t+.081)
    body.gain.setValueAtTime(0,t);body.gain.linearRampToValueAtTime(power*.17,t+.003)
    body.gain.exponentialRampToValueAtTime(.0001,t+.143)
    deck.connect(body).connect(pan);deck.start(t);deck.stop(t+.147)
  }
  touch(name,{side,impact}){
    const force=clamp(.47+.15*impact)
    if(name==='land')this.cue(name,force,side)
    else if(this.ctx&&this.enabled)this.clack(.51*force,side*.71,this.ctx.currentTime,.89)
  }
  cue(type,power=1,side=0){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,a=c.createOscillator(),g=c.createGain(),t=c.currentTime
    const [f1,f2,dur]=({pass:[670,1470,.23],crash:[145,44,.22],start:[800,930,.35],
      count:[500,500,.12],finish:[460,1630,.63]})[type]||[350,130,.16]
    const pan=c.createStereoPanner()
    pan.pan.value=side*.66
    pan.connect(this.master);pan.connect(this.send)
    if(type==='pass'){
      const rush=c.createBufferSource(),f=c.createBiquadFilter(),gain=c.createGain()
      rush.buffer=this.noise;f.type='bandpass';f.Q.value=.85
      f.frequency.setValueAtTime(1800,t);f.frequency.exponentialRampToValueAtTime(270,t+.22)
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.29,t+.029)
      gain.gain.exponentialRampToValueAtTime(.001,t+.25)
      rush.connect(f).connect(gain).connect(pan);rush.start(t,.28);rush.stop(t+.28)
    }
    if(type==='land'){
      this.clack(.79*power,side*.54,t,.61)
      this.clack(.2,-side*.89,t+.25,.76)
      a.frequency.setValueAtTime(106,t);a.frequency.exponentialRampToValueAtTime(34,t+dur)
    }
    if(type==='crash'||type==='edge'){
      this.clack(power*.87,side*.75,t,.83+power*.16)
      if(type==='crash'){
        // A hollow first knock, then the cone tumbling away from the wheels.
        this.clack(power*.37,side*.92,t+.071+.086*power,.89)
        this.clack(power*.16,side,t+.173+.115*power,.62)
      }
      const burst=c.createBufferSource(),hit=c.createGain(),f=c.createBiquadFilter()
      burst.buffer=this.wheel.noise.buffer;burst.playbackRate.value=.72+.42*power
      f.type='lowpass';f.frequency.setValueAtTime(type==='edge'?1700:3400,t)
      f.frequency.exponentialRampToValueAtTime(130,t+.19)
      hit.gain.setValueAtTime(.57*power,t);hit.gain.exponentialRampToValueAtTime(.001,t+.29)
      burst.connect(f).connect(hit).connect(pan);burst.start(t,Math.random());burst.stop(t+.3)
    }
    a.type=type==='crash'?'triangle':'sine'
    if(type!=='land'){a.frequency.setValueAtTime(f1,t);a.frequency.exponentialRampToValueAtTime(f2,t+dur)}
    const amplitude=type==='pass'?.073:type==='crash'?.27:.142
    g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(amplitude*power,t+.009);g.gain.exponentialRampToValueAtTime(.001,t+dur)
    a.connect(g).connect(pan);a.start(t);a.stop(t+dur+.01)
  }
}
