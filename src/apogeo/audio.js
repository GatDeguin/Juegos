import {audioBuffer} from './load.js'
// Suit audio stays close to the listener. Impacts reach the helmet through
// solid contact. Only the landing scene has an exterior air / water bed.
const limit=(n,scale=1)=>Math.min(scale,Math.max(0,n))
const vary=()=>.945+Math.random()*.11
const level=(param,v,t,tau=.04)=>param.setTargetAtTime(v,t,tau)
export class LifeSupport{
 constructor(){this.enabled=true;this.music=56;this.fx=84}
 mix({music,fx}){
  this.music=music;this.fx=fx
  if(!this.ctx)return
  const t=this.ctx.currentTime
  level(this.musicBus.gain,this.music/100,t)
  level(this.fxBus.gain,this.fx/100,t)
 }
 start(){
  if(!window.AudioContext)return
  if(this.ctx){this.ctx.resume();this.loadTracks();return}
  this.tracks=new Map()
  const a=this.ctx=new AudioContext({latencyHint:'interactive'})
  const out=this.master=a.createGain()
  out.connect(a.destination);out.gain.value=this.enabled?.89:0
  const limiter=a.createDynamicsCompressor()
  limiter.threshold.value=-11;limiter.knee.value=8;limiter.ratio.value=6
  limiter.attack.value=.004;limiter.release.value=.18;limiter.connect(out)
  const fx=this.fxBus=a.createGain(),music=this.musicBus=a.createGain()
  fx.gain.value=this.fx/100;music.gain.value=this.music/100
  fx.connect(limiter);music.connect(limiter)
  const pan=this.pan=a.createStereoPanner()
  pan.connect(fx)
  // Two short, damped early reflections. No feedback or long exterior echo.
  const wall=a.createBiquadFilter()
  wall.type='lowpass';wall.frequency.value=2150;pan.connect(wall)
  for(const [s,amp,side] of [[.012,.16,-.39],[.024,.084,.49]]){
   const d=a.createDelay(.1),g=a.createGain(),p=a.createStereoPanner()
   d.delayTime.value=s;g.gain.value=amp;p.pan.value=side
   wall.connect(d).connect(g).connect(p).connect(fx)
  }
  const buffer=this.buffer=a.createBuffer(1,Math.ceil(a.sampleRate*4.37),a.sampleRate)
  const raw=buffer.getChannelData(0)
  for(let i=0;i<raw.length;i++)raw[i]=2*Math.random()-1
  const noise=(freq,q,bus=fx)=>{
   const src=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
   filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
   src.buffer=buffer;src.loop=true
   src.connect(filter).connect(gain).connect(bus)
   gain.gain.value=0;src.start(0,Math.random()*3)
   return {amp:gain.gain,hz:filter.frequency}
  }
  this.hull=noise(115,.64)
  this.hiss=noise(1500,.7)
  this.turbulence=noise(345,.54)
  this.engine=this.ctx.createStereoPanner()
  this.engine.connect(fx)
  this.prop=noise(87,4.5,this.engine)
  for(const name of ['control','tripulacion'])
   this.tracks.set(name,b=>{this[name]=b})
  this.vent=noise(303,.72)
  this.jet=noise(159,.54)
  this.contact=noise(2280,1.3,pan)
  this.servo=noise(320,2.4,pan)
  this.surf=noise(680,.46)
  this.wind=noise(1610,.52)
  this.shore=a.createStereoPanner();this.shore.connect(fx)
  this.foam=noise(2680,.7,this.shore)
  this.motor=a.createOscillator();this.motor.type='triangle'
  this.power=a.createGain();this.power.gain.value=0
  this.motor.connect(this.power).connect(pan);this.motor.start()
  this.air=this.loop('traje',fx,82)
  this.score=this.loop('orbita',music)
  this.loadTracks()
  this.nextSpark=this.nextLow=this.nextTick=0
  this.x=this.y=0
 }
 loadTracks(){
  if(this.loading||!this.tracks.size)return
  // Retain only unsuccessful tracks for the next explicit start/unmute.
  this.loading=Promise.all([...this.tracks].map(async([name,install])=>{
   try{
    install(await audioBuffer(this.ctx,name))
    this.tracks.delete(name)
   }catch{console.warn('Audio no disponible',name)}
  })).finally(()=>{this.loading=null})
 }
 async readyForRadio(){
  if(!this.loading||!this.enabled||!this.fx||this.control&&this.tripulacion)return
  // Leave the controls and captions usable if the connection stalls.
  let timer
  try{await Promise.race([this.loading,new Promise(done=>{timer=setTimeout(done,2600)})])}
  finally{clearTimeout(timer)}
 }
 loop(name,bus,highpass){
  const a=this.ctx,src=a.createBufferSource(),g=a.createGain()
  src.loop=true;g.gain.value=0
  if(highpass){
   const hp=a.createBiquadFilter()
   hp.type='highpass';hp.frequency.value=highpass
   src.connect(hp).connect(g)
  }else src.connect(g)
  g.connect(bus)
  this.tracks.set(name,b=>{src.buffer=b;src.start()})
  return {amp:g.gain,speed:src.playbackRate}
 }
 toggle(){
  this.enabled=!this.enabled;this.start()
  if(this.master)level(this.master.gain,this.enabled?.89:0,this.ctx.currentTime,.015)
 }
 // A short swept mechanical resonance or a filtered impact, using one shared
 // noise buffer. The audio clock determines all transients, including latches.
 pulse(freq,end,amp,duration,delay=0,bus=this.pan,noise=false){
  const a=this.ctx,t=a.currentTime+delay,g=a.createGain()
  const s=noise?a.createBufferSource():a.createOscillator()
  let f=s
  if(noise){
   s.buffer=this.buffer;f=a.createBiquadFilter()
   f.type='bandpass';f.Q.value=.94;s.connect(f)
  }
  f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+duration)
  g.gain.setValueAtTime(.00001,t)
  g.gain.exponentialRampToValueAtTime(amp,t+Math.min(.006,duration*.1))
  g.gain.exponentialRampToValueAtTime(.00001,t+duration)
  f.connect(g).connect(bus)
  if(noise)s.start(t,Math.random()*3)
  else s.start(t)
  s.stop(t+duration+.002)
 }
 latch(weight=1,delay=0){
  const f=vary()
  this.pulse(208*f,68*f,.22*weight,.17,delay)
  this.pulse(2900*f,470,.74*weight,.077,delay,this.pan,true)
  this.pulse(850*f,710*f,.053*weight,.116,delay+.014)
 }
 cue(name,q){
  if(!this.ctx||!this.enabled)return
  const radio=this.fxBus
  if(name==='arrive'){
   this.latch(1.37);this.latch(.68,.105)
   this.pulse(900,165,.62,.49,.13,this.pan,true)
   this.pulse(105,38,.23,.59,.025)
  }else if(name==='step'||name==='complete'){
   const k=q?.index||0
   this.latch([1,.61,.74,.52][k])
   if(k===2)this.latch(.62,.068)
   if(k===1||k===3)this.pulse(k===1?520:1300,220,.38,.38,.021,this.pan,true)
   const win=name==='complete'
   this.pulse(win?485:950,win?793:1090,win?.083:.067,win?.43:.157,k===2?.12:.075,radio)
  }else if(name==='impact'){
   // Transmitted through the tether, followed by the headset warning.
   this.pulse(145,39,.42,.38,0,radio)
   this.pulse(1340,96,.51,.19,.01,radio,true)
   for(const delay of [.17,.45,1.3,1.58])this.pulse(825,700,.105,.14,delay,radio)
  }else if(name==='low'||name==='fail'){
   this.pulse(580,463,.13,.225,0,radio)
   this.pulse(580,name==='low'?460:148,.14,name==='low'?.23:.77,.24,radio)
   this.nextLow=this.ctx.currentTime+5
  }else this.pulse(530,130,.09,.098,0,radio)
 }
 transmit(id,offset=0){
  if(this.speaking===id)return
  this.voice?.stop();this.voice=null;this.speaking=null
  const track=id>=16?this.tripulacion:this.control
  if(id==null||!track||offset>=4)return
  const a=this.ctx,source=a.createBufferSource(),hp=a.createBiquadFilter(),lp=a.createBiquadFilter()
  hp.type='highpass';hp.frequency.value=id<16?235:id<25?148:90
  lp.type='lowpass';lp.frequency.value=id<16?4050:id<25?5200:7150
  source.buffer=track
  source.connect(hp).connect(lp).connect(this.fxBus)
  source.start(0,(id>=16?id-16:id)*4+offset,4-offset)
  this.voice=source;this.speaking=id
  if(id<25&&offset<.15)this.pulse(3050,900,.137,.153,0,this.fxBus,true)
 }
 voyage(q,t){
  const k=q?.segment,f=q?.progress||0
  if(this.chapter!==k){
   if(k==='entry'||k==='splash'||k==='depart'||k==='canopy'){
    this.pulse(110,34,.34,1.76,0,this.fxBus)
    this.pulse(k==='splash'?2270:755,110,.97,2.43,0,this.fxBus,true)
   }
   if(['enter','pressure','station','cross','out','depart','aboard'].includes(k))this.latch(.9)
   this.chapter=k
  }
  const hot=k==='entry'?q.flight.heat:0
  const load=k==='entry'?q.flight.load:k==='canopy'?q.descent.load:0
  const wind=k==='canopy'?q.descent.speed:0
  const inside=q?.inside?.56:1
  if(k==='canopy'&&load>1.52&&!q.inflated){
   q.inflated=true
   this.pulse(135,58,.286,.67,0,this.fxBus)
   this.pulse(1720,370,.53,.94,.023,this.fxBus,true)
  }
  const approach=k==='wait'?f**3:k==='retrieve'||k==='aboard'?.58:0
  const hiss=k==='pressure'?Math.sin(Math.PI*f):k==='canopy'?.28:k==='splash'?1-f:0
  level(this.hull.amp,hot*.44+load*.076+(k==='depart'?.3*(1-f):0),t,.09)
  level(this.turbulence.hz,220+148*hot+wind*22,t,.06)
  level(this.turbulence.amp,inside*(wind*.014+hot*.18),t,.08)
  level(this.engine.pan,-.71*(1-approach),t,.21)
  level(this.prop.hz,117-approach*42+Math.sin(t*4)*2,t,.1)
  level(this.prop.amp,approach*(.34+.11*Math.sin(t*29)),t,.15)
  level(this.hull.hz,86+hot*96+Math.cos(33*t)*12,t)
  level(this.hiss.amp,inside*.27*hiss+.14*hot+(q?.grab?.067:0),t,.08)
  if(q?.grab&&t>(this.clack||0)){this.latch(.24);this.clack=t+.205}
 }
 update(playing,q,x=0,coast=false,y=0,keepRadio=false){
  if(!this.ctx)return
  const t=this.ctx.currentTime,dt=limit(t-(this.last??t),.13)
  if(!playing&&!keepRadio)this.transmit(null)
  const eva=playing&&!!q&&!coast,work=eva&&q.phase==='work',touch=work&&q.grab
  const arc=touch&&q.index===3&&!q.step&&q.working
  const flight=eva&&q.phase==='flight',thrust=flight?Math.abs(q.pack.thrust):0
  if(dt<.027&&playing&&this.live&&touch===this.held&&arc===this.hot)return
  this.last=t;this.live=playing
  this.voyage(playing&&q?.segment?q:null,t)
  const sea=playing&&coast,low=eva&&q.air<.25,cabin=q?.segment==='cupola'
  const strain=eva?limit(Math.hypot(x-this.x,y-this.y)/Math.max(.016,dt)*.44):0
  this.x=x;this.y=y
  level(this.pan.pan,x*.76,t,.027)
  level(this.vent.amp,playing&&cabin?.083:eva?.032+.015*Math.sin(.69*t)**2:0,t,.13)
  level(this.air.amp,eva?(cabin?.079:low?.52:.31):0,t,.15)
  level(this.air.speed,low?1.24:touch?1.055:1,t,.78)
  level(this.score.amp,!playing?0:this.speaking!=null?.038:cabin?.068:q?.segment==='wait'?.016:sea?.105:!q?.31:q.phase==='done'?.28:low?.053:work?.073:.18+.067*thrust,t,playing?.55:.095)
  level(this.jet.amp,.74*thrust,t,.094);level(this.jet.hz,165+92*thrust,t)
  if(flight&&thrust>.12&&!this.boost)this.pulse(q.pack.thrust>0?1400:820,170,.58,.32,0,this.fxBus,true)
  this.boost=flight&&thrust>.12
  // Different mechanisms use separate resonances, contact pressures and tails.
  const k=touch?q.index:0,force=touch?limit(Math.abs(q.drive)*.24):0
  const motor=touch&&(k===1||arc||k===0&&q.working)
  level(this.power.gain,motor?(arc?.034:k===1?.013+.038*force:.02):0,t,.023)
  level(this.motor.frequency,arc?91+11*Math.sin(t*39):k===1?58+87*force:151+85*(q?.fraction||0),t,.028)
  level(this.servo.amp,touch?[.14,.18+.39*force,.047+.097*strain,.072][k]:0,t)
  level(this.servo.hz,[215,350+187*force,410,110][k],t)
  level(this.contact.hz,arc?2820+610*Math.sin(74*t):[1460,810,1170,1840][k],t,.018)
  level(this.contact.amp,arc?.17*(1+.36*Math.sin(109*t)):touch?[.041,.098*force,.14*strain,.055][k]:0,t,.014)
  if(touch&&!this.held)this.latch(k===2?.66:.4)
  if(touch&&k===0){
   const notch=Math.floor(q.fraction*6)
   if(this.notch!==notch)this.pulse(410*vary(),126,.079,.069)
   this.notch=notch
  }else this.notch=-1
  if(arc&&t>=this.nextSpark){
   this.nextSpark=t+.035+Math.random()*.064
   this.pulse(5300*vary(),390,.35+Math.random()*.38,.036+Math.random()*.045,0,this.pan,true)
  }
  if(eva&&strain>.18&&t>this.nextTick){
   this.nextTick=t+.22+Math.random()*.21
   this.pulse(1380*vary(),320,.15*strain,.22,0,this.pan,true)
  }
  this.hot=arc;this.held=touch
  if(low&&q.air<.12&&t>this.nextLow)this.cue('low')
  const wash=(.5+.5*Math.sin(t*.93+.74*Math.sin(t*.3)))**2
  level(this.shore.pan,.56*Math.sin(t*.53),t,.45)
  level(this.surf.amp,sea?(.146+.26*wash)*(q?.inside||q?.segment==='escape'?.44:1):0,t,playing?.37:.072)
  level(this.foam.amp,sea?.013+.12*wash:0,t,.17)
  level(this.wind.amp,sea?.055+.034*Math.sin(.47*t):0,t,.37)
 }
}
