// Ambientes y efectos de cancha. Las grabaciones se cargan al iniciar el sonido.
// Un fallo de red deja disponibles las capas sintéticas de cada contacto.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const venues={
 sur:[.058,.107,.167,.78,.29],
 puerto:[.036,.082,.116,.95,.39],
 sierra:[.094,.168,.229,.52,.18]
}
export function stadiumSound(c,output,asset,settings){
 // La variación de una pisada jamás cambia el azar de la jugada.
 let seed=521825
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const gain=(to,level=1)=>{
  const n=c.createGain();n.gain.value=level;n.connect(to);return n
 }
 // La compensación automática de DynamicsCompressor cambia según el umbral.
 // Ajustar cada retorno, y dejar el volumen del jugador DESPUÉS del limitador.
 const eq=(dest,type,hz,Q=.707,db=0)=>{
  const n=c.createBiquadFilter()
  n.type=type;n.frequency.value=hz;n.Q.value=Q;n.gain.value=db;n.connect(dest)
  return n
 }
 const compress=(dest,threshold,ratio,knee,attack,release)=>{
  const n=c.createDynamicsCompressor()
  for(const [key,value] of Object.entries({threshold,ratio,knee,attack,release}))n[key].value=value
  n.connect(dest);return n
 }
 // Techo suave, simétrico y lineal en niveles normales. Los picos del palo
 // y la red pueden coincidir con tres capas de festejo en el mismo bloque.
 const guard=c.createWaveShaper(),curve=new Float32Array(8193)
 for(let i=0;i<curve.length;i++){
  const v=i/4096-1,x=Math.abs(v)
  curve[i]=Math.sign(v)*(x<.61?x:.61+.21*Math.tanh((x-.61)/.21))
 }
 guard.curve=curve;guard.oversample='2x';guard.connect(output)
 const master=compress(guard,-10,2.8,8,.004,.23)
 const sum=eq(master,'highpass',29)
 const fx=compress(gain(sum,.89),-15,3,10,.013,.115)
 const roar=compress(gain(sum,.78),-22,2.4,13,.022,.34)
 const score=compress(gain(sum,.8),-19,1.8,12,.036,.32)
 const stands=gain(eq(eq(roar,'peaking',3010,1,-1.9),'highpass',48),settings.terrace)
 const field=gain(eq(fx,'peaking',1450,.83,1.3),settings.pitch)
 const climate=gain(eq(sum,'highpass',96),settings.weather??0)
 const music=gain(score,settings.music??0),cue=gain(music,0)
 const scoreTone=eq(cue,'lowpass',14600)
 const wash=gain(stands,0),effect=gain(stands),percussion=gain(stands)
 const pan=(dest,x)=>{
  if(!c.createStereoPanner)return dest
  const p=c.createStereoPanner()
  p.pan.value=x;p.connect(dest);return p
 }
 // Una textura estéreo a coste fijo. Cada impacto excita una lámina del
 // techo y una gota más corta. Las ráfagas en los laterales son independientes.
 const rain=gain(climate,0),wind=gain(climate,0),roof=gain(rain,0)
 const gusts=[]
 function weatherBed(){
  const hz=c.sampleRate,n=Math.round(hz*5.93),roofIR=c.createBuffer(2,n,hz)
  for(const [channel,side] of [[0,-1],[1,1]]){
   const drops=roofIR.getChannelData(channel)
   const noise=c.createBuffer(1,n,hz),a=noise.getChannelData(0)
   for(let i=0;i<n;i++)a[i]=random()*2-1
   for(let j=0;j<275;j++){
    const at=Math.floor(random()*n),f=1180+random()*4050,amp=.012+.066*random()**3
    for(let k=0;k<.031*hz;k++){
     const t=k/hz
     const tin=Math.sin(2*Math.PI*f*t)+.73*Math.sin(2*Math.PI*f*1.64*t)
     drops[(at+k)%n]+=amp*Math.exp(-245*t)*(.25*tin+a[(at+k)%n])
    }
   }
   const air=c.createBufferSource()
   air.buffer=noise;air.loop=true;air.playbackRate.value=1+side*.064
   const gust=gain(pan(wind,side*.86),0)
   gusts.push(gust)
   air.connect(eq(gust,'bandpass',side===1?384:292,.96))
   air.connect(eq(gain(pan(rain,side*.73),.028),'bandpass',side===1?3930:4610,.66))
   air.start()
  }
  const drips=c.createBufferSource()
  drips.buffer=roofIR;drips.loop=true;drips.connect(roof);drips.start()
 }
 weatherBed()
 // La popular, la cabecera opuesta y la platea comparten la toma de
 // campo, pero llegan desde tiempos y direcciones diferentes.
 const ends=[-1,1].map(side=>{
  const distant=c.createBiquadFilter()
  distant.type='lowpass';distant.frequency.value=2400
  distant.connect(pan(wash,side*.77))
  return {side,distant,bed:gain(distant,0),voices:pan(effect,side*.64),claps:pan(percussion,side*.74)}
 })
 const filter=c.createBiquadFilter()
 filter.type='lowpass';filter.frequency.value=3900;filter.connect(field)
 const room=c.createConvolver()
 room.normalize=false;room.connect(filter)
 const send=gain(room)
 let venue
 function space(){
  if(venue===settings.ground)return
  venue=settings.ground
  const [a,b,d,tail,mix]=venues[venue]||venues.sur
  const ir=c.createBuffer(2,Math.ceil(c.sampleRate*tail),c.sampleRate)
  for(let ch=0;ch<2;ch++){
   const x=ir.getChannelData(ch)
   for(let i=0;i<x.length;i++){
    const t=i/c.sampleRate
    if(t>a)x[i]=(random()*2-1)*.017*Math.exp(-6.2*(t-a)/tail)
   }
   for(const [t,v] of [[a,.68],[b,.4],[d,.3]]){
    const i=Math.floor((t+ch*.007+random()*.004)*c.sampleRate)
    if(i<x.length)x[i]+=v
   }
  }
  room.buffer=ir;send.gain.setTargetAtTime(mix,c.currentTime,.09)
 }
 space()
 const bank={},tails=new Set()
 let serial=0,step=0,beat=0,next=0,prev='',lastSound=0
 function play(name,dest,at,start,length,amp,rate=1,fade=.004,out=.065,tail=false){
  if(!bank[name])return
  const src=c.createBufferSource(),vol=c.createGain(),stop=at+length/rate
  src.buffer=bank[name];src.playbackRate.value=rate
  vol.gain.setValueAtTime(0,at)
  vol.gain.linearRampToValueAtTime(amp,at+fade)
  vol.gain.setValueAtTime(amp,Math.max(at+fade,stop-out))
  vol.gain.linearRampToValueAtTime(0,stop)
  src.connect(vol).connect(dest);src.start(at,start,length);src.stop(stop+.012)
  if(tail||dest===effect){tails.add(vol);src.onended=()=>tails.delete(vol)}
 }
 function ambience(){
  // Cerrar el bucle por fundido en potencia constante, sin salto de fase.
  const b=bank.tribuna,hz=b.sampleRate,n=Math.floor(46*hz),fade=Math.floor(2*hz)
  const loop=c.createBuffer(b.numberOfChannels,n,hz)
  for(let i=0;i<b.numberOfChannels;i++){
   const a=b.getChannelData(i),x=loop.getChannelData(i)
   x.set(a.subarray(fade,fade+n))
   for(let j=0;j<fade;j++){
    const k=j*Math.PI/(2*fade)
    x[n-fade+j]=x[n-fade+j]*Math.cos(k)+a[j]*Math.sin(k)
   }
  }
  const offset=11+random()*17
  for(const i of [0,1,2]){
   const src=c.createBufferSource()
   src.buffer=loop;src.loop=true
   src.playbackRate.value=[1,.982,1.017][i]
   src.connect(i?ends[i-1].bed:gain(wash,.83))
   src.start(c.currentTime,(offset+i*14.6)%46)
  }
 }
 let downbeat=null,wasSynced=false
 function musicLoop(b){
  const song=c.createBufferSource()
  song.buffer=b;song.loop=true;song.loopEnd=Math.min(b.duration,43.2)
  downbeat=c.currentTime+.04
  song.connect(scoreTone);song.start(downbeat)
  next=downbeat;beat=0
 }
 const ready=Promise.all(['contactos.wav','gol.mp3','tribuna.mp3','cabecera.mp3'].map(async file=>{
  const key=file.split('.')[0]
  try{
   const r=await fetch(asset(file))
   if(!r.ok)throw Error(String(r.status))
   const b=await c.decodeAudioData(await r.arrayBuffer())
   if(b.duration<({tribuna:61,gol:5,contactos:6.39,cabecera:43.19})[key])throw Error('sonido incompleto')
   bank[key]=b
   if(key==='tribuna')ambience()
   if(key==='cabecera')musicLoop(b)
   return true
  }catch(e){console.warn('Audio de cancha',file,e.message);return false}
 }))
 function sample(bus,id,level,speed=1){
  play('contactos',bus,c.currentTime,id*.4,.38,level,speed*(.971+.058*random()),.002,.052)
 }
 let lastReaction=-Infinity,focus=0
 function wave(time,side,duration,volume){
  const roof=venue==='puerto'?.75:venue==='sierra'?1.41:1
  for(const end of ends){
   const lag=roof*(.085+(1-end.side*side)*.093+random()*.06)
   play('tribuna',end.voices,time+lag,50.7+random()*2.32,duration,
    volume*(.83+random()*.23),.94+random()*.115,.13+lag,Math.min(2.3,duration*.57),true)
  }
 }
 function react(kind,x=0,energy=1){
  const now=c.currentTime
  if(now-lastReaction<.29)return
  lastReaction=now
  const scale=kind==='post'?1.27:kind==='save'?1.06:kind==='pass'?.64:.82
  wave(now,clamp(x/5,-1,1),1.21+random()*.75,scale*clamp(energy,.37,1))
 }
 function mood(event){
  const time=c.currentTime
  for(const v of tails){
   const a=v.gain
   if(a.cancelAndHoldAtTime)a.cancelAndHoldAtTime(time)
   else {a.cancelScheduledValues(time);a.setValueAtTime(a.value,time)}
   a.linearRampToValueAtTime(0,time+(event==='review'?1.23:.46))
  }
  tails.clear()
  if(event==='goal'){
   // El grito llega primero detrás del arco, luego se suma la otra cabecera.
   play('gol',effect,time+.063,0,4.97,.69,.974+.05*random(),.129,2.05)
   const near=focus>0?1:0
   play('gol',ends[near].voices,time+.19,.085,4.74,.27,1.039,.19,2.13,true)
   play('gol',ends[1-near].voices,time+.363,.17,4.62,.23,.927,.22,2.34,true)
   wave(time+.29,focus,7.63,1.02)
  }else if(event==='saved'||event==='caught'||event==='post'){
   wave(time,focus,event==='caught'?2.52:3.75,event==='post'?1.06:.92)
  }else if(event==='miss'){
   wave(time+.074,focus,2.43,.57)
  }
 }
 let nextGust=0,lastRain=-1,lastRoof,lastCue=-1
 function tick(state,threat,drum,clap,side=0){
  space()
  const now=c.currentTime
  const water=settings.rain||0
  if(water!==lastRain||venue!==lastRoof){
   rain.gain.setTargetAtTime(water**.74,now,.28)
   roof.gain.setTargetAtTime(venue==='puerto'?.89:venue==='sierra'?.16:.54,now,.36)
   wind.gain.setTargetAtTime((venue==='puerto'?.58:venue==='sierra'?1.27:.87)+.52*water,now,.45)
   lastRain=water;lastRoof=venue
  }
  if(now>=nextGust){
   for(let i=0;i<2;i++){
    const strength=.064+.022*Math.sin(now*.83+i*1.9)+.015*Math.sin(now*1.82+i)
    gusts[i].gain.setTargetAtTime(strength,now,.24)
   }
   nextGust=now+.14
  }
  if(state!==prev){
   if(state==='replay')mood('review')
   prev=state;lastSound=now
  }
  const age=now-lastSound
  // El remate manda. No reiniciar el tema al pasar a cámara lenta.
  const value=state==='runup'?.17:state==='flight'?.105:state==='aim'?.68:
   state==='result'&&age<1.45?.22:state==='replay'?.97:state==='end'?1.08:.81
  if(value!==lastCue){
   const time=value<lastCue?.065:.38
   cue.gain.setTargetAtTime(value,now,time)
   scoreTone.frequency.setTargetAtTime(value<.3?2600:14600,now,time)
   lastCue=value
  }
  if(state==='flight')focus=clamp(side,-1,1)
  const level=state==='aim'?1.05:state==='runup'?.58:state==='flight'?.65+threat*1.21:
   state==='replay'?.41:state==='intro'?.28:1
  if(bank.tribuna){
   wash.gain.setTargetAtTime(level,now,state==='runup'?.13:state==='flight'?.104:.33)
   for(const end of ends){
    const turn=end.side*side
    const energy=.56+.14*Math.sin(now*.78+2*end.side)+threat*(.63+.39*turn)
    end.bed.gain.setTargetAtTime(.32*energy,now,.24)
    const base=venue==='puerto'?3680:venue==='sierra'?1840:2890
    end.distant.frequency.setTargetAtTime(base*(state==='replay'?.53:.94+energy*.58),now,.21)
   }
  }
  const sync=downbeat!==null&&settings.music>0
  if(now>next+.31||sync&&!wasSynced){
   if(sync){beat=Math.ceil((now-downbeat)/.3);next=downbeat+beat*.3}
   else next=now+.06
  }
  wasSynced=sync
  while(next<now+.093){
   const i=beat++%32,l=.68+.32*random()
   if(state==='aim'&&age>.6&&i<27){
    if([0,3,4,8,12,14,16,19,20,23,24].includes(i))drum(next,(sync?.25:.38)*l)
    if(i%4===2)for(const end of ends){
     clap(next+random()*.06,l*(.19+.19*random()),end.claps)
     clap(next+.045+random()*.065,.15*l,end.claps)
    }
   }
   next+=sync?.3:(venue==='puerto'?.24:venue==='sierra'?.29:.265)+.012*Math.sin(beat*.48)+random()*.013
  }
 }
 return {ready,field,stands,percussion,send,mood,tick,bank,react,random,
  mix(){
   for(const [bus,key] of [[field,'pitch'],[stands,'terrace'],[climate,'weather'],[music,'music']])
    bus.gain.setTargetAtTime(settings[key]??0,c.currentTime,.023)
  },
  boot(bus,kind,level,speed){
   const id=kind==='picada'?5:kind==='interior'?1:kind==='exterior'?2:kind==='rasante'?4:serial++%5
   sample(bus,id,level*.84,speed)
   sample(bus,6+serial++%4,.22*level,speed*.98)
  },
  sole(bus,level,wet,brake=0){
   sample(bus,10+step++%6,level*.285,wet?.94:1.04)
   if(brake>.2)play('contactos',bus,c.currentTime+.026,(10+step++%6)*.4+.015,.233,level*.41*brake,wet?.71:.86,.017,.091)
  },
  leather(bus,strength,glove){
   sample(bus,glove?5:6+serial++%4,strength*(glove?.36:.22),glove?1.17:.79)
  },
  bounce(bus,level,speed){sample(bus,5,level*.47,speed*.91)}
 }
}
