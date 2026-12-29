import {rough,cave,drops,falls,smooth,width,clamp} from './course.mjs'
import riverBytes from './corriente.wav'
import paddleBytes from './paladas.wav'

// The same stereo mix feeds the listener and the recording. All the inputs
// are local game assets or synthesis. The camera never supplies audio.
export function soundscape(){
 let tubes,ctx,out,immersion,limit,room,send,spray,deep,wind,jet,hull,flow,brake,paddle,ready,jetWater,noiseBuffer
 let enabled=true,active=false,lastStroke=-1
 const live=new Set()
 const target=(param,value,lag=.065)=>param.setTargetAtTime(value,ctx.currentTime,lag)
 function gain(value){
  const g=ctx.createGain()
  g.gain.value=value
  return g
 }
 function filter(type,hz,q=.65){
  const b=ctx.createBiquadFilter()
  b.type=type;b.frequency.value=hz;b.Q.value=q
  return b
 }
 function pan(value){
  const p=ctx.createStereoPanner()
  p.pan.value=clamp(value,-1,1)
  return p
 }
 // Only close sources excite the cavern. Early reflections have different
 // arrival times in each ear. A diffuse tail fills the gaps between them.
 function cavern(){
  send=gain(0)
  room=gain(.68)
  room.connect(out)
  const wall=filter('lowpass',4200)
  send.connect(wall)
  for(const [sec,side,level] of [[.043,-.81,.46],[.068,.74,.35],[.115,-.38,.22],[.173,.61,.16]]){
   const delay=ctx.createDelay(.25)
   delay.delayTime.value=sec
   wall.connect(delay).connect(gain(level)).connect(pan(side)).connect(room)
  }
  const tail=ctx.createConvolver()
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.45),ctx.sampleRate)
  for(let k=0;k<2;k++){
   const a=impulse.getChannelData(k)
   for(let i=0;i<a.length;i++){
    const t=i/ctx.sampleRate
    a[i]=(Math.random()*2-1)*smooth(.055,.095,t)*Math.exp(-4.7*t)
   }
  }
  tail.buffer=impulse
  wall.connect(tail).connect(gain(1.28)).connect(room)
 }
 function layer(buffer,type,hz,rate,offset,reflect=false){
  const src=ctx.createBufferSource(),b=filter(type,hz),vol=gain(0),p=pan(0)
  src.buffer=buffer;src.loop=true;src.playbackRate.value=rate
  src.connect(b).connect(vol).connect(p).connect(out)
  if(reflect)p.connect(send)
  src.start(0,offset)
  return {rate:src.playbackRate,hz:b.frequency,level:vol.gain,pan:p.pan}
 }
 function volume(release=false){
  if(!ctx)return
  const on=enabled&&active
  target(out.gain,on?.74:0,on?.055:release?.125:.013)
  if(!on){
   for(const source of live)source.stop(ctx.currentTime+(release?.65:.065))
   live.clear()
   target(send.gain,0,.01)
  }
 }
 function open(){
  if(!enabled||!window.AudioContext)return
  if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
  ctx=new AudioContext()
  out=gain(0)
  const lowCut=filter('highpass',35,.68)
  limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-13;limit.knee.value=8;limit.ratio.value=9
  limit.attack.value=.002;limit.release.value=.16
  immersion=filter('lowpass',Math.min(20900,ctx.sampleRate*.48),.71)
  out.connect(immersion).connect(lowCut).connect(limit).connect(ctx.destination)
  cavern()
  const noise=noiseBuffer=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate)
  for(let k=0;k<2;k++){
   const a=noise.getChannelData(k)
   for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
  }
  tubes=[layer(noise,'bandpass',418,.93,1.26,true),layer(noise,'bandpass',561,1.12,2.03,true)]
  deep=layer(noise,'lowpass',265,.83,.35)
  spray=layer(noise,'bandpass',1800,1.04,1.8,true)
  wind=layer(noise,'bandpass',440,.68,2.6)
  jet=layer(noise,'bandpass',1100,.92,.96)
  // The procedural bed also works while the two embedded WAVs decode.
  hull=layer(noise,'lowpass',150,.71,2.24,true)
  ready=Promise.all([riverBytes,paddleBytes].map(bytes=>ctx.decodeAudioData(bytes.slice().buffer))).then(([river,blade])=>{
   paddle=blade
   flow=layer(river,'lowpass',6200,1,0,true)
   brake=layer(river,'bandpass',760,.82,6.2,true)
   jetWater=layer(river,'lowpass',3200,.76,3.7)
  }).catch(e=>console.warn('Audio de agua no disponible',e))
  volume()
 }
 function frame(f){
  if(!ctx||!enabled||!active)return
  const s=f.s, c=cave(s), q=rough(s), v=clamp(f.speed/7.5,0,1.6)
  const fast=smooth(9,19,f.speed)
  const air=f.air?smooth(0,.21,f.air.t):0, floating=1-air
  const submerged=f.dip||0
  target(immersion.frequency,Math.min(20900,ctx.sampleRate*.48)*Math.exp(-3.85*submerged),.024)
  const impact=f.impact*f.force
  const bow=floating*(1-.76*impact)
  const chop=.76+.14*Math.sin(s*.43)+.10*Math.sin(s*.19+f.t*3)
  const bank=clamp(f.u/width(s),-1,1), lateral=clamp(f.vel/4,-1,1)
  let fall=0
  for(const [at,h] of drops){
   fall+=(.62+h*.018)*smooth(at-60,at,s)*(1-smooth(at+9,at+59,s))
  }
  // Distance, bearing and radial velocity as the raft passes each side fall.
  let power=0,bearing=0,radial=0
  for(const [at,side,h,span] of falls){
   const dz=at-s
   if(Math.abs(dz)>65)continue
   const dx=side*(width(at)-2)-f.u,d=Math.hypot(dx,dz,3)
   const a=(1-smooth(14,65,d))*(.75+h*.012)/(1+(d/(span+4))**2)
   power+=a;bearing+=a*dx/d;radial+=a*(dz*f.speed+dx*f.vel)/d
  }
  const angle=clamp(bearing/(power+.02),-.93,.93)
  const nearby=power*(1-.9*c)
  target(jet.pan,angle,.04)
  target(jet.level,.32*nearby+.08*fall*(1-.64*air))
  target(jet.hz,1050+11*radial+390*nearby,.11)
  target(jet.rate,.91+radial*.004,.11)
  if(flow){
   target(flow.hz,clamp(2800+4800*q+840*v-2980*c,1600,9000))
   target(flow.level,(.24+.83*q+.09*v)*bow*chop,.046)
   target(flow.rate,.76+.23*v+.047*q+.075*fast+.018*Math.sin(.19*s),.14)
   target(flow.pan,.27*bank-.23*lateral)
   target(brake.level,bow*(.09+.57*f.braking+.21*Math.abs(lateral)+.29*bank*bank))
   target(brake.pan,clamp(.66*bank-.58*lateral,-.85,.85))
   target(brake.hz,810+690*f.braking+195*Math.abs(lateral))
   target(jetWater.level,.92*nearby+.3*fall*(1-.64*air))
   target(jetWater.pan,angle)
   target(jetWater.rate,.76+.0035*radial)
  }
  target(deep.hz,175+120*v+190*fall-46*c)
  target(deep.level,.55*submerged+(.14+q*.42+fall*.79+nearby*.29)*(1-.82*air)*(1-.49*impact))
  target(spray.hz,1320+940*chop*v-810*c)
  target(spray.level,bow*(.012+.073*q*chop+.064*f.braking)*(flow?1:2))
  target(spray.pan,-.53*lateral+.22*Math.sin(s*.4))
  target(hull.level,bow*(.06+q*v*.32*chop+.26*f.braking))
  target(hull.pan,-.42*lateral)
  // Separate bow shoulders, almost silent in still water and in flight.
  for(let i=0;i<2;i++){
   const sign=i?1:-1,side=tubes[i]
   const tension=clamp(.47+.43*sign*(lateral-bank*.5)+.16*Math.sin(s*.78+sign*1.25),0,1)
   target(side.pan,sign*.76)
   target(side.level,bow*tension*(.029+.119*q+.11*fast+.16*f.braking)*v,.033)
   target(side.hz,310+tension*470+230*q+411*fast,.047)
   target(side.rate,.72+v*.29+.09*tension,.1)
  }
  target(wind.level,(.014+.057*v*v+.113*air)*(1-.75*c))
  target(wind.hz,330+178*v+310*fast+670*air+.7*radial)
  target(wind.pan,.26*f.turn)
  target(send.gain,c*.78,.10)
 }
 function play(src,dest,when,duration,offset=0){
  live.add(src)
  src.onended=()=>live.delete(src)
  src.connect(dest)
  if(src.buffer)src.start(when,offset)
  else src.start(when)
  src.stop(when+duration)
 }
 function effect(type,side=0,energy=1,slow=false){
  if(!ctx||!enabled||!active||type==='zone'||type==='jump')return
  const now=ctx.currentTime,rate=(.96+Math.random()*.08)*(slow?.77:1)
  function voice(panorama){
   const channel=pan(panorama)
   channel.connect(out);channel.connect(send)
   return channel
  }
  function wash(hz,amp,life,position,delay=0,attack=.018){
   const start=now+delay,b=filter('bandpass',hz*rate,.81)
   const src=ctx.createBufferSource(),env=gain(.0001)
   src.buffer=noiseBuffer;src.playbackRate.value=rate
   env.gain.setValueAtTime(.0001,start)
   b.frequency.setValueAtTime(hz*rate,start)
   env.gain.exponentialRampToValueAtTime(Math.max(.0001,amp*energy),start+attack)
   env.gain.exponentialRampToValueAtTime(.0001,start+life)
   b.frequency.exponentialRampToValueAtTime(hz*.49,start+life)
   b.connect(env).connect(voice(position))
   play(src,b,start,life+.018,Math.random()*1.7)
  }
  function resonance(hz,end,amp,life,position,delay=0){
   const src=ctx.createOscillator(),env=gain(0),start=now+delay
   src.frequency.setValueAtTime(hz*rate,start)
   src.frequency.exponentialRampToValueAtTime(end*rate,start+life*.54)
   env.gain.setValueAtTime(0,start)
   env.gain.linearRampToValueAtTime(amp*energy,start+.005)
   env.gain.exponentialRampToValueAtTime(.0001,start+life)
   env.connect(voice(position))
   play(src,env,start,life+.01)
  }
  if(type==='stroke'){
   // The simulation already waited for blade entry.
   const delay=0
   if(paddle){
    const src=ctx.createBufferSource(),vol=gain(.36*energy),tone=filter('lowpass',2700)
    src.buffer=paddle
    lastStroke=(lastStroke+1+Math.floor(Math.random()*3))%4
    src.playbackRate.value=rate*(.91+.13*energy)
    const life=.798/src.playbackRate.value
    const p=voice(side)
    // Tame the initial blade slap, then let the bubbles and drip through.
    vol.gain.setValueAtTime(.36*energy,now+delay+life*.18)
    vol.gain.linearRampToValueAtTime(.73*energy,now+delay+life*.31)
    tone.frequency.setTargetAtTime(7100,now+delay+life*.21,.045)
    vol.gain.setValueAtTime(.73*energy,now+delay+life*.64)
    vol.gain.linearRampToValueAtTime(0,now+delay+life)
    p.pan.setValueAtTime(side*.69,now+delay)
    p.pan.linearRampToValueAtTime(side*1.19,now+delay+.32)
    tone.connect(vol).connect(p)
    play(src,tone,now+delay,life,lastStroke*.8)
   }
   wash(395,.62,.52,side,delay,.079)
   for(let i=0;i<3;i++){
    const hz=420+Math.random()*525
    resonance(hz,hz*1.42,.016,.052+Math.random()*.03,side*.86,(slow?.56:.36)+i*.049+.019*Math.random())
   }
   wash(1990,.16,.35,side,delay+.052,.095)
   wash(3100,.083,.19,side,delay+(slow?.58:.32))
  }else if(type==='splash'||type==='surface'){
   const entry=type==='splash'
   wash(entry?290:1160,entry?2.27:.87,.82,side,0,.026)
   wash(entry?1160:2750,.74,.74,-side*.65,.052,.064)
   // Short cavities in aerated water resonate and shrink as they rise.
   if(entry)for(let i=0;i<10;i++){
    const base=168+Math.random()*290
    resonance(base,base*1.55,.064+.05*Math.random(),.092,side*Math.cos(i*2),(.056*i+.029*Math.random())/rate)
   }
  }else if(type==='land'){
   // Hull compression first, then the two shoulders of whitewater.
   const skew=side*.072
   resonance(126,46,.415,.46,side*.41)
   wash(1440,.79,.125,side*.6,.007,.006)
   resonance(89,52,.123,.34,-side*.37,.086)
   resonance(264,112,.147,.21,-side*.56,.028)
   wash(198,2.48,.88,0,0,.012)
   wash(868,1.74,.94,-.67,.051+skew*.56,.032)
   wash(1210,1.28,1.26,.72,.073-skew*.6,.062)
   wash(3820,.48,.85,-.36,.098,.099)
   wash(3100,.44,1.02,.56,.276,.093)
   wash(510,.98,1.38,-.28,.334,.17)
   // Cámaras de aire al emerger y desagüe asimétrico de los dos tubos.
   for(let k=0;k<11;k++){
    const hz=221+273*Math.random()
    resonance(hz,1.39*hz,.027+.018*Math.random(),.085+.031*Math.random(),Math.sin(k*2.51)*.85,.173+.054*k+.02*Math.random())
   }
   wash(4900,.21,.61,-.86,.534,.061)
   wash(2960,.17,.79,.81,.614,.095)
  }else if(type==='rock'||type==='bank'){
   const rock=type==='rock'
   resonance(rock?162:114,59,.29,.25,side)
   resonance(323,156,.094,.113,side,.008)
   wash(rock?585:351,1.1,.47,side)
   wash(1840,.59,.32,side,.031)
   wash(775,.61,.53,side*.76,.13,.053)
  }else if(type==='gate'||type==='finish'||type==='miss'){
   const missed=type==='miss',finish=type==='finish'
   const hz=missed?196:finish?1064:837
   resonance(hz,hz*.989,.051,finish?.88:.34,side*.4)
   resonance(hz*2.43,hz*2.37,.017,.14,side*.4)
   if(finish)wash(1700,.14,.61,0,.012,.043)
  }
 }
 function capture(){
  if(!limit||!enabled)return
  const sink=ctx.createMediaStreamDestination()
  limit.connect(sink)
  return {track:sink.stream.getAudioTracks()[0],release:()=>limit.disconnect(sink)}
 }
 return {open,frame,effect,capture,get ready(){return ready},run(value,release=false){active=value;volume(release)},set(value){enabled=value;if(value)open();volume()}}
}
