import {clamp,tube} from './surf.mjs'

// The live sound and the offline camera reel share this mix. Each emitter has
// its own noise, position, bandwidth and time constant. No microphone input.
export function oceanMix(ctx){
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-10;limiter.knee.value=7;limiter.ratio.value=5
 limiter.attack.value=.005;limiter.release.value=.18
 master.gain.value=0
 master.connect(limiter).connect(ctx.destination)
 let seed=83441
 function emitter(type,hz,q,pan){
   const waves=ctx.createBuffer(1,24000*7,24000),samples=waves.getChannelData(0)
   for(let i=0;i<samples.length;i++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     samples[i]=seed/2147483648-1
   }
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
   source.buffer=waves;source.loop=true
   filter.type=type;filter.frequency.value=hz;filter.Q.value=q
   const gain=ctx.createGain(),position=ctx.createStereoPanner()
   position.pan.value=pan;gain.gain.value=0
   source.connect(filter).connect(gain).connect(position).connect(master)
   source.start()
   return {filter,gain:gain.gain,pan:position.pan}
 }
 const body=emitter('lowpass',232,.15,.08)
 const pocket=emitter('bandpass',129,.92,-.23)
 const lip=emitter('bandpass',760,.45,.51)
 const left=emitter('bandpass',1760,.56,-.76)
 const right=emitter('bandpass',2030,.55,.76)
 const drag=emitter('bandpass',3700,.73,.9)
 const wind=emitter('lowpass',1050,.37,-.08)
 let playing=false
 return {
   output:limiter,
   update(s,pov=false,time=ctx.currentTime){
     const tubeDepth=tube(s.t),hit=s.splash*s.splash
     const air=clamp(s.air*3.5),speed=clamp(s.speed*.096,.54,1.16)
     const gust=.56+.21*Math.sin(s.d*.39-s.t)+.18*Math.sin(.94*s.d+s.x*1.48-s.t*1.94)
     const level=pov?1.12:1
     const set=(param,v,lag=.062)=>param.setTargetAtTime(v,time,lag)
     if(!playing){set(master.gain,.66,.026);playing=true}
     set(body.gain,1.32+.56*gust+.61*tubeDepth+1.74*hit,.074)
     set(body.filter.frequency,219-66*tubeDepth+190*hit)
     set(pocket.gain,.21+tubeDepth*(1.04+.68*gust)+.41*hit,.15)
     set(pocket.filter.frequency,113+15*gust-21*tubeDepth,.11)
     set(lip.pan,.62-.99*tubeDepth+.08*s.lean,.19)
     set(lip.filter.frequency,936-491*tubeDepth+226*gust,.092)
     set(lip.gain,.22+.094*gust+.27*tubeDepth+.12*hit)
     const cut=(.11+.068*gust+.033*s.low)*speed*(1-.95*air)*level
     for(const [rail,sign] of [[left,-1],[right,1]]){
       const load=Math.max(0,-sign*s.lean)
       set(rail.gain,cut*(.72+1.32*load)+hit*.34,.031)
       set(rail.filter.frequency,1310+gust*741+1295*load+2540*hit)
     }
     set(drag.gain,s.touch?level*(.122+.066*gust):0,.022)
     set(drag.filter.frequency,2860+gust*1870)
     set(wind.gain,(.083+.085*gust+.42*air)*speed,.11)
     set(wind.filter.frequency,797+664*air-293*tubeDepth)
   },
   silence(time=ctx.currentTime){
     master.gain.setTargetAtTime(0,time,.028)
     playing=false
   }
 }
}

let ctx,mix,feed,enabled=false
export const sound={
 set(on){
   enabled=on
   if(!on){mix?.silence();return}
   if(!window.AudioContext)return
   if(!ctx){ctx=new AudioContext();mix=oceanMix(ctx)}
   ctx.resume().catch(()=>{})
 },
 silence(){mix?.silence()},
 update(s,pov){if(enabled)mix?.update(s,pov)},
 // Return a disposable track. Closing an export must not stop live audio.
 track(){
   if(!enabled||!mix||!ctx.createMediaStreamDestination)return null
   if(!feed){feed=ctx.createMediaStreamDestination();mix.output.connect(feed)}
   return feed.stream.getAudioTracks()[0].clone()
 }
}
