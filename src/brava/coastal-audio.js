import breaker from './audio/rompiente.mp3'
import plunge from './audio/inmersion.mp3'
import thunder from './audio/trueno.mp3'
import {clamp} from './surf.mjs'
import {thunderAge} from './storm.mjs'

// Crossfade the tail into the start, then loop from the end of that overlap.
// Both channels keep the spatial cues of the same stretch of water.
function washLoop(ctx,buffer){
 const fade=Math.floor(.84*buffer.sampleRate),length=buffer.length-fade
 const out=ctx.createBuffer(buffer.numberOfChannels,length,buffer.sampleRate)
 for(let channel=0;channel<out.numberOfChannels;channel++){
   const src=buffer.getChannelData(channel),dst=out.getChannelData(channel)
   dst.set(src.subarray(fade))
   for(let i=0;i<fade;i++){
     const t=(i+.5)*Math.PI/(2*fade)
     dst[length-fade+i]=src[length+i]*Math.cos(t)+src[i]*Math.sin(t)
   }
 }
 return out
}

// A small cloud of resonating air pockets heard from inside the splash.
// Each has its own radius, damping time and location in the stereo field.
function airPockets(ctx){
 const sr=ctx.sampleRate,out=ctx.createBuffer(2,Math.floor(1.92*sr),sr)
 const l=out.getChannelData(0),r=out.getChannelData(1)
 let seed=937
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let n=0;n<286;n++){
   const onset=1.77*random()**1.65,start=Math.floor(onset*sr)
   const hz=156+1450*random()**2,decay=.007+2.2/hz
   const pan=random()*1.57,level=(.02+.18*random()**3)*Math.exp(-.84*onset)
   const a=Math.cos(pan)*level,b=Math.sin(pan)*level
   for(let j=0;j<decay*6*sr&&start+j<out.length;j++){
     const t=j/sr
     const x=Math.sin(2*Math.PI*hz*t*(1+2.7*t))*Math.exp(-t/decay)*(1-Math.exp(-t*1690))
     l[j+start]+=a*x;r[j+start]+=b*x
   }
 }
 return out
}

export function coastAudio(ctx,bus,underBus){
 const active=new Set()
 let entry,roll,bubbles
 function water(pan){
   const gain=ctx.createGain(),position=ctx.createStereoPanner(),filter=ctx.createBiquadFilter()
   gain.gain.value=0;position.pan.value=pan
   filter.type='lowpass';filter.Q.value=-3
   filter.connect(gain).connect(position).connect(bus)
   return {start(buffer,speed,offset){
     const src=ctx.createBufferSource()
     src.buffer=buffer;src.loop=true;src.playbackRate.value=speed
     src.connect(filter);src.start(ctx.currentTime,offset)
   },gain:gain.gain,pan:position.pan,hz:filter.frequency}
 }
 const face=water(.39),foam=water(-.33)
 // Keep the dry graph live while the browser decodes local MP3s. Offline
 // rendering waits for all assets before scheduling the first sample.
 const decode=bytes=>ctx.decodeAudioData(bytes.slice().buffer)
 const ready=Promise.all([breaker,plunge,thunder].map(decode)).then(([wave,hit,rumble])=>{
   const wash=washLoop(ctx,wave)
   entry=hit;roll=rumble;bubbles=airPockets(ctx)
   face.start(wash,1,1.4)
   foam.start(wash,.814,6.2)
   return true
 }).catch(()=>false)

 // Sources started for a maneuver must not leak across a replay cut or
 // into another player's turn. Each one has its own short release.
 function play(buffer,time,level,pan,rate=1,offset=0,duration=Infinity,under=false){
   if(!buffer||offset>=buffer.duration)return
   const span=Math.min(duration,(buffer.duration-offset)/rate)
   if(span<.025)return
   const src=ctx.createBufferSource(),gain=ctx.createGain(),pos=ctx.createStereoPanner()
   src.buffer=buffer;src.playbackRate.value=rate;pos.pan.value=pan
   gain.gain.setValueAtTime(0,time)
   gain.gain.linearRampToValueAtTime(level,time+Math.min(.008,span*.2))
   gain.gain.setValueAtTime(level,time+span-Math.min(.098,span*.35))
   gain.gain.linearRampToValueAtTime(0,time+span)
   src.connect(gain).connect(pos).connect(under?underBus:bus)
   const voice={src,gain:gain.gain,end:time+span}
   active.add(voice);src.onended=()=>active.delete(voice)
   src.start(time,offset);src.stop(time+span)
 }
 function clear(time){
   for(const voice of active){
     if(voice.end<=time)continue
     const {src,gain}=voice
     if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(time)
     else gain.cancelScheduledValues(time)
     gain.setTargetAtTime(0,time,.008)
     src.stop(Math.min(voice.end,time+.048))
   }
   active.clear()
 }
 function follow(s,pov,time,prev,depth,wet,air){
   const speed=clamp(s.speed/9,.45,1.26),lean=s.lean
   const proximity=pov?1.13:.94
   const surface=(1-.55*air)*(1-.79*wet)
   // The right wall wraps around the listener and the foam crosses to
   // the left as the barrel closes. Change the two arrivals independently.
   face.gain.setTargetAtTime((2.44+.61*speed+1.48*depth)*surface,time,.087)
   face.pan.setTargetAtTime(.46-.84*depth+.09*lean,time,.14)
   face.hz.setTargetAtTime(9250-4460*depth+1280*lean,time,.1)
   foam.gain.setTargetAtTime((1.59+.82*depth+.76*s.splash)*proximity*surface,time,.07)
   foam.pan.setTargetAtTime(-.39+.96*depth-.2*lean,time,.16)
   foam.hz.setTargetAtTime(4100+3540*speed+1740*depth,time,.08)

   if(roll&&s.wind){
     const age=thunderAge(s.t)
     if(age>=0&&(!prev?.wind||thunderAge(prev.t)<0)){
       const rate=.95+.076*Math.sin(s.t-age)
       play(roll,time,3.66,-.32,rate,age*rate)
     }
   }
   if(!entry)return
   const elapsed=s.origin?s.age-s.impact:-1
   const from=prev?.origin?prev.age-prev.impact:-1
   if(elapsed>=0&&from<0){
     const force=clamp(s.entrySpeed/4.6,.68,1.15)
     play(entry,time,2.36*force,-.12,.93,elapsed*.93)
   }
   // The third-person camera stays over the splash briefly. The POV mic
   // follows the head directly below the surface.
   const dive=pov?.016:.44
   if(elapsed>=dive&&from<dive)play(bubbles,time,.77,.04,1,elapsed-dive,2,true)
   if(!prev||s.origin)return
   if(s.touch&&!prev.touch)play(entry,time,pov?.74:.44,.76,1.67,.19,.48)
   if(s.cuts>prev.cuts)play(entry,time,.96,-.61,1.26,.104,.69)
   if(s.air&&!prev.air)play(entry,time,.85,.1,1.28,.145,.54)
   if(s.splash>prev.splash+.36){
     const force=clamp((s.slam?.descent??5.4)/5.4,.48,1.12)
     play(entry,time,.88*force,-.16,1.17,0,.78)
     play(entry,time+.074,1.06*force,.52,.93,.154,1.02)
   }
 }
 return {ready,clear,follow,play}
}
