// Near-field effects for each game. All envelopes feed the
// existing effects preference, including mute, pause and reduced background mix.
export class Foley {
  constructor(id,volume,engine){
    this.engine=engine
    this.id=id;this.volume=volume
    const wake=()=>{
      if(!window.AudioContext)return
      try{
        if(engine){
          const m=engine()
          if(!m||this.ctx===m.ctx)return
          // Share Pulso's interactive context, output limiter and effects slider.
          this.ctx=m.ctx;this.club=m.club;this.out=m.bus(m.fx,0);this.gain=0
          this.noise=m.samples.noise
          return
        }
        if(!this.ctx){
          const a=this.ctx=new AudioContext()
          this.noise=a.createBuffer(1,2*a.sampleRate,a.sampleRate)
          const d=this.noise.getChannelData(0)
          for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
          this.out=a.createGain();this.out.connect(a.destination)
          const wet=a.createGain(),delay=a.createDelay(.4),lp=a.createBiquadFilter()
          delay.delayTime.value=id==='pu'?.096:id==='ve'?.162:.247
          wet.gain.value=.19;lp.frequency.value=2800
          this.out.connect(delay).connect(lp).connect(wet).connect(a.destination)
          wet.connect(delay)
        }
        if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
      }catch{}
    }
    addEventListener('pointerdown',wake,true)
    addEventListener('keydown',wake,true)
  }
  mix(active){
    if(!this.out)return
    const value=active&&!document.hidden?(this.engine?1:this.volume()):0
    if(value!==this.gain){
      this.out.gain.setTargetAtTime(value,this.ctx.currentTime,.014)
      this.gain=value
    }
  }
  play(kind,x=.5,amount=0,hit=null){
    const a=this.ctx
    if(!a||a.state!=='running'||document.hidden||!this.volume())return
    if(hit&&this.club&&(kind==='leather'||kind==='boxing')){
      this.club.contact(kind,x,amount,hit)
      return
    }
    const pan=a.createStereoPanner()
    pan.pan.value=Math.max(-.9,Math.min(.9,(x-.5)*1.8))
    pan.connect(this.out)
    const detune=.966+Math.random()*.068
    let voices=0
    function note(f,end,dur,gain,type='sine',delay=0,attack=.006){
      const t=a.currentTime+delay,env=a.createGain()
      let s,p
      if(type==='noise'){
        s=a.createBufferSource();s.buffer=buffer
        const bp=a.createBiquadFilter()
        bp.type='bandpass';bp.Q.value=.76;s.connect(bp).connect(env);p=bp.frequency
      }else{
        s=a.createOscillator();s.type=type;p=s.frequency;s.connect(env)
      }
      p.setValueAtTime(f*detune,t);p.exponentialRampToValueAtTime(end*detune,t+dur)
      env.gain.setValueAtTime(.00001,t);env.gain.linearRampToValueAtTime(gain,t+attack)
      env.gain.exponentialRampToValueAtTime(.00001,t+dur)
      env.connect(pan);voices++
      s.onended=()=>{s.disconnect();env.disconnect();if(!--voices)pan.disconnect()}
      if(type==='noise')s.start(t,Math.random()*.45)
      else s.start(t)
      s.stop(t+dur+.015)
    }
    const buffer=this.noise
    if(kind==='film'){
      note(125,39,1.8,.066,'sine',0,.3)
      note(370,2450,1.51,.083,'noise',0,.42)
    }else if(kind==='award'||kind==='flow'||kind==='cascade'||kind==='focus'){
      const notes=this.id==='pu'?[392,493.88,587,784]:this.id==='ve'?[293.66,440,587,880]:[523.25,659,784,1174]
      notes.forEach((hz,i)=>note(hz,hz,.63,.068,'sine',.084*i,.012))
    }else if(this.id==='ve'){
      if(['kill','break','bonus'].includes(kind)){
        note(121,28,.75,.24)
        note(5200,110,.8,.44,'noise')
        for(let i=0;i<6;i++)note(1800+Math.random()*2500,510,.19,.05,'triangle',.055+i*.057)
      }else if(kind==='shot')note(1220,410,.083,.033,'triangle')
      else if(kind==='charge'){note(210,735,.28,.063);note(420,1470,.26,.037,'triangle',.048)}
      else if(kind==='blocked'){note(180,540,.41,.101);note(3410,145,.46,.26,'noise')}
      else if(kind==='train')for(let j=0;j<6;j++)note(240,69,.31,.166,'noise',j*.237)
    }else if(this.id==='vu'){
      if(kind==='hit'||kind==='miss'){
        note(3700,820,.082,.22,'noise')
        note(530,150,.098,.085,'triangle',.071)
        note(2380,430,.15,.172,'noise',.107)
      }
      if(kind==='hit'||kind==='fly'||kind==='chirp'){
        for(let j=0;j<3;j++)note(1700+130*j,2600-j*220,.158,.047,'sine',j*.135+.183,.024)
        for(let j=0;j<4;j++)note(960,260,.23,.139,'noise',j*.129,.046)
      }
    }
    if(!voices)pan.disconnect()
  }
}
