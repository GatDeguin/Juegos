import tierra from './audio/tierra.pcm'
import puente from './audio/puente.pcm'
import agua from './audio/agua.pcm'
import bufido from './audio/bufido.pcm'
import trueno from './audio/trueno.pcm'
import {delta,clamp} from './trayecto.js'

export function ambiente(){
  let ctx,out,enabled=true,wind,stream,rain,lastStorm=0,muted=false,count=0,meters=[]
  const clips={},hits={}
  let canopy,sand,horse,breathAt=0,duckUntil=0,breaths=0,nextBreath=0
  const active=new Set()
  function loop(hz,type,pan,len){
    const size=Math.floor(ctx.sampleRate*len),b=ctx.createBuffer(1,size,ctx.sampleRate),data=b.getChannelData(0)
    for(let i=0;i<size;i++)data[i]=Math.random()*2-1
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),gain=ctx.createGain(),p=ctx.createStereoPanner()
    p.pan.value=pan;src.buffer=b;src.loop=true;f.type=type;f.Q.value=.4;f.frequency.value=hz;gain.gain.value=0
    src.connect(f).connect(p).connect(gain).connect(out);src.start()
    return gain.gain
  }
  function arm(){
    if(!enabled||!window.AudioContext)return
    if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
    ctx=new AudioContext()
    out=ctx.createGain();out.gain.value=0
    const limit=ctx.createDynamicsCompressor()
    limit.threshold.value=-12;limit.ratio.value=6
    out.connect(limit).connect(ctx.destination)
    if(new URLSearchParams(location.search).has('qa')){
      const split=ctx.createChannelSplitter(2)
      limit.connect(split)
      meters=[0,1].map(i=>{
        const meter=ctx.createAnalyser();meter.fftSize=4096;split.connect(meter,i);return meter
      })
    }
    for(const [key,raw] of Object.entries({tierra,puente,agua,trueno,bufido})){
      const values=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2)
      const b=ctx.createBuffer(1,values.length,24000)
      b.copyToChannel(Float32Array.from(values,x=>x/32768),0)
      clips[key]=b
    }
    const grit=clips.arena=ctx.createBuffer(1,6240,24000),grains=grit.getChannelData(0)
    let dust=0
    for(let i=0;i<grains.length;i++){
      dust+=((Math.random()*2-1)-dust)*.56
      grains[i]=dust*(.19+Math.random()**7)*Math.min(i/230,1)*Math.exp(-i/1540)
    }
    // Short impacts off the canopy. Stereo timings are independent
    // and the rain bed remains below the obstacle signal.
    canopy=[-1,1].map(side=>{
      const b=ctx.createBuffer(1,side<0?90437:103223,24000),v=b.getChannelData(0)
      for(let i=0;i<260;i++){
        const j=Math.floor(Math.random()*(v.length-1250)),f=.13+Math.random()*.76,amp=.26*Math.random()**3
        for(let n=0;n<1152;n++)v[j+n]+=amp*Math.min(n/11,1)*Math.exp(-n/225)*(.64*Math.sin(f*n*(1+n*.00073))+Math.random()-.5)
      }
      const src=ctx.createBufferSource(),p=ctx.createStereoPanner(),gain=ctx.createGain()
      src.buffer=b;src.loop=true;p.pan.value=side*.73;gain.gain.value=0
      src.connect(p).connect(gain).connect(out);src.start()
      return gain.gain
    })
    rain=[loop(4250,'lowpass',-.81,4.1),loop(5100,'lowpass',.78,5.73)]
    wind=loop(255,'lowpass',-.2,6.7);stream=loop(850,'bandpass',.38,4.8)
    sand=loop(1810,'bandpass',.39,5.24)
    volume()
  }
  function volume(){
    if(ctx)out.gain.setTargetAtTime(enabled&&!muted?.82:0,ctx.currentTime,.038)
  }
  function sound(key,level,rate=1,pan=0,cutoff=0,delay=0){
    if(!ctx||!enabled||muted)return
    const src=ctx.createBufferSource(),gain=ctx.createGain(),p=ctx.createStereoPanner()
    src.buffer=clips[key];src.playbackRate.value=rate;gain.gain.value=level;p.pan.value=pan
    if(cutoff){
      const f=ctx.createBiquadFilter()
      f.frequency.value=cutoff;f.Q.value=.38
      src.connect(f).connect(gain)
    }else src.connect(gain)
    gain.connect(p).connect(out);src.start(ctx.currentTime+delay);count++
    const voice={src,gain}
    active.add(voice);src.onended=()=>active.delete(voice)
  }
  function fade(){
    if(!ctx)return
    for(const {src,gain} of active){
      gain.gain.setTargetAtTime(0,ctx.currentTime,.009)
      src.stop(ctx.currentTime+.06)
    }
    active.clear()
  }
  function emit(g,type,i,material){
    const rand=Math.random()
    if(type==='casco'){
      hits[material]=(hits[material]||0)+1
      const side=i%2?.27:-.27,load=clamp(g.speed/9.75)
      const wood=material==='madera',soft=material==='arena',wet=material==='charco'
      const level=(.20+load*.15+rand*.044)*(i<2?1:.77)*(g.dir<0?1.12:1)
      sound(wood?'puente':'tierra',level*(soft?.69:wood?1.19:1),.76+rand*.14+load*.12+(i<2?.04:0),side,
        soft?615:g.dry?1500:wood?0:2650)
      if(wet)sound('agua',.105+.16*load,.84+rand*.42,side)
      if(g.dry)sound('arena',soft?.23:.1,.8+rand*.35,side)
      if(g.clock>=breathAt&&g.pace>=nextBreath){
        const strain=1-g.effort
        sound('bufido',.10+.16*strain,.74+load*.38+rand*.14,-.09,1750)
        breathAt=g.clock+2.65-1.4*load-.75*strain
        nextBreath=g.pace+(load>.72?1.85:1.02);breaths++
      }
    }else if(type==='patina')sound('agua',.46,.55)
    else if(type==='aviso'){
      // Un tirón de rienda del lado libre. Una rama se indica en el centro.
      sound('tierra',.674,1.39,i*.84,3550)
      duckUntil=g.clock+.54
    }
    else if(type==='pasajero'||type==='entrega'||type==='retoma')sound('tierra',.17,.56,-.36)
    else if(['resopla','alto','llega','ganada'].includes(type)){
      sound('bufido',.37,.84+rand*.23)
      duckUntil=g.clock+.81
      if(type==='alto')sound('tierra',.26,.47,-.12,970)
    }
  }
  function set(g,t,quiet){
    if(!ctx)return
    if(horse!==g){
      if(horse&&horse.dry!==g.dry)fade()
      horse=g;breathAt=1.32;nextBreath=0;duckUntil=0;breaths=0
      for(const key of Object.keys(hits))delete hits[key]
    }
    if(muted!==quiet){muted=quiet;volume()}
    const k=ctx.currentTime,front=g.dry?0:clamp(1-delta(g.s)/41)
    const space=g.clock<duckUntil?.52:1
    for(let i=0;i<2;i++)rain[i].setTargetAtTime(g.dry?0:space*(.047+.009*Math.sin(t*.42+i)+.014*g.clock/g.limit),k,space<1?.045:.19)
    const gust=.5+.5*Math.sin(t*.74+Math.sin(t*.37))
    for(let i=0;i<2;i++)canopy[i].setTargetAtTime(g.dry?0:space*(.12+.25*gust**2+.061*Math.sin(t*1.25+i*2.5)),k,space<1?.039:.13)
    wind.setTargetAtTime(space*(.19+.18*gust+g.speed*.014),k,.18)
    sand.setTargetAtTime(g.dry?space*(.017+.046*gust**3+.002*g.speed):0,k,.25)
    stream.setTargetAtTime(space*(.35+.16*g.clock/g.limit)*front*front,k,space<1?.034:.22)
    const storm=Math.floor((t+7.4)/14.85)
    if(!g.dry&&storm>lastStorm){
      const pan=Math.sin(storm*4.31)*.67
      sound('trueno',.59,.82+Math.random()*.22,pan)
      sound('trueno',.26,.58,-pan,570,.29)
      sound('trueno',.17,.47,pan*.25,215,.76)
    }
    lastStorm=storm
  }
  function measure(){
    return meters.map(m=>{
      const x=new Float32Array(m.fftSize)
      m.getFloatTimeDomainData(x)
      return {peak:x.reduce((v,a)=>Math.max(v,Math.abs(a)),0),rms:Math.sqrt(x.reduce((v,a)=>v+a*a,0)/x.length)}
    })
  }
  return {arm,set,emit,measure,fade,start(){fade();enabled=true;muted=false;arm();volume()},
    toggle(){enabled=!enabled;arm();volume();return enabled},suspended:()=>enabled&&ctx?.state==='suspended',
    pause(){muted=true;volume()},report:()=>({enabled,context:ctx?.state,events:count,gain:out?.gain.value,hits,breaths})}
}
