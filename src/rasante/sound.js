import {wall,path,clamp,blend,gap,rng} from './flight.mjs'

// The live game, WebM recorder and offline film all share this Web Audio graph.
// Each noise bed has its own period and slow, irregular pressure envelope.
export function air(createContext=()=>new AudioContext()){
 let ctx,bed,mix,output,airflow,buffet,slip,cloth,skim,water,spray,impact,breeze,helmet,arch
 const reflections=[],events=new Set()
 const random=rng(15337)
 const target=(param,value,t,tau=.055)=>param.setTargetAtTime(value,t,tau)
 function noise(duration,depth){
  const b=ctx.createBuffer(1,Math.round(48000*duration),48000)
  const data=b.getChannelData(0)
  let gust=0,grain=0,next=0
  for(let i=0;i<data.length;i++){
   if(i>=next){gust=random()*2-1;next=i+3600+Math.floor(random()*18700)}
   grain+=(gust-grain)*.00031
   data[i]=(random()*2-1)*(1+depth*grain)
  }
  return b
 }
 function source(buffer,offset){
  const s=ctx.createBufferSource()
  s.buffer=buffer;s.loop=true;s.start(0,offset)
  return s
 }
 function band(input,type,hz,q,pan=0){
  const filter=ctx.createBiquadFilter(),amp=ctx.createGain(),ear=ctx.createStereoPanner()
  filter.type=type;filter.frequency.value=hz;filter.Q.value=q
  amp.gain.value=0;ear.pan.value=pan
  input.connect(filter).connect(amp).connect(ear).connect(bed)
  return {filter,gain:amp.gain,pan:ear.pan,hz:filter.frequency}
 }
 function start(){
  if(ctx){ctx.resume();return}
  ctx=createContext()
  bed=ctx.createGain();bed.gain.value=0
  mix=ctx.createGain()
  const lowCut=ctx.createBiquadFilter(),peak=ctx.createDynamicsCompressor()
  lowCut.type='highpass';lowCut.frequency.value=32;lowCut.Q.value=-3
  peak.threshold.value=-10;peak.knee.value=5;peak.ratio.value=6
  peak.attack.value=.003;peak.release.value=.16
  // Unity below the headroom margin. Catch unusually close or overlapping hits.
  output=ctx.createWaveShaper()
  output.curve=Float32Array.from({length:1025},(_,i)=>{
   const x=i/512-1,a=Math.abs(x)
   return a<.7?x:Math.sign(x)*(.7+.23*Math.tanh((a-.7)/.23))
  })
  bed.connect(mix).connect(lowCut).connect(peak).connect(output).connect(ctx.destination)
  const core=source(noise(7.31,.29),0)
  impact=noise(5.73,.05)
  const gusts=noise(9.71,.43),sprayBed=noise(11.63,.25)
  airflow=band(core,'lowpass',350,-1.5)
  buffet=band(source(gusts,2.31),'bandpass',96,.72)
  slip=band(core,'bandpass',1050,1.1)
  cloth=band(source(impact,1.93),'bandpass',590,.96)
  skim=band(source(sprayBed,6.7),'bandpass',3800,.78)
  arch=band(source(gusts,3.72),'bandpass',515,4.6)
  water=band(source(sprayBed,0),'lowpass',910,-3,-.57)
  spray=band(source(sprayBed,3.35),'bandpass',2790,.54,.46)
  // The two ear streams are decorrelated. Delay only the reflected portion,
  // never the direct noise. Changing path lengths shift the reflected pitch.
  helmet=[]
  for(const side of [-1,1]){
   const input=source(gusts,side<0?0:5.1)
   const edge=band(input,'bandpass',840,.53,.8*side)
   const delay=ctx.createDelay(.42),level=ctx.createGain(),ear=ctx.createStereoPanner()
   delay.delayTime.value=.08;level.gain.value=0;ear.pan.value=.87*side
   slip.filter.connect(delay).connect(level).connect(ear).connect(bed)
   reflections.push({delay,level,side})
   helmet.push({side,edge})
  }
  breeze=band(source(gusts,7.2),'bandpass',680,.42,-.3)
 }
 function update(f,play,t=ctx?.currentTime,mode='chase'){
  if(!ctx)return
  target(bed.gain,play?.69:0,t,play?.072:.028)
  if(!play)return
  const pov=mode==='pov'
  const h=f.y-path(f.s),L=f.x-wall(f.s,0,h),R=wall(f.s,1,h)-f.x
  const clearance=s=>gap(f.x+Math.tan(f.yaw)*s,f.y+Math.tan(f.pitch)*s,f.s+s)
  const closing=clamp((clearance(-5)-clearance(5))*.16,-1,1)
  const rush=blend(f.speed,9,71),pass=1-blend(f.gap,.4,10)
  const left=gap(f.x-1.1,f.y,f.s),right=gap(f.x+1.1,f.y,f.s)
  const side=clamp((left-right)*.47,-1,1)
  const load=Math.abs(f.roll),time=f.t+(f.idle||0)
  const gust=.56+.21*Math.sin(2.57*time)+.17*Math.sin(5.39*time+.6)+.06*Math.sin(11*time)
  const strain=rush*(.16+.78*load+.49*f.tuck)
  const flap=.5+.26*Math.sin(57*time+f.roll*4)+.24*Math.sin(89*time+gust*5)
  const ice=blend(f.s,900,1130)*(1-blend(f.s,2010,2060))
  const gate=blend(f.s,1610,1668)*(1-blend(f.s,1678,1725))
  const falls=blend(f.s,2020,2160)*(1-blend(f.s,2180,2350))
  const frost=blend(f.s,1838,1870)*(1-blend(f.s,2020,2052))*(1-blend(f.gap,.16,2.35))
  target(airflow.hz,135+525*rush+135*gust+108*f.tuck,t,.082)
  target(airflow.gain,.28+.49*rush+.21*pass*rush-.11*gate,t)
  target(buffet.hz,72+78*rush+48*pass+27*load,t)
  target(buffet.gain,(.26+.41*gust+.47*pass+.4*strain)*rush*(pov?1.28:1),t,.036)
  target(buffet.pan,-.31*f.roll,t)
  target(slip.hz,610+780*rush+pass*(520*closing+235)+146*ice,t,.031)
  target(slip.gain,rush*(.044+.11*f.tuck+.4*pass+.29*pass*Math.abs(closing)),t,.032)
  target(slip.pan,side*.91,t,.04)
  // A brief cavity resonance drops in pitch as the arch passes overhead.
  // The outside route hears it from the right, attenuated by the ice.
  const inside=blend(f.x,-5,6),crossing=blend(f.s,1661,1695)
  target(arch.hz,715-487*crossing,t,.025)
  target(arch.pan,.78*(1-inside)-.38*inside,t)
  target(arch.gain,gate*rush*(.33+1.33*inside)*blend(f.s,1635,1672),t,.036)
  for(const {side,delay,level} of reflections){
   const distance=clamp(side<0?L:R,1.1,65)
   target(delay.delayTime,distance*2/343,t,.11)
   target(level.gain,(.23+.21*ice)*rush/(1+.12*distance),t)
  }
  for(const {side,edge} of helmet){
   const bias=1+side*(.39*f.roll+.12*Math.sin(time*2.37))
   target(edge.hz,480+870*rush+170*gust+side*f.roll*210,t)
   target(edge.gain,(.035+rush*(pov?.285:.211)+.08*pass)*bias,t,.046)
  }
  target(cloth.hz,426+443*flap+235*f.tuck,t,.026)
  target(cloth.gain,strain*(.075+.52*flap**3)*(pov?1.35:1),t,.017)
  target(cloth.pan,-.72*f.roll,t)
  target(skim.hz,3330+1160*gust,t)
  target(skim.gain,(frost*.15+gate*.061)*rush,t,.04)
  target(skim.pan,.48*Math.sin(time*3.49)+.22*side,t)
  target(water.gain,.41*gate+.86*falls,t,.13)
  target(water.pan,-.68+.52*blend(f.s,2030,2220),t,.13)
  target(spray.gain,.052*gate+.16*falls,t,.11)
  target(breeze.gain,(1-rush)*(.055+.09*gust),t)
 }
 // A separate effects path lets the material hit outlast the sudden loss of
 // airspeed. Stop scheduled transients too when the player pauses or seeks.
 function strike(t,duration,hz,end,level,pan=0,attack=.06,type='bandpass'){
  const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),a=ctx.createGain(),ear=ctx.createStereoPanner()
  s.buffer=impact;b.type=type;b.Q.value=type==='lowpass'?-1:.83
  b.frequency.setValueAtTime(hz,t);b.frequency.exponentialRampToValueAtTime(end,t+duration)
  ear.pan.value=pan
  a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(level,t+duration*attack)
  a.gain.exponentialRampToValueAtTime(.0001,t+duration)
  s.connect(b).connect(a).connect(ear).connect(mix)
  events.add(s);s.onended=()=>events.delete(s)
  s.start(t,random()*(impact.duration-duration),duration)
 }
 function thump(t,pitch,volume){
  const body=ctx.createOscillator(),env=ctx.createGain()
  body.frequency.setValueAtTime(pitch,t)
  body.frequency.exponentialRampToValueAtTime(41,t+.106)
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(volume,t+.009)
  env.gain.exponentialRampToValueAtTime(.0001,t+.245)
  body.connect(env).connect(mix)
  events.add(body);body.onended=()=>events.delete(body)
  body.start(t);body.stop(t+.25)
 }
 function note(hit=false,f,t=ctx?.currentTime){
  if(!ctx)return
  if(!hit){
   strike(t,.14,2420,740,.23)
   strike(t+.076,.19,3650,1620,.14,.12)
   return
  }
  const ice=f.s>900&&f.s<2050,woods=f.s>2660&&f.s<3630
  const power=.57+.43*blend(f.hit?.speed??f.speed,22,66)
  thump(t,121,.29*power)
  strike(t,.42,ice?4350:woods?1450:2670,180,.87*power,0,.024,'lowpass')
  for(let i=0;i<5;i++)strike(t+.028+i*.034,.13,ice?5500:woods?1530:3050,540,.22*power/(1+i*.55),random()-.5)
 }
 function pushOff(t=ctx?.currentTime){
  if(!ctx)return
  thump(t,96,.115)
  for(const [delay,len,hz,end,level,pan] of [[0,.21,390,127,.56,-.12],[.019,.28,3410,810,.22,.26],[.077,.14,5090,1620,.13,-.32],[.15,.52,290,880,.38,0],[.69,.72,1950,321,.22,-.47],[.86,.55,327,125,.54,.41]]){
   strike(t+delay,len,hz,end,level,pan,.13)
  }
 }
 function deploy(t=ctx?.currentTime){
  if(!ctx)return
  // Handle, bag extraction, line stretch, cell inflation and the two
  // outboard panels taking tension just after the centre of the canopy.
  strike(t,.13,2700,880,.47,.21)
  strike(t+.045,.42,4640,920,.28,-.32,.16)
  strike(t+.12,.55,510,2140,.56,.23,.39)
  strike(t+.32,.17,2170,460,.46,-.23)
  strike(t+.46,.74,1890,190,.79,0,.23,'lowpass')
  thump(t+.62,104,.24)
  strike(t+.62,.75,570,95,1.28,0,.035,'lowpass')
  strike(t+.68,.32,3140,650,.34,-.58)
  strike(t+.79,.49,2700,430,.3,.6)
  strike(t+.93,1.25,590,183,.52,.1,.11)
  strike(t+1.18,.63,1360,420,.17,-.47)
 }
 function glide(elapsed,remaining,bank,station,t=ctx?.currentTime,brake=0){
  if(!ctx)return
  const calm=blend(elapsed,.1,1.52),turn=clamp(bank/.31,-1,1)
  const sail=Math.abs(turn)*.68+.59*brake
  const breath=.5+.32*Math.sin(1.89*elapsed)+.18*Math.sin(3.3*elapsed)
  const flap=.5+.28*Math.sin(34*elapsed)+.22*Math.sin(51*elapsed)
  target(bed.gain,(.62-.22*calm)*blend(remaining,0,1.15),t,.078)
  for(const {level} of reflections)target(level.gain,0,t,.1)
  target(slip.gain,0,t,.115)
  target(arch.gain,0,t,.1)
  target(skim.gain,0,t,.09)
  target(buffet.gain,.49*(1-calm),t,.13)
  target(airflow.hz,568-344*calm+82*breath+91*sail,t,.14)
  target(airflow.gain,.67-.23*calm-.09*brake,t,.13)
  target(breeze.gain,.066+.044*breath+.028*sail,t,.16)
  for(const {side,edge} of helmet){
   target(edge.hz,975-490*calm+137*sail,t,.095)
   target(edge.gain,(.19-.117*calm)*(1+side*.44*turn),t,.071)
  }
  target(cloth.hz,420+470*flap+290*brake,t,.041)
  target(cloth.pan,.72*turn,t)
  target(cloth.gain,(.035+.19*sail)*(.22+.78*flap**2),t,.036)
  target(water.gain,station<2400?.33-.18*calm:.055,t,.49)
  target(spray.gain,station<2400?.072-.045*calm:.019,t,.38)
 }
 function silence(t=ctx?.currentTime){
  if(!ctx)return
  target(bed.gain,0,t,.019)
  for(const s of events)s.stop(t+.018)
  events.clear()
 }
 // Only the post-mix game signal reaches a clip. This creates no input device.
 function recording(){
  if(!ctx?.createMediaStreamDestination)return
  const port=ctx.createMediaStreamDestination()
  output.connect(port)
  const track=port.stream.getAudioTracks()[0]
  return {track,release(){output.disconnect(port);track.stop()}}
 }
 return {start,update,note,deploy,glide,pushOff,silence,recording}
}
