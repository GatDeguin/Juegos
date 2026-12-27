// Pulso's dry effects and room returns meet on the existing effects bus.
// Times are seconds in pulso-fx.mp3, prior to codec padding.
const clips={
  hit0:[.1,.397],hit1:[.547,.397],hit2:[.994,.397],hit3:[1.441,.397],
  gong:[1.888,1.239],link:[3.177,.271],stands:[3.498,3.78],
  claps:[7.328,1.53],cheer:[8.908,3.98],whistle:[12.938,3.8],harbor:[16.788,10.84]
}
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const pick=(lo,hi)=>lo+Math.random()*(hi-lo)
const pan=x=>clamp(x,-.85,.85)
let decoded
async function decode(ctx,encoded){
  const bytes=Uint8Array.from(atob(encoded),s=>s.charCodeAt(0))
  const bank=await ctx.decodeAudioData(bytes.buffer)
  // Safari and Chromium trim different amounts of MP3 encoder delay.
  // Lock all offsets to the first transient, including on 44.1 kHz devices.
  const rate=bank.sampleRate,d=bank.getChannelData(0)
  let i=Math.floor(.08*rate)
  while(i<.17*rate&&Math.abs(d[i])<.04)i++
  const offset=i/rate-.104
  if(i>=.17*rate||bank.duration<27.628+offset)throw Error('Banco de sonido incompleto')
  const result={}
  for(const [id,[time,duration]] of Object.entries(clips)){
    const start=Math.round((time+offset)*rate),length=Math.round(duration*rate)
    const slice=ctx.createBuffer(2,length,rate)
    for(let ch=0;ch<2;ch++)slice.copyToChannel(bank.getChannelData(ch).subarray(start,start+length),ch)
    result[id]=slice
  }
  return result
}

export class BoxingAudio{
  constructor(mixer,encoded){
    this.m=mixer
    const a=this.ctx=mixer.ctx
    this.out=mixer.bus(mixer.fx,0)
    this.send=a.createGain()
    this.active=new Set()
    this.lastCrowd=this.lastStep=this.lastLink=-10
    this.take=-1
    this.lastWhistle=-8;this.lastClean=-5;this.combo=0
    this.terrace=mixer.bus(this.out,1)
    this.taps=[[-.76,.022,.087],[.65,.033,.124],[-.21,.053,.173]].map(([x,close,far])=>{
      const delay=a.createDelay(.25),lp=a.createBiquadFilter(),panner=a.createStereoPanner()
      const gain=mixer.bus(this.out,0)
      panner.pan.value=x
      this.send.connect(delay).connect(lp).connect(panner).connect(gain)
      return {delay,lp,gain,close,far}
    })
    this.venue=''
    this.lifts=[0,0]
    this.levels=[]
    this.ready=(decoded??=decode(a,encoded)).then(bank=>{
      if(a.state==='closed'||this.disposed)return
      this.bank=bank
      // These pre-crossfaded loops run on the audio clock. No timer is
      // needed for the seam, even when the render thread is busy.
      for(const [id,rate,position] of [['stands',.81,-.21],['stands',.953,.35],['harbor',1,.26]]){
        const source=a.createBufferSource(),p=a.createStereoPanner(),level=mixer.bus(id==='stands'?this.terrace:this.out,0)
        source.buffer=bank[id];source.loop=true;source.playbackRate.value=rate
        p.pan.value=position
        source.connect(p).connect(level)
        source.start(0,rate===.81?1.73:0)
        this.levels.push(level)
      }
      this.balance()
    }).catch(()=>{decoded=null}) // Synthetic contact layers remain playable.
  }
  balance(){
    const ring=this.venue==='fight',end=this.venue==='end',open=this.venue==='harbor'
    this.levels.forEach((level,i)=>{
      const gain=i===2?(open?.107:0):ring?(i?.051:.085):end?.044:0
      this.m.level(level,gain,.14)
    })
  }
  scene(mode,harbor){
    const place=document.hidden?'pause':mode==='gym'&&harbor?'harbor':mode
    if(this.venue===place)return
    const was=this.venue
    this.venue=place
    const gym=place==='gym'||place==='harbor'
    const silence=place==='pause'||place==='menu'
    this.m.level(this.out,silence?0:1,.012)
    if(silence||gym||was==='gym'||was==='harbor'){
      this.lastCrowd=this.lastClean=-10;this.combo=0
      this.m.level(this.terrace,1,.04)
      for(const s of this.active)s.stop(this.ctx.currentTime+.042)
    }
    this.lifts.fill(0);this.reversing=false
    this.taps.forEach(({delay,lp,gain,close,far},i)=>{
      delay.delayTime.value=gym?close:far
      lp.frequency.value=gym?4200:2450
      this.m.level(gain,(gym?(place==='harbor'?.09:.15):.11)*(1-.26*i),.035)
    })
    this.balance()
  }
  // Each transient has a bounded lifetime and its own spatial position.
  sample(id,at,volume,speed=1,x=0,tail=0,wet=.4){
    const buffer=this.bank?.[id]
    if(!buffer||!volume||this.active.size>=28)return false
    const a=this.ctx,src=a.createBufferSource(),gain=a.createGain(),p=a.createStereoPanner()
    const duration=Math.min(tail||Infinity,buffer.duration/speed)
    src.buffer=buffer;src.playbackRate.value=speed;p.pan.value=pan(x)
    const g=gain.gain
    g.setValueAtTime(0,at)
    g.linearRampToValueAtTime(volume,at+(id==='cheer'||id==='whistle'?.092:.0012))
    g.setValueAtTime(volume,at+duration*(tail?.36:.78))
    g.linearRampToValueAtTime(0,at+duration)
    src.connect(gain).connect(p).connect(this.out)
    if(wet){
      const send=a.createGain();send.gain.value=wet
      p.connect(send).connect(this.send)
    }
    this.active.add(src)
    src.onended=()=>{this.active.delete(src);src.disconnect();gain.disconnect();p.disconnect()}
    src.start(at);src.stop(at+duration+.003)
    return true
  }
  cheer(at,strength){
    if(this.venue!=='fight'&&this.venue!=='end')return
    const k=clamp(strength),gain=this.terrace.gain
    // One shared crowd swell for a combination, not a new roar per punch.
    gain.cancelScheduledValues(at)
    gain.setTargetAtTime(1+1.86*k,at,.148)
    gain.setTargetAtTime(1,at+.29+.41*k,.59)
    if(at-this.lastCrowd<(k>.8?1.45:2.06))return
    if(k>.59){
      this.lastCrowd=at
      const whistle=k>.72&&at-this.lastWhistle>12&&Math.random()<.31
      if(whistle)this.lastWhistle=at
      this.sample(whistle?'whistle':'cheer',at,.058+.18*k,pick(.88,1.04),pick(-.25,.25),k>.77?2.89:1.76,0)
      if(k>.77)this.sample('claps',at+.41,.217,pick(.89,1.05),pick(-.55,.55),0,0)
    }else if(k>.24){
      this.lastCrowd=at
      this.sample('claps',at,.096+.109*k,pick(.82,1.1),pick(-.51,.51),1.22,0)
    }
  }
  bell(at){
    // Slow the metal strike down to the larger bell above the timekeeper.
    this.m.level(this.terrace,.52,.012)
    this.terrace.gain.setTargetAtTime(1,at+.31,.15)
    this.sample('gong',at,.36,pick(.61,.65),-.19,0,.91)
  }
  contact(kind,x,event,hit){
    const m=this.m,at=this.ctx.currentTime,bag=kind==='leather'
    const covered=!bag&&hit.blocked,body=!bag&&!hit.high
    const energy=clamp(bag?hit.power/1.55:(hit.impulse??hit.force*14)/18)
    const slide=clamp(bag?hit.slip/5:1-(hit.square??.95))
    const k=(.104+.89*Math.sqrt(energy))*(1-.39*slide)
    const pos=pan((x-.5)*2.15+(hit.side||0)*(bag?.127:.059))
    const depth=bag?clamp(hit.height,-.5,.5):0
    const speed=(covered?1.52:body?.79:bag?.93+depth*.41:1.14)*pick(.952,1.06)*(1.09-.13*energy)
    this.take=(this.take+1+Math.floor(Math.random()*3))%4
    const played=this.sample('hit'+this.take,at,(covered?.43:bag?.68:.61)*k,speed,pos,covered?.16:0,.92)
    // A scrape excites the high band. A square hit moves more mass and
    // leaves a longer bass tail. The transient starts on the collision tick.
    const base=covered?238:bag?132+depth*52:body?103:168
    const pitch=base*pick(.93,1.05)
    m.noise(at,covered?3900:body?1280:2580,covered?1230:550,.071,k*(covered?.46:body?.23:.38),pos,this.out,.001,.64)
    m.noise(at+.002,covered?1620:body?481:792,144,.179,k*.43,pos,this.out,.002)
    m.tone(at+.004,pitch,pitch*.38,covered?.126:.235,k*(played?(covered?.086:.164):.34),pos,this.out)
    if(slide>.075)m.noise(at+.001,3670,640,.18+slide*.09,.26*k*slide,pos,this.out,.014)
    if(!covered){
      m.tone(at+.014,body?81:94,45,body?.35:.28,k*(body?.16:.101),pos*.58,this.out)
      m.noise(at+.028,570,191,.26,.18*k,pos,this.out,.022)
    }
    if(body&&!covered&&hit.weight){
      // A short chest resonance followed by air leaving the lungs.
      const pressure=Math.min(1,hit.weight)*k
      m.tone(at+.019,148+31*slide,68,.144,.108*pressure,pos,this.out)
      m.noise(at+.059,1060,394,.137+.092*pressure,.32*pressure,pos,this.out,.035,.87)
      m.noise(at+.072,2420,840,.163,.102*pressure,pos,this.out,.016,.81)
    }
    if(at-m.lastCue>.22)m.duckMusic(at,covered?.057:.105,1-k*(covered?.24:.55))
    if(bag){
      // Choque inicial, tensión del cuero, resonancia del relleno y por último la cadena.
      const load=clamp(hit.compression/.054)*(1-.48*slide)
      const low=clamp(.5-depth*1.46)
      const weight=Math.sqrt((hit.mass||40)/40)
      m.noise(at+.003,1730+920*slide,430,.058+.034*load,k*.32,pos,this.out,.002,.93)
      m.tone(at+.009,(173-42*low)/weight,67/weight,.16+.073*load,k*(.063+.132*load),pos*.72,this.out)
      m.noise(at+.024,446-95*low,110,.123+.098*load,k*(.23+.23*load),pos,this.out,.012)
      if(load>.28)m.noise(at+.071,1810,490,.106,.126*load,pos,this.out,.016)
      const lift=clamp((hit.impulse??energy*19)/24)
      this.links(at+pick(.062,.094)-depth*.047,k*lift*(.58+.3*load)/weight,pos)
    }else if(!covered){
      this.combo=at-this.lastClean<1.05?Math.min(3,this.combo+1):0
      this.lastClean=at
      const score=energy*(event==='counter'?1.22:.74)+.094*this.combo
      this.cheer(at+.155,score)
    }
  }
  links(t,k,x){
    if(t-this.lastLink<.14)return
    this.lastLink=t
    this.sample('link',t,k*.091,pick(.51,.71),x,.143,.95)
    if(k>.42)this.sample('link',t+pick(.044,.102),k*pick(.026,.049),pick(.69,1.08),x,.085,.87)
    this.m.noise(t,4900,1530,.125,k*.08,x,this.out,.002)
  }
  motion(f){
    if(!f||f.state!=='fight'||document.hidden)return
    const now=this.ctx.currentTime
    if(f.bag){
      const b=f.bag
      const drift=b.center[2]-b.anchor[2]
      const back=drift*b.v[2]<0
      if(back&&!this.reversing&&Math.abs(drift)>.083)
        this.links(now,Math.min(.41,Math.abs(drift)*.89),b.center[0])
      this.reversing=back
    }else if(f.duel){
      for(let i=0;i<2;i++){
        const foot=f.duel.steps[i]
        if(this.lifts[i]>0&&foot.lift===0&&now-this.lastStep>.105){
          this.lastStep=now
          const x=pan(foot.x*1.47)
          this.m.noise(now,1370,440,.103,pick(.048,.083),x,this.out,.006)
          this.m.tone(now,113,61,.125,.044,x,this.out)
        }
        this.lifts[i]=foot.lift
      }
    }
  }
}
