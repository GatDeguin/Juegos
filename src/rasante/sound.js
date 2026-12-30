import {cutWall} from './variants.mjs'
import {wall,path,clamp,blend,terrainAt,rng} from './flight.mjs'

// The live game, WebM recorder and offline film all share this Web Audio graph.
// Each noise bed has its own period and slow, irregular pressure envelope.
export function air(createContext=()=>new AudioContext()){
 let ctx,bed,mix,output,airflow,buffet,slip,cloth,skim,water,spray,impact,breeze,helmet,arch
 let leaves,rain,lungs,wood,breathing=false,crystal,twigs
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
 // The crackle is sparse: each brittle flake or twig has its own size,
 // onset and decay. It never fires a collision event.
 function grains(ice){
  const hz=48000,seconds=ice?6.77:8.83,sample=rng(ice?438:509)
  const b=ctx.createBuffer(1,Math.round(hz*seconds),hz)
  const block=b.getChannelData(0)
  for(let i=0;i<(ice?125:48);i++){
   const at=Math.floor(sample()*(block.length-8200)),s=sample(),level=.27+.71*sample()**3
   const f=(ice?1950:475)*(1+.92*s)
   const tau=(ice?.016:.024)*(1.2-.53*s)
   for(let k=0;k<hz*tau*5;k++){
    const t=k/hz,p=t*f*Math.PI*2
    const tick=(sample()-.5)*Math.exp(-t*273)
    const resonant=.39*Math.sin(p)+.18*Math.sin(p*1.672)+.086*Math.sin(p*2.317)
    block[at+k]+=level*(tick+resonant*Math.exp(-t/tau))*(1-Math.exp(-t*3761))
   }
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
  leaves=band(source(gusts,.4),'bandpass',2150,.64)
  rain=band(source(sprayBed,1.08),'highpass',4490,-1.4,.28)
  lungs=band(source(impact,3.97),'bandpass',850,1.84)
  wood=band(source(gusts,1.2),'bandpass',384,2.92)
  crystal=band(source(grains(true),1.97),'highpass',1410,-1.42)
  twigs=band(source(grains(false),.86),'bandpass',890,.64)
 }
 function update(f,play,t=ctx?.currentTime,mode='chase'){
  if(!ctx)return
  target(bed.gain,play?.69:0,t,play?.072:.028)
  if(!play)return
  const pov=mode==='pov'
  const h=f.y-path(f.s),passage=f.id==='pass',lake=f.id==='lake'||f.id==='landing'
  const L=lake?65:f.x-(passage?cutWall(f.s,f.h||0,0):wall(f.s,0,h))
  const R=lake?65:(passage?cutWall(f.s,f.h||0,1):wall(f.s,1,h))-f.x
  const clearance=s=>terrainAt(f.id,f.x+Math.tan(f.yaw)*s,f.y+Math.tan(f.pitch)*s,f.s+s)
  const closing=clamp((clearance(-5)-clearance(5))*.16,-1,1)
  const rush=blend(f.speed,9,71),pass=1-blend(f.gap,.4,10)
  const left=terrainAt(f.id,f.x-1.1,f.y,f.s),right=terrainAt(f.id,f.x+1.1,f.y,f.s)
  const side=clamp((left-right)*.47,-1,1)
  const load=Math.abs(f.roll),time=f.t+(f.idle||0)
  const gust=.56+.21*Math.sin(2.57*time)+.17*Math.sin(5.39*time+.6)+.06*Math.sin(11*time)
  const strain=rush*(.16+.78*load+.49*f.tuck)
  const flap=.5+.26*Math.sin(57*time+f.roll*4)+.24*Math.sin(89*time+gust*5)
  const ice=blend(f.s,900,1130)*(1-blend(f.s,2010,2060))
  const gate=blend(f.s,1610,1668)*(1-blend(f.s,1678,1725))
  const falls=passage?0:blend(f.s,2020,2160)*(1-blend(f.s,2180,2350))
  const frost=blend(f.s,1838,1870)*(1-blend(f.s,2020,2052))*(1-blend(f.gap,.16,2.35))
  const squall=clamp(Math.abs(f.air?.wind||0)/3.7)
  const shelter=pov?.78:1
  const intake=1-.44*blend(f.s,1600,1632)*(1-blend(f.s,1648,1669))
  target(airflow.hz,(135+525*rush+135*gust+108*f.tuck+88*squall)*shelter,t,.082)
  target(airflow.gain,(.28+.49*rush+.21*pass*rush-.11*gate+.12*squall)*intake,t)
  target(buffet.hz,72+78*rush+48*pass+27*load,t)
  target(buffet.gain,(.26+.41*gust+.47*pass+.4*strain)*rush*(pov?1.28:1),t,.036)
  target(buffet.pan,-.31*f.roll,t)
  target(slip.hz,(610+780*rush+pass*(520*closing+235)+146*ice)*shelter,t,.031)
  target(slip.gain,rush*(.044+.11*f.tuck+.37*pass+.29*pass*Math.abs(closing))*intake,t,.032)
  target(slip.pan,side*.91,t,.04)
  // A brief cavity resonance drops in pitch as the arch passes overhead.
  // The outside route hears it from the right, attenuated by the ice.
  const inside=blend(f.x,-5,6),crossing=blend(f.s,1661,1695)
  target(arch.hz,715-487*crossing,t,.025)
  target(arch.pan,.78*(1-inside)-.38*inside,t)
  const tunnel=passage?blend(f.s,2835,2858)*(1-blend(f.s,2869,2895)):0
  target(arch.gain,gate*rush*(.33+1.33*inside)*blend(f.s,1635,1672)+tunnel*.95,t,.036)
  for(const {side,delay,level} of reflections){
   const distance=clamp(side<0?L:R,1.1,65)
   target(delay.delayTime,distance*2/343,t,.11)
   target(level.gain,(.23+.21*ice)*rush/(1+.12*distance),t)
  }
  for(const {side,edge} of helmet){
   const bias=1+side*(.39*f.roll+.12*Math.sin(time*2.37))
   target(edge.hz,(480+870*rush+170*gust+side*f.roll*210)*shelter,t)
   target(edge.gain,(.035+rush*(pov?.285:.211)+.08*pass)*bias,t,.046)
  }
  target(cloth.hz,426+443*flap+235*f.tuck,t,.026)
  target(cloth.gain,strain*(.075+.52*flap**3)*(pov?1.35:1),t,.017)
  target(cloth.pan,-.72*f.roll,t)
  target(skim.hz,3330+1160*gust,t)
  target(skim.gain,(frost*.133+gate*.043)*rush,t,.04)
  target(crystal.gain,clamp((.89*frost+.51*gate+.27*ice*pass)*(.55+.58*rush))*(pov?.79:1),t,.044)
  target(crystal.pan,clamp(side*.51+.37*Math.sin(time*6.1),-.91,.91),t,.054)
  target(crystal.hz,(1140+690*gust)*shelter,t,.05)
  target(skim.pan,.48*Math.sin(time*3.49)+.22*side,t)
  target(water.gain,.41*gate+.86*falls+(lake?.41+.53*pass:0),t,.13)
  target(water.pan,-.68+.52*blend(f.s,2030,2220),t,.13)
  target(spray.gain,.052*gate+.16*falls+(lake?.075+.112*pass:0),t,.11)
  target(breeze.gain,(1-rush)*(.055+.09*gust)+squall*.19,t)
  target(breeze.pan,clamp((f.air?.wind||0)*.26,-.95,.95),t,.047)
  const forest=passage?0:blend(f.s,2640,2770)*(1-blend(f.s,3560,3660))
  const strikeRate=(.5+.5*Math.sin(f.s*.43+2.7*gust))**5
  const wet=f.trial?.key==='rain'?f.air?.weather||0:0
  target(leaves.pan,clamp(Math.sin(f.s*.214)*.51+side*.47,-1,1),t,.043)
  target(leaves.hz,(1810+1410*flap+680*pass)*shelter,t,.03)
  target(leaves.gain,forest*(.026+.32*strikeRate+.13*pass)*(.58+.61*rush),t,.022)
  target(wood.gain,forest*(.13+.69*strikeRate+.44*pass),t,.047)
  target(wood.pan,.56*side,t)
  target(twigs.gain,forest*(.18+.44*strikeRate+.38*pass)*(.41+.61*rush),t,.05)
  target(twigs.pan,clamp(.58*Math.sin(f.s*.148)+.41*side,-.93,.93),t,.041)
  target(wood.hz,248+235*gust+81*Math.sin(f.s*.33),t,.032)
  target(rain.gain,wet*(.034+.025*flap)*shelter,t,.071)
  const cycle=.5+.5*Math.sin(f.t*1.74-.36*Math.cos(f.t*.76))
  target(lungs.hz,546+396*cycle+152*load,t,.12)
  target(lungs.gain,pov&&breathing?(.053+.17*strain)*cycle**2:0,t,.083)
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
  const surface=f.hit?.material
  const ice=surface?surface==='hielo'||surface==='lecho':f.s>900&&f.s<2050
  const woods=surface?surface==='madera':f.s>2660&&f.s<3630
  const waterHit=surface==='agua'
  const power=.57+.43*blend(f.hit?.speed??f.speed,22,66)
  thump(t,121,.29*power)
  strike(t,.42,ice?4350:woods?1450:waterHit?1050:2670,180,.87*power,.51*(f.hit?.side||0),.024,'lowpass')
  if(waterHit){strike(t+.014,.57,4570,430,.54*power,.23,.07);return}
  for(let i=0;i<5;i++)strike(t+.028+i*.034,.13,ice?5500:woods?1530:3050,540,.22*power/(1+i*.55),random()-.5)
 }
 // Inharmonic glass and a short seam snap. Each event has one attack.
 function glass(t,level,pan=0){
  strike(t,.055,5140,1190,level*.59,pan,.03)
  for(const [hz,decay,gain] of [[1273,.24,.117],[1948,.18,.075],[3167,.119,.039],[4899,.06,.016]]){
   const o=ctx.createOscillator(),a=ctx.createGain(),ear=ctx.createStereoPanner()
   o.frequency.value=hz
   a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(gain*level,t+.002)
   a.gain.exponentialRampToValueAtTime(.00001,t+decay)
   ear.pan.value=pan;o.connect(a).connect(ear).connect(mix)
   events.add(o);o.onended=()=>events.delete(o)
   o.start(t);o.stop(t+decay+.003)
  }
 }
 function signal(kind,f,t=ctx?.currentTime){
  if(!ctx||!kind)return
  const pan=clamp((f?.roll||0)*.86,-.85,.85)
  switch(kind){
   case 'menu':strike(t,.074,2710,980,.16,0,.06);glass(t,.16);break
   case 'in':strike(t,.142,810,2650,.24,pan,.07);break
   case 'out':strike(t,.185,1710,342,.24,pan,.07);break
   case 'open':strike(t,.191,315,1260,.47,pan,.084);break
   case 'water':strike(t,.28,4580,515,.42,f?.splash?.arm==='left'?-.62:.62,.026);break
   case 'rift':
    for(let k=0;k<5;k++)strike(t+k*.039,.096,3850-241*k,464,.25/(1+k),-.56+.19*k,.032)
    strike(t,.67,655,112,.42,-.21,.043,'lowpass')
    break
   case 'arch':strike(t,.29,1890,480,.36,f?.x<0?.54:-.37,.041);break
   case 'century':case 'eighty':case 'seal':case 'result':{
    const power=kind==='result'?.33:kind==='seal'?.94:kind==='century'?.71:.48
    thump(t,173,.113*power)
    glass(t,power,-.23);glass(t+.064,power*.56,.29)
    break
   }
  }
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
  for(const layer of [lungs,leaves,wood,rain,crystal,twigs])target(layer.gain,0,t,.09)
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
 return {start,update,note,deploy,glide,pushOff,silence,recording,signal,breath(on){breathing=!!on}}
}
