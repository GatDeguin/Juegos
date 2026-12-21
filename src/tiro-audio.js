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
 const stands=gain(output,settings.terrace),field=gain(output,settings.pitch)
 const wash=gain(stands,0),effect=gain(stands),percussion=gain(stands)
 const pan=(dest,x)=>{
  if(!c.createStereoPanner)return dest
  const p=c.createStereoPanner()
  p.pan.value=x;p.connect(dest);return p
 }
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
 const ready=Promise.all(['contactos.wav','gol.mp3','tribuna.mp3'].map(async file=>{
  const key=file.split('.')[0]
  try{
   const r=await fetch(asset(file))
   if(!r.ok)throw Error(String(r.status))
   const b=await c.decodeAudioData(await r.arrayBuffer())
   if(b.duration<({tribuna:61,gol:5,contactos:6.39})[key])throw Error('sonido incompleto')
   bank[key]=b
   if(key==='tribuna')ambience()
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
   a.linearRampToValueAtTime(0,time+.25)
  }
  tails.clear()
  if(event==='goal'){
   // El grito llega primero detrás del arco, luego se suma la otra cabecera.
   play('gol',effect,time+.063,0,4.97,.81,.974+.05*random(),.129,2.05)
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
 function tick(state,threat,drum,clap,side=0){
  space()
  const now=c.currentTime
  if(state!==prev){
   if(state==='replay')mood('review')
   prev=state;lastSound=now
  }
  const age=now-lastSound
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
  if(now>next+.31)next=now+.06
  while(next<now+.093){
   const i=beat++%32,l=.68+.32*random()
   if(state==='aim'&&age>.6&&i<27){
    if([0,3,4,8,12,14,16,19,20,23,24].includes(i))drum(next,.38*l)
    if(i%4===2)for(const end of ends){
     clap(next+random()*.06,l*(.19+.19*random()),end.claps)
     clap(next+.045+random()*.065,.15*l,end.claps)
    }
   }
   next+=(venue==='puerto'?.24:venue==='sierra'?.29:.265)+.012*Math.sin(beat*.48)+random()*.013
  }
 }
 return {ready,field,stands,percussion,send,mood,tick,bank,react,
  mix(){field.gain.setTargetAtTime(settings.pitch,c.currentTime,.03);stands.gain.setTargetAtTime(settings.terrace,c.currentTime,.03)},
  boot(bus,kind,level,speed){
   const id=kind==='picada'?5:kind==='interior'?1:kind==='exterior'?2:kind==='rasante'?4:serial++%5
   sample(bus,id,level*.84,speed)
   sample(bus,6+serial++%4,.22*level,speed*.98)
  },
  sole(bus,level,wet,brake=0){
   sample(bus,10+step++%6,level*.38,wet?.89:1.04)
   if(brake>.2)play('contactos',bus,c.currentTime+.026,(10+step++%6)*.4+.015,.233,level*.41*brake,wet?.71:.86,.017,.091)
  },
  leather(bus,strength,glove){
   sample(bus,glove?5:6+serial++%4,strength*(glove?.36:.22),glove?1.17:.79)
  },
  bounce(bus,level,speed){sample(bus,5,level*.47,speed*.91)}
 }
}
