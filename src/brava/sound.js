import {tube} from './surf.mjs'
let ctx,volume,tone,enabled=false
export const sound={
 set(on){
  enabled=on
  if(!on||!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext()
   const waves=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=waves.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   const input=ctx.createBufferSource()
   input.loop=true;input.buffer=waves
   volume=ctx.createGain();volume.gain.value=0
   tone=ctx.createBiquadFilter();tone.type='lowpass';tone.Q.value=.3
   const wind=ctx.createBiquadFilter();wind.type='peaking';wind.frequency.value=132;wind.gain.value=11
   input.connect(wind).connect(tone).connect(volume).connect(ctx.destination);input.start()
  }
  ctx.resume().catch(()=>{})
 },
 silence(){if(ctx)volume.gain.setTargetAtTime(0,ctx.currentTime,.045)},
 update(s){
  if(!ctx||!enabled)return
  const c=tube(s.t)
  tone.frequency.setTargetAtTime(2350-1800*c+1450*Math.abs(s.turn)+1600*s.touch+3100*s.splash,ctx.currentTime,.08)
  volume.gain.setTargetAtTime(.15+.034*Math.sin(s.t*4)+.11*c-.079*s.air+.047*Math.abs(s.dx)+.21*s.splash**2,ctx.currentTime,.12)
 }
}
