// Extra near-field Foley layers, synthesized locally. All envelopes feed the
// existing effects preference, including mute, pause and reduced background mix.
export class Foley {
  constructor(id,volume){
    this.id=id;this.volume=volume
    const wake=()=>{
      if(!window.AudioContext)return
      try{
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
    const value=active&&!document.hidden?this.volume():0
    if(value!==this.gain){
      this.out.gain.setTargetAtTime(value,this.ctx.currentTime,.014)
      this.gain=value
    }
  }
  play(kind,x=.5,amount=0,hit=null){
    const a=this.ctx
    if(!a||a.state!=='running'||document.hidden||!this.volume())return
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
    if(kind==='boxing'){
      const {blocked,high,force,square=.9,impulse=force*14}=hit
      const grazing=1-Math.min(1,Math.max(0,square))
      const energy=Math.min(1,impulse/17)
      const k=(.13+.73*Math.min(1.2,force))*(1-.32*grazing)
      const hz=(blocked?234:high?159:116)*(1.11-.18*energy)
      // A tangential strike drags leather. Normal impulse excites the ring.
      if(grazing>.085)note(3800,520,.116+.14*grazing,.23*grazing*k,'noise',.004,.018)
      note(680,123,.24,.146*k,'noise',.034+.012*grazing,.012)
      if(!blocked&&energy>.45){
        note(high?155:103,57,.39,k*.096,'sine',.008,.009)
        note(high?1140:670,328,.44,.13*k,'noise',.086,.059)
        const roar=.13*energy*(amount==='counter'?1.25:.84)
        note(510,880,1.22,roar,'noise',.125,.204)
        note(1280,616,1.41,roar*.52,'noise',.197,.277)
      }
      note(hz,hz*.36,blocked?.154:.266,k*(blocked?.155:.26),'sine',0,.004)
      note(blocked?1280:high?820:397,136,.18,.40*k,'noise',.003,.004)
      note(blocked?3410:2180,710,.085,k*(high?.26:.15),'noise',0,.001)
      if(!blocked){
        note(high?108:84,46,.26,.119*k,'sine',.019)
        note(480,266,.32,.25*k,'noise',.052,.038)
        note(1090,540,.31,.084*k,'noise',.046,.031)
        if(amount==='counter')note(646,1550,1.23,.088,'noise',.087,.23)
      }else note(1440,560,.153,.133*k,'noise',.018,.007)
    }else if(kind==='leather'){
      const energy=Math.min(1,amount/100),k=.08+.92*energy**.73
      const brush=Math.min(1,(hit?.slip||0)/4)
      const high=hit?.height||0
      const tight=1+high*.45-energy*.16
      // Fast snap of the cover followed by a lower, longer thump in
      // the filling. A glancing touch carries less bass and more rub.
      note(2370*tight,720,.058,.21*k,'noise',0,.0015)
      note(550*tight,124,.15,.41*k,'noise',.003,.003)
      note(151*tight,48,.29,.26*k,'sine',.005,.006)
      note(265,61,.245,.27*k,'noise',.012,.009)
      note(86*tight,41,.39,.11*energy,'sine',.017,.015)
      if(brush>.07)note(1570,405,.17+.13*brush,.16*brush*k,'noise',.013,.027)
      // Tension reaches the swivel after the filling has taken the load.
      for(let i=0;i<3;i++){
        const lag=.053+.064*i+Math.random()*.019-high*.043
        const g=energy**1.42*(1-i*.28)
        note(5200,1960,.115,.069*g,'noise',lag,.0014)
        const hz=1490+Math.random()*830
        note(hz,hz*.994,.121,.017*g,'sine',lag+.002,.001)
      }
    }else if(kind==='film'){
      note(125,39,1.8,.066,'sine',0,.3)
      note(370,2450,1.51,.083,'noise',0,.42)
    }else if(kind==='award'||kind==='flow'||kind==='cascade'||kind==='focus'){
      const notes=this.id==='pu'?[392,493.88,587,784]:this.id==='ve'?[293.66,440,587,880]:[523.25,659,784,1174]
      notes.forEach((hz,i)=>note(hz,hz,.63,.068,'sine',.084*i,.012))
    }else if(this.id==='pu'){
      if(['land','counter','hurt','block','parry'].includes(kind)){
        const guard=kind==='block'||kind==='parry'
        note(guard?242:156,guard?82:37,guard?.135:.32,kind==='counter'?.31:.18)
        if(guard)note(1320,390,.1,.079,'noise',.042)
        else note(94,46,.16,.087,'sine',.032)
        note(1600,190,.21,.33,'noise')
        note(4900,380,.48,.11,'noise',.027)
        if(kind==='counter')note(680,1940,1.44,.15,'noise',.065,.22)
      }else if(kind==='dodge'||kind==='swing')note(730,210,.28,.12,'noise',0,.064)
      else if(kind==='down'||kind==='bell'){
        for(const f of [642,1280,1831,3060])note(f,f*.998,1.86,.068)
        note(510,1350,1.64,.14,'noise',0,.4)
      }
    }else if(this.id==='ve'){
      if(['kill','break','bonus'].includes(kind)){
        note(121,28,.75,.24)
        note(5200,110,.8,.44,'noise')
        for(let i=0;i<6;i++)note(1800+Math.random()*2500,510,.19,.05,'triangle',.055+i*.057)
      }else if(kind==='shot')note(1600,140,.19,.052,'triangle')
      else if(kind==='charge'){note(210,735,.28,.063);note(420,1470,.26,.037,'triangle',.048)}
      else if(kind==='blocked'){note(180,540,.41,.101);note(3410,145,.46,.26,'noise')}
      else if(kind==='train')for(let j=0;j<6;j++)note(240,69,.31,.166,'noise',j*.237)
    }else{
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
