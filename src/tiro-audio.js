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
 function play(name,dest,at,start,length,amp,rate=1,fade=.004,out=.065){
  if(!bank[name])return
  const src=c.createBufferSource(),vol=c.createGain(),stop=at+length/rate
  src.buffer=bank[name];src.playbackRate.value=rate
  vol.gain.setValueAtTime(0,at)
  vol.gain.linearRampToValueAtTime(amp,at+fade)
  vol.gain.setValueAtTime(amp,Math.max(at+fade,stop-out))
  vol.gain.linearRampToValueAtTime(0,stop)
  src.connect(vol).connect(dest);src.start(at,start,length);src.stop(stop+.012)
  if(dest===effect){tails.add(vol);src.onended=()=>tails.delete(vol)}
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
  const src=c.createBufferSource()
  src.buffer=loop;src.loop=true;src.connect(wash);src.start(c.currentTime,11+random()*17)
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
   play('gol',effect,time+.072,0,5.04,.97,.97+.065*random(),.16,2.4)
   play('tribuna',effect,time+.22,51.5,8.1,1.33,1,.56,3.9)
  }else if(event==='saved'||event==='caught'||event==='post'){
   play('tribuna',effect,time+.12,52.1,3.7,1.2,1,.21,1.58)
  }else if(event==='miss'){
   play('tribuna',effect,time+.14,51.45,2.3,.77,.96,.16,1.04)
  }
 }
 function tick(state,threat,drum,clap){
  space()
  const now=c.currentTime
  if(state!==prev){prev=state;lastSound=now}
  const age=now-lastSound
  const level=state==='aim'?1.18:state==='runup'?.67:state==='flight'?.53+threat*1.11:state==='replay'?.43:state==='intro'?.28:1
  if(bank.tribuna)wash.gain.setTargetAtTime(level,now,state==='runup'?.17:.31)
  if(now>next+.31)next=now+.06
  while(next<now+.093){
   const i=beat++%32,l=.68+.32*random()
   if(state==='aim'&&age>.6&&i<27){
    if([0,3,4,8,12,14,16,19,20,23,24].includes(i))drum(next,.38*l)
    if(i%4===2)clap(next,.43*l)
   }
   next+=.265+.012*Math.sin(beat*.48)+random()*.013
  }
 }
 return {ready,field,stands,percussion,send,mood,tick,bank,
  mix(){field.gain.setTargetAtTime(settings.pitch,c.currentTime,.03);stands.gain.setTargetAtTime(settings.terrace,c.currentTime,.03)},
  boot(bus,kind,level,speed){
   const id=kind==='picada'?5:kind==='interior'?1:kind==='exterior'?2:kind==='rasante'?4:serial++%5
   sample(bus,id,level*.84,speed)
   sample(bus,6+serial++%4,.22*level,speed*.98)
  },
  sole(bus,level,wet){sample(bus,10+step++%6,level*.27,wet?.89:1.04)},
  bounce(bus,level,speed){sample(bus,5,level*.47,speed*.91)}
 }
}
