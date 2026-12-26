import {clamp,tube,smooth} from './surf.mjs'
import {coastAudio} from './coastal-audio.js'

// The live sound and the offline camera reel share this mix. Each emitter has
// its own noise, position, bandwidth and time constant. No microphone input.
export function oceanMix(ctx){
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-11;limiter.knee.value=8;limiter.ratio.value=7
 limiter.attack.value=.002;limiter.release.value=.17
 master.gain.value=0
 const submerged=ctx.createBiquadFilter()
 submerged.type='lowpass';submerged.frequency.value=21000
 // Reserve headroom for coincident rail spray, body impact and surf.
 const output=ctx.createGain()
 output.gain.value=.85
 const surface=ctx.createGain(),bassCut=ctx.createBiquadFilter()
 bassCut.type='highpass';bassCut.frequency.value=29;bassCut.Q.value=-3
 surface.connect(submerged).connect(master)
 master.connect(bassCut).connect(limiter).connect(output).connect(ctx.destination)
 const coast=coastAudio(ctx,surface,master)
 // Early reflections from the moving roof, with more absorption on the
 // longer path. Feed forward only, so a cut cannot leave a feedback tail.
 const reflections=ctx.createGain()
 reflections.gain.value=0
 for(const [lag,pan,frequency] of [[.027,-.84,2620],[.051,.73,1620]]){
   const path=ctx.createDelay(.08),absorb=ctx.createBiquadFilter(),side=ctx.createStereoPanner()
   path.delayTime.value=lag;side.pan.value=pan
   absorb.type='lowpass';absorb.frequency.value=frequency
   surface.connect(path).connect(absorb).connect(side).connect(reflections)
 }
 reflections.connect(submerged)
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
   source.connect(filter).connect(gain).connect(position).connect(surface)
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
 // Short, deterministic pressure impulses. The wet slap has a broadband
 // attack, a low hull resonance and a falling pitch as the rail unloads.
 const impulse=ctx.createBuffer(1,Math.round(ctx.sampleRate*.38),ctx.sampleRate)
 const samples=impulse.getChannelData(0)
 let phase=0,rough=0
 for(let i=0;i<samples.length;i++){
   const t=i/ctx.sampleRate
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const noise=seed/2147483648-1
   rough+=.19*(noise-rough)
   phase+=Math.PI*2*(69+89*Math.exp(-t*29))/ctx.sampleRate
   samples[i]=(1-Math.exp(-t*1800))*(Math.sin(phase)*.63*Math.exp(-t*21)+
     .67*noise*Math.exp(-t*69)+1.51*rough*Math.exp(-t*13))
 }
 function slap(time,rate,volume,pan){
   coast.play(impulse,time,volume,pan,rate)
 }
 const spray=emitter('bandpass',3250,.49,.16)
 let playing=false,prev
 return {
   output,ready:coast.ready,
   update(s,pov=false,time=ctx.currentTime){
     const continuous=playing&&prev&&s.tick>=prev.tick&&s.tick-prev.tick<=8&&s.wind===prev.wind
     if(!continuous)coast.clear(time)
     if(continuous&&s.tick>prev.tick){
       if(s.air&&!prev.air)slap(time,1.3,.139,.15)
       if(s.touch&&!prev.touch)slap(time,2.23,pov?.065:.036,.78)
       if(s.held&&!prev.held)slap(time,1.37,.162,.31)
       if(!s.origin&&(s.splash>prev.splash+.36||s.failed==='Recepción dura'&&prev.air)){
         const force=clamp((s.slam?.descent??5.4)/5.4,.48,1.12)
         slap(time,.84,.26*force,-.12);slap(time+.053,1.18,.086*force,.42)
       }
       if(s.origin&&s.age>=s.impact&&(prev.age||0)<s.impact){
         const force=clamp((s.entrySpeed??4.6)/4.6,.63,1.12)
         slap(time,.67,.32*force,-.16)
       }
       if(s.cuts>prev.cuts)slap(time,1.73,.102,-.63)
     }
     const tubeDepth=tube(s.t),hit=s.splash*s.splash
     const air=clamp(s.air*3.5),speed=clamp(s.speed*.096,.54,1.16)
     const gust=.56+.21*Math.sin(s.d*.39-s.t)+.18*Math.sin(.94*s.d+s.x*1.48-s.t*1.94)
     const level=pov?1.12:1
     const set=(param,v,lag=.062)=>param.setTargetAtTime(v,time,lag)
     const wet=s.origin?smooth(-.035,.15,s.age-s.impact-(pov?.01:.44)):0
     coast.follow(s,pov,time,continuous?prev:null,tubeDepth,wet,air)
     prev={tick:s.tick,t:s.t,wind:s.wind,age:s.age,origin:!!s.origin,impact:s.impact,
       air:s.air,touch:s.touch,held:s.held,splash:s.splash,cuts:s.cuts}
     set(submerged.frequency,18800*Math.exp(-3.64*wet),.023)
     set(reflections.gain,tubeDepth*(pov?.177:.115)*(1-wet),.084)
     if(!playing){set(master.gain,.66,.026);playing=true}
     const takeoff=s.air?Math.exp(-8*Math.max(0,s.t-s.released)):0
     const wash=s.slam&&!s.origin?Math.exp(-3.9*Math.max(0,s.t-s.slam.t)):0
     set(spray.gain,.126*takeoff+.067*hit+.082*wash+.108*(s.cutPower||0),.031)
     set(spray.filter.frequency,1580+1940*takeoff+2460*hit)
     set(spray.pan,.63-.92*hit-.61*air)
     set(body.gain,(.54+.35*gust+.39*tubeDepth+.59*hit)*(1-.68*air)*(1-.47*wet),.074)
     set(body.filter.frequency,182-49*tubeDepth+110*hit)
     set(pocket.gain,.13+tubeDepth*(.42+.34*gust)+.27*hit+.84*wet,.15)
     set(pocket.filter.frequency,113+15*gust-21*tubeDepth,.11)
     set(lip.pan,.62-.99*tubeDepth+.08*s.lean,.19)
     set(lip.filter.frequency,936-491*tubeDepth+226*gust,.092)
     set(lip.gain,(.078+.04*gust+.086*tubeDepth+.059*hit)*(1-.72*air))
     const cut=(.041+.024*gust+.021*s.low)*speed*(1-.98*air)*level*(1-.95*wet)
     for(const [rail,sign] of [[left,-1],[right,1]]){
       const load=Math.max(0,-sign*s.lean)
       const chop=.77+.14*Math.sin(4.42*s.d+sign)+.09*Math.sin(6.13*s.d-sign*2.4)
       set(rail.gain,cut*(.55+2.15*load)*chop+hit*.051+wash*.057,.029)
       set(rail.filter.frequency,1310+gust*741+1295*load+2540*hit)
     }
     set(drag.gain,s.touch?level*(.086+.03*gust)*(.82+.16*Math.sin(s.d*3.6)):0,.022)
     set(drag.filter.frequency,2860+gust*1870)
     set(wind.gain,(.038+.058*gust+.232*air+(s.wind?.133*gust:0))*speed*(1-.68*tubeDepth),.11)
     set(wind.filter.frequency,797+1240*air-384*tubeDepth+(s.wind?410:0))
   },
   silence(time=ctx.currentTime){
     master.gain.setTargetAtTime(0,time,.028)
     coast.clear(time)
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
