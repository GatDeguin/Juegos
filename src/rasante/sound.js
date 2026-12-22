import {wall,path,clamp,blend,gap} from './flight.mjs'
export function air(createContext=()=>new AudioContext()){
 let ctx,out,wind,echo,pan,near,water,buf,whistle,pressure,sweep
 function start(){
  if(ctx){ctx.resume();return}
  ctx=createContext()
  out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination)
  buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  const samples=buf.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const src=ctx.createBufferSource();src.buffer=buf;src.loop=true
  wind=ctx.createBiquadFilter();wind.type='lowpass'
  echo=ctx.createBiquadFilter();echo.type='bandpass';echo.Q.value=4
  near=ctx.createGain();pan=ctx.createStereoPanner()
  // Broad air hiss over the helmet, pitching down as an obstacle passes.
  whistle=ctx.createBiquadFilter();whistle.type='bandpass';whistle.Q.value=.84
  pressure=ctx.createGain();pressure.gain.value=0;sweep=ctx.createStereoPanner()
  src.connect(whistle).connect(pressure).connect(sweep).connect(out)
  const mist=ctx.createBiquadFilter(),cliff=ctx.createStereoPanner()
  mist.type='bandpass';mist.frequency.value=445;mist.Q.value=.48
  water=ctx.createGain();water.gain.value=0;cliff.pan.value=-.74
  src.connect(mist).connect(water).connect(cliff).connect(out)
  src.connect(wind).connect(out);src.connect(echo).connect(near).connect(pan).connect(out);src.start()
 }
 function update(f,play,t=ctx?.currentTime){
  if(!ctx)return
  out.gain.setTargetAtTime(play?.52:0,t,.09)
  if(!play)return
  const h=f.y-path(f.s),L=f.x-wall(f.s,0,h),R=wall(f.s,1,h)-f.x
  const clearance=s=>gap(f.x+Math.tan(f.yaw)*s,f.y+Math.tan(f.pitch)*s,f.s+s)
  const closing=clamp((clearance(-5)-clearance(5))*.16,-1,1)
  const rush=blend(f.speed,30,68),pass=1-blend(f.gap,.45,10)
  const left=gap(f.x-1.1,f.y,f.s),right=gap(f.x+1.1,f.y,f.s)
  const side=clamp((left-right)*.43,-1,1)
  whistle.frequency.setTargetAtTime(1140+1480*rush+pass*(515*closing+270),t,.036)
  pressure.gain.setTargetAtTime(rush*(.085+.13*f.tuck+.49*pass),t,.039)
  sweep.pan.setTargetAtTime(side,t,.044)
  const gate=blend(f.s,1610,1668)*(1-blend(f.s,1678,1725))
  const falls=blend(f.s,2020,2160)*(1-blend(f.s,2180,2350))
  water.gain.setTargetAtTime(.53*gate+1.16*falls,t,.14)
  const gust=f.t<0?(164+69*Math.sin((f.idle+f.t)*2.7))*(1-blend(f.t,-.59,0)):0
  wind.frequency.setTargetAtTime(95+gust+f.speed**2*.18,t,.08)
  echo.frequency.setTargetAtTime(720+f.speed*22,t,.09)
  near.gain.setTargetAtTime(clamp(1-f.gap/9)*1.28,t,.08)
  pan.pan.setTargetAtTime(pass*side+(1-pass)*clamp((L-R)*.19,-1,1),t,.07)
 }
 function note(hit=false){
  if(!ctx)return
  const s=ctx.createOscillator(),a=ctx.createGain(),t=ctx.currentTime
  s.type=hit?'triangle':'sine';s.frequency.value=hit?140:460
  s.frequency.exponentialRampToValueAtTime(hit?32:920,t+.19)
  a.gain.value=hit?.34:.054;a.gain.exponentialRampToValueAtTime(.001,t+.35)
  s.connect(a).connect(ctx.destination);s.start();s.stop(t+.36)
 }
 function pushOff(){
  if(!ctx)return
  const t=ctx.currentTime
  // Semilla de grava, roce de nylon y presión al tensar el traje.
  for(const [delay,len,hz,end,level] of [[0,.12,316,127,.41],[.019,.28,3410,810,.106],[.077,.14,5090,1620,.052],[.15,.44,290,880,.19],[.69,.71,1950,321,.12],[.86,.45,327,125,.23]]){
   const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),a=ctx.createGain(),at=t+delay
   s.buffer=buf;b.type='bandpass';b.Q.value=.87
   b.frequency.setValueAtTime(hz,at);b.frequency.exponentialRampToValueAtTime(end,at+len)
   a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(level,at+len*.13)
   a.gain.exponentialRampToValueAtTime(.0001,at+len)
   s.connect(b).connect(a).connect(out);s.start(at,delay+.35,len)
  }
 }
 function deploy(t=ctx?.currentTime){
  if(!ctx)return
  const src=ctx.createBufferSource(),sail=ctx.createBiquadFilter(),gain=ctx.createGain()
  src.buffer=buf;sail.type='lowpass';sail.frequency.value=270
  sail.frequency.exponentialRampToValueAtTime(2450,t+.34)
  sail.frequency.exponentialRampToValueAtTime(490,t+1.25)
  const volume=gain.gain
  volume.value=.001
  for(const [delay,a] of [[.22,.04],[.34,.55],[.49,.17],[.69,.34],[1.18,.09],[2.98,.001]])volume.exponentialRampToValueAtTime(a,t+delay)
  src.connect(sail).connect(gain).connect(ctx.destination);src.start();src.stop(t+3)
 }
 return {start,update,note,deploy,pushOff}
}
