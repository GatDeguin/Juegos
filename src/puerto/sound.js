import {response} from './pulso-material.js'
import {startRoom,slowLoad,showInjury} from './replay-pressure.mjs'
import {house,Shutters} from '../vision/platea.mjs'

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
// A glove can cross the centre line. Keep the actual screen side even when
// it differs from the striking hand. A centre punch stays centred.
function position(x,side,width){
  if(!Number.isFinite(x))return pan((side||0)*width)
  const offset=x-.5
  return pan(2.15*offset+width*Math.tanh(86*offset))
}
// Ratio and level of the recorded contact, then the short pressure response.
// Gloves clap and release quickly. A forearm under the padding takes longer.
const surfaces={
  head:  {rate:1.16, gain:.61, snap:2630, pressure:'bone', amount:.32, hide:.72},
  body:  {rate:.82,  gain:.46, snap:1320, pressure:'chest',amount:.54, hide:.39},
  guard: {rate:1.47, gain:.32, snap:3460, pressure:'pad',  amount:.32, hide:.32},
  arm:   {rate:1.08, gain:.31, snap:1820, pressure:'arm',  amount:.45, hide:.33},
  parry: {rate:1.64, gain:.23, snap:3890, pressure:'pad',  amount:.15, hide:.21},
  clash: {rate:1.34, gain:.39, snap:3760, pressure:'pad',  amount:.38, hide:.48}
}
// Attack delay, weight and pitch of the pressure tail. Keep the
// first leather transient free of the low-frequency resonance.
export const weightResponse={head:[.01915,.18708,1.32858],body:[.01601,.22484,.87461]}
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

export {ringMaster} from './mezcla.js'
export class BoxingAudio{
  constructor(mixer,encoded){
    this.m=mixer
    const a=this.ctx=mixer.ctx
    this.out=mixer.bus(mixer.fx,0)
    this.send=a.createGain()
    this.active=new Set()
    this.materials=Object.create(null)
    this.lastCrowd=this.lastStep=this.lastLink=-10
    this.lastPov=this.lastEar=-10
    this.take=-1
    this.lastWhistle=-8;this.lastClean=-5;this.combo=0
    this.focus=mixer.bus(mixer.crowdBus?.(this.out)||this.out,1)
    this.terrace=mixer.bus(this.focus,1)
    this.gallery={bus:this.focus,voices:new Set()}
    // The short reactions in the first rows have less wall return and
    // more presence than the distant, looping audience. Both are behind
    // the coach, the defensive cue and the slow-motion cut.
    const seats=a.createBiquadFilter(),air=a.createBiquadFilter()
    seats.type='highpass';seats.frequency.value=183;seats.Q.value=-3
    air.type='peaking';air.frequency.value=1370;air.Q.value=.86;air.gain.value=3.3
    seats.connect(air).connect(this.focus)
    this.ringside={bus:seats,voices:new Set(),near:true}
    this.bankTurn=0;this.lastRow=-10
    this.room=house()
    this.press=new Shutters()
    // The short floor return reaches the listener before the bleachers.
    // Keep the stereo image of the source and soften it at the canvas.
    const pad=a.createDelay(.024),cloth=a.createBiquadFilter()
    pad.delayTime.value=.0086
    cloth.type='lowpass';cloth.frequency.value=1980;cloth.Q.value=-4.7
    this.send.connect(pad).connect(cloth).connect(mixer.bus(this.out,.229))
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
  audience(opts,flashes=false){
    this.flashes=flashes
    const room=house(opts)
    if(this.room===room)return
    this.room=room
    this.exposed=null
    this.bankTurn=0;this.lastRow=this.lastCrowd=this.lastWhistle=this.lastClean=-10
    this.combo=0
    this.balance()
  }
  balance(){
    const ring=this.venue==='fight',end=this.venue==='end',open=this.venue==='harbor'
    this.levels.forEach((level,i)=>{
      // The far, wider section fills later than the front rows.
      const scale=this.room.gain*(i===1?.43+.57*this.room.fill:1)
      const full=this.room.press?1.23+.27*this.room.fill:1
      const gain=i===2?(open?.107:0):ring?(i?.051:.085)*scale*full:end?.044*scale:0
      this.m.level(level,gain,.14)
    })
  }
  scene(mode,harbor){
    const place=document.hidden?'pause':mode==='gym'&&harbor?'harbor':mode
    if(this.venue===place)return
    const was=this.venue
    this.venue=place
    if(place==='fight')this.warmContact()
    if(place!=='fight')this.endPov()
    const gym=place==='gym'||place==='harbor'
    const silence=place==='pause'||place==='menu'
    this.m.level(this.out,silence?0:1,.012)
    if(silence||gym||was==='gym'||was==='harbor'){
      this.endReplay()
      this.lastRow=this.lastCrowd=this.lastClean=-10;this.combo=0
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
  // Prepare one short response between frames as the round opens.
  // A missing deadline never delays a hit. material() fills any missing
  // entry on demand, including during offline renders and old browsers.
  warmContact(){
    if(this.loading||this.primed||this.ctx.startRendering||!globalThis.requestIdleCallback)return
    const names=['seam','bone','load','cushion','chest','skid','palm','pad','arm','brush','fill','wrap','canvas','shutter']
    const next=deadline=>{
      this.loading=false
      if(this.disposed||this.ctx.state==='closed'||document.hidden||this.venue!=='fight')return
      if(deadline.didTimeout||deadline.timeRemaining()>2){
        const name=names.shift()
        this.materials[name]??=response(this.ctx,name)
      }
      if(names.length){this.loading=true;requestIdleCallback(next,{timeout:115})}
      else this.primed=true
    }
    this.loading=true
    requestIdleCallback(next,{timeout:140})
  }
  // Each transient has a bounded lifetime and its own spatial position.
  sample(id,at,volume,speed=1,x=0,tail=0,wet=.4,group=null,offset=0){
    const buffer=typeof id==='string'?this.bank?.[id]:id
    if(!buffer||!volume||this.active.size>=28)return false
    const a=this.ctx,src=a.createBufferSource(),gain=a.createGain(),p=a.createStereoPanner()
    const duration=Math.min(tail||Infinity,(buffer.duration-offset)/speed)
    if(!(duration>0))return false
    src.buffer=buffer;src.playbackRate.value=speed;p.pan.value=pan(x)
    const g=gain.gain
    g.setValueAtTime(0,at)
    const room=group&&duration>1.2
    g.linearRampToValueAtTime(volume,at+(group?.near?.041:room||id==='cheer'||id==='whistle'?.092:.0012))
    g.setValueAtTime(volume,at+duration*(room?.84:tail?.36:.78))
    g.linearRampToValueAtTime(0,at+duration)
    const audience=id==='cheer'||id==='whistle'||id==='claps'
    src.connect(gain).connect(p).connect(group?.bus||(audience?this.focus:this.out))
    if(wet){
      const send=a.createGain();send.gain.value=wet
      p.connect(send).connect(this.send)
    }
    this.active.add(src)
    group?.voices.add(src)
    src.onended=()=>{
      group?.voices.delete(src)
      // A slow render can exhaust every voice while the picture is still
      // behind the audio clock. Keep the shot until the explicit finish
      // restores the audience, including when the user skips a late frame.
      if(group&&group===this.slow&&!group.shot&&!group.voices.size&&a.currentTime>=group.until)this.slow=null
      this.active.delete(src)
      src.disconnect();gain.disconnect();p.disconnect()
    }
    src.start(at,offset);src.stop(at+duration+.003)
    return true
  }
  material(id,at,volume,rate,x,wet=.45,group=null){
    const clip=this.materials[id]??=response(this.ctx,id)
    return this.sample(clip,at,volume,rate,x,0,wet,group)
  }
  // The same clock and spatial returns as the gym. A plate contact is a
  // separate event from a fist striking the bag, just as the two feet are
  // separate from the cable travelling under them.
  exercise(kind,side=0,force=1,reboundIndex=0,delay=0){
    if(this.disposed||document.hidden||!['gym','harbor'].includes(this.venue))return
    const k=clamp(force)
    if(!(k>0))return
    const t=this.ctx.currentTime+clamp(delay,0,.6)
    const x=pan(side*.24)
    if(kind==='tap'){
      // Same leather as the heavy bag, with a smaller cavity and quicker
      // release. A harder strike compresses the bladder more deeply.
      const rate=pick(.97,1.045)*(1.12-.17*k)
      this.material('tap',t,.34*k,rate,x)
      this.recorded(t,.36*k,1.43*rate,x,.139,.58)
      this.material('fill',t+.006,.15*k*k,1.79*rate,x,.31)
    }else if(kind==='board'){
      const r=clamp(reboundIndex,0,2),bounce=k*(1-.10*r)
      const pos=x*.52*(r===1?-1:1)
      this.material('board',t,.42*bounce,pick(.979,1.022)*(1.085-.11*bounce),pos,.78)
      this.material('pad',t+.006,.23*bounce,pick(1.09,1.18)*(1.1-.12*bounce),pos)
    }else if(kind==='rope'){
      this.material('rope',t,.176*k,pick(.94,1.06),x)
    }else if(kind==='land'){
      const foot=x||pick(-.11,.11)
      this.material('land',t,.32*k,pick(.97,1.08),foot)
      this.material('brush',t+.007,.063*k,pick(.69,.9),foot,.29)
      if(side===0)this.material('land',t+pick(.009,.017),.18*k,pick(.84,.95),-foot)
    }
  }
  // The station owns the timing of every cue, landing and return.
  // No independent loop or queued rebound can survive a pause.
  circuit(kind,power=1,side=0,high=true){
    if(this.disposed||document.hidden||this.venue!=='gym'&&this.venue!=='harbor')return
    if(!Number.isFinite(power)||!Number.isFinite(side)||power<=0)return
    const at=this.ctx.currentTime,energy=clamp(power/1.55),x=pan(side*.29)
    const warning=at-this.m.lastCue<.24
    const k=Math.sqrt(energy)*(warning?.33:1)
    if(kind==='cue'){
      // A short dry tick. Never retrigger the bell or the fight warnings.
      this.material('click',at,(high?.146:.119)*k,1,x*.64,.06)
    }else if(kind==='step'){
      const rate=pick(.94,1.05)
      this.material('land',at,.255*k*(.55+.45*energy),rate*(.84-.23*energy),x*.8,.27)
      if(energy>.35)this.material('wrap',at+pick(.018,.034),.068*k,rate*1.03,x,.22)
      this.material('sole',at+.012,.09*k*(.6+.4*energy),rate*(.79+.31*energy),x,.24)
    }else if(kind==='tension'){
      this.material('elastic',at+.011,.109*k,pick(.96,1.04)*(.81+.35*energy),x,.37)
      this.material('rope',at,.081*k,1.1,x*.67,.12)
    }else if(kind==='pads'||kind==='double'){
      const mitt=kind==='pads'
      const rate=pick(.97,1.045)*(high?1.13:.93)*(1.07-.13*energy)
      const played=this.recorded(at,(mitt?.316:.257)*k,(mitt?1.14:1.39)*rate,x,mitt?.129:.087,.44)
      if(mitt){
        // Leather slaps first. The hand behind the foam absorbs the
        // remaining pressure, then the cuff slides against the wrist.
        this.material('palm',at,k*(played?.484:.559),rate*.96,x,.47)
        this.material('foam',at+.004,.256*k,rate*.82,x,.32)
        this.material('brush',at+.019,.155*k*energy,rate*.83,x*.87,.26)
      }else{
        this.material('bladder',at,k*(played?.428:.57),rate,x,.51)
        this.material('brush',at+.008,.084*k,1.31*rate,x,.26)
      }
      if(!warning)this.m.duckMusic(at,.085,1-.36*k)
    }
  }
  // Close contact has no punch transient. Lead with the outer sleeve,
  // then load the leather against the shoulder and let the breath escape.
  clinch(kind,side,reason=''){
    if(this.disposed||document.hidden||this.venue!=='fight')return
    const at=this.ctx.currentTime,x=pan(side*.31),rate=pick(.95,1.05)
    this.protectCue(at)
    if(kind==='clinchReach'){
      this.material('brush',at,.076,.72*rate,x,.24)
      this.m.noise(at,377,1120,.222,.175,x*.72,this.out,.069,.89)
    }else if(kind==='clinchHold'){
      this.material('wrap',at,.158,rate,x,.2)
      // The pressure builds for eleven ticks. Exhale as the chest settles,
      // leaving the earlier leather drag audible even at low volume.
      this.m.noise(at+.115,873*rate,424,.416,.249,x,this.out,.096,2.61)
      this.m.noise(at+.125,1530*rate,1088,.379,.177,x,this.out,.094,4.43)
      this.m.noise(at+.131,2920,1960,.319,.072,x,this.out,.087,2.92)
    }else if(kind==='clinchBreak'){
      // A counter already has its own impact. Keep only the short slide.
      if(reason==='counter')return this.material('brush',at,.071,1.39*rate,x,.18)
      const across=reason==='side',guard=reason==='guard',back=reason==='back'
      this.material(guard?'wrap':'brush',at,guard?.14:.091,rate*(guard?1.21:back?.62:1.13),x,.32)
      if(!back)this.material('brush',at+(across?.031:.082),across?.115:.067,rate*.83,-x,.28)
      this.m.noise(at,back?964:1740,back?221:530,across?.152:.214,guard?.113:.097,
        across?-x:x*.23,this.out,.019)
    }
  }
  // A subjective after-effect, separate from the actual strike. Keep it
  // dry: neither wall returns nor the other ear should carry the ring.
  pov(kind,side,power,reduced=false){
    if(this.disposed||document.hidden||this.venue!=='fight'||reduced)return
    if(!Number.isInteger(kind)||kind<0||kind>4||(side!==1&&side!==-1)||!Number.isFinite(power)||power<=0)return
    const a=this.ctx,at=a.currentTime,m=this.m
    if(at<this.slow?.until||at-this.lastPov<.43||kind===0&&at-this.lastEar<8)return
    this.lastPov=at
    this.protectCue(at)
    const bus=this.povBus=m.bus(this.out),k=clamp(power)
    this.distant=kind===2
    if(kind===0){
      // Only the struck side. Ease in after the contact and fade before
      // the next exchange. One shared cooldown, even if the side changes.
      this.lastEar=at
      const osc=a.createOscillator(),hz=1790+157*k
      osc.frequency.setValueAtTime(hz,at+.033)
      osc.frequency.exponentialRampToValueAtTime(hz*.978,at+.39)
      m.envelope(osc,osc,bus,at+.033,.38,.015*k,side,.051,.58)
    }else if(kind===1){
      // A short bright wash that loses its high end as the white fades.
      m.noise(at+.016,3900,470,.246,.094*k,side*.43,bus,.036,.65)
    }else if(kind===2){
      // The crowd recedes while detail returns from a low rush. Neither
      // the glove nor a warning passes through this audience-only bus.
      m.level(this.focus,1-.56*k,.023)
      this.focus.gain.setTargetAtTime(1,at+.106,.066)
      m.noise(at+.021,94,618,.385,.257*k,side*.37,bus,.087,.72)
    }else if(kind===3){
      // Two overlapping swishes travel across the head without a second hit.
      m.noise(at+.017,1460,571,.177,.121*k,side*.73,bus,.043,.89)
      m.noise(at+.131,1120,328,.227,.096*k,-side*.49,bus,.055,.86)
    }else{
      // Body shot: the initial breath is in contact(), then the air drains.
      m.noise(at+.099,685,308,.308,.327*k,side*.19,bus,.093,3.11)
      m.noise(at+.105,1490,842,.288,.165*k,side*.13,bus,.076,4.3)
      m.noise(at+.114,2410,1240,.242,.067*k,side*.1,bus,.069,3.2)
    }
  }
  endPov(){
    if(!this.povBus)return
    this.m.level(this.povBus,0,.007)
    if(this.distant)this.m.level(this.focus,1,.025)
    this.povBus=null
  }
  // The caller supplies the physical landing frame, not the frame of
  // the punch. Hips load the deck first, shoulders follow with a slap.
  canvas(home,energy=1,x=.5){
    this.endPov()
    if(this.disposed||document.hidden||!['fight','end'].includes(this.venue))return
    const load=clamp(energy)
    if(!(load>0))return
    const at=this.ctx.currentTime,k=Math.sqrt(load)
    const pos=position(x,0,.026)*(home?.64:1)
    const rate=pick(.981,1.026)*(1.14-.14*load)
    const cue=this.protectCue(at)
    this.material('canvas',at,(home?.62:.49)*k,rate*(home?.94:1),pos,.69)
    this.material('brush',at+.007,.103*k,rate*(home?.58:.81),pos,.41)
    const back=at+.139-.044*load
    this.material('chest',back,.31*k,rate*.92,pos*.91,.65)
    this.material('pad',back+.009,(home?.074:.118)*k,rate*.74,pos,.71)
    this.material('brush',back+.032,.113*k,rate*.515,pos*.75,.49)
    if(!cue&&(!this.slow||at>=this.slow.until))this.m.duckMusic(at,.18,1-.47*k)
  }
  endReplay(){
    const group=this.slow
    if(!group)return
    const t=this.ctx.currentTime
    this.m.level(group.bus,0,.009)
    for(const src of group.voices)src.stop(t+.052)
    this.m.level(this.focus,1,.058)
    this.slow=null
  }
  replay(kind,power=1,x=.5,shot=null,mix){
    if(kind==='finish')return this.endReplay()
    if(this.disposed||document.hidden||!['fight','end'].includes(this.venue))return
    const k=Math.sqrt(clamp(power))
    if(!(k>0))return
    const at=this.ctx.currentTime,pos=position(x,0,.035)
    // A muted or skipped start cannot be resurrected by a later frame.
    if(shot&&kind!=='start'&&this.slow?.shot!==shot)return
    if(kind==='return'){
      if(this.slow&&!this.slow.returning){
        this.slow.returning=true
        this.m.level(this.focus,1,.104)
        this.m.level(this.slow.bus,0,.091)
      }
      return
    }
    if(kind==='bone'||kind==='tissue'){
      // A single pressure release at the held frame. Never reopen an
      // insert that was skipped, muted at entry or interrupted by pause.
      const group=this.slow
      if(!group||group.held||group.returning||!shot&&at>=group.until)return
      if(shot&&(!shot.scan||!shot.frozen||typeof shot.fracture!=='boolean'))return
      group.held=true
      this.protectCue(at)
      if(shot)return showInjury(this,group,shot,at,k,pos,mix)
      // Follow the original contact. Keep these layers dry and inside
      // the close-up bus so that even their short tails stop on skip.
      if(kind==='bone'){
        this.material('arm',at,.086*k,1.37-.09*k,pos,0,group)
        this.material('bone',at+.023,.061*k,1.57-.14*k,pos*.93,0,group)
        this.m.noise(at+.014,1660,487,.103,.032*k,pos,group.bus,.009,.68)
        this.material('foam',at+.055,.029*k,1.71,pos*.85,0,group)
      }else{
        this.material('wrap',at,.073*k,.57-.08*k,pos,0,group)
        this.material('chest',at+.031,.044*k,.94-.12*k,pos*.91,0,group)
        this.m.noise(at+.012,425,137,.262,.027*k,pos,group.bus,.037,.67)
      }
      return
    }
    if(!['start','head','body'].includes(kind))return
    if(shot&&kind==='start'&&this.slow?.shot===shot)return
    if(kind==='start'||!this.slow||!shot&&at>=this.slow.until){
      this.endPov()
      this.endReplay()
      // Separate from live punches. A cut, pause or abandoned replay can
      // fade the whole close-up without cancelling a bell or a warning.
      const bus=this.m.bus(this.out,1)
      if(!shot)bus.gain.setTargetAtTime(0,at+2.23,.035)
      this.slow={bus,voices:new Set(),until:at+2.4,shot}
    }
    const group=this.slow,cue=this.protectCue(at)
    if(kind==='start'){
      if(shot){
        group.until=at+startRoom(this,group,shot,at,k,pos,mix)
        return
      }
      this.m.level(this.focus,.17,.042)
      this.focus.gain.setTargetAtTime(1,at+2.15,.075)
      // Pull the room back. Stretch the existing stands independently
      // of the impact so no second applause or commentary is triggered.
      this.sample(this.bank?.stands||this.m.samples.room,at,.165*k,.54,-pos*.24,2.4,0,group)
      this.m.noise(at,476,167,.51,.14*k,pos*.34,group.bus,.042,.73)
      return
    }
    const body=kind==='body'
    if(shot&&(group.struck||group.returning))return
    group.struck=true
    if(shot){
      slowLoad(this,group,shot,at,k,pos,mix)
      if(!cue)this.m.duckMusic(at,.26,1-.6*k)
      return
    }
    const speed=(body?.43:.58)*(1.085-.11*k)
    const played=this.recorded(at,(body?.46:.54)*k,speed,pos,.93,0,group)
    this.material(body?'chest':'bone',at+.006,k*(played?.32:.54),body?.82:.73,pos,0,group)
    this.material('brush',at+.021,(body?.112:.221)*k,speed*.72,pos*.86,0,group)
    if(!body)this.material('pad',at+.011,.146*k,.91,pos,0,group)
    this.m.noise(at,body?978:1970,230,.141,(body?.23:.34)*k,pos,group.bus,.002,.78)
    this.m.noise(at+.076,body?420:787,143,.345,.24*k,pos*.71,group.bus,.021,.84)
    if(!cue)this.m.duckMusic(at,.26,1-.6*k)
  }
  frontRows(at,k,from){
    if(!this.bank||!this.room.press||k<.41||at-this.lastRow<1.33||this.active.size>16||this.slow)return
    this.lastRow=at
    // Keep the same variation on a tape without drawing extra random
    // numbers from the live mixer. Use the calls after the whistle dies.
    const n=this.bankTurn++%5
    const left=Math.abs(from)>.08?from<0:n%2===0
    const seat=(left?-1:1)*(.45+.071*n)
    const near=this.room.gain*(.82+.18*this.room.fill)*Math.sqrt(k)
    const rate=[1.017,.938,1.094,.872,.968][n]
    const offset=[1.59,2.236,1.922,2.482,1.733][n]
    this.sample('whistle',at+.031,.181*near,rate,seat,.44+.39*k,0,this.ringside,offset)
    // A fan right beside the rail answers, then the mass across the hall.
    if(k>.64){
      this.sample('claps',at+.236+.016*n,.41*near,1.04/rate,-seat,.64+.46*k,0,this.ringside,.072*n)
    }
  }
  cheer(at,strength,from=0){
    if(this.venue!=='fight'&&this.venue!=='end')return
    const k=clamp(strength),gain=this.terrace.gain
    const room=this.room,loud=room.gain
    // One shared crowd swell for a combination, not a new roar per punch.
    gain.cancelScheduledValues(at)
    gain.setTargetAtTime(1+(.92+.94*room.fill)*k,at,.136)
    gain.setTargetAtTime(1,at+.29+.49*k,.59)
    this.frontRows(at,k,from)
    if(!room.press&&room.fill<.2||at-this.lastCrowd<(k>.8?1.45:2.06)+.74*(1-room.fill))return
    // Reactions spread from the section facing the action across the
    // arena. Both cheers stay under the voice and close-up controls.
    const seat=pan(from*.53+pick(-.28,.28))
    const near=room.press?1+.18*room.fill:1
    if(k>.59){
      this.lastCrowd=at
      const whistle=room.fill>.45&&k>.72&&at-this.lastWhistle>12&&Math.random()<.31
      if(whistle)this.lastWhistle=at
      this.sample(whistle?'whistle':'cheer',at,(.058+.18*k)*loud*(whistle?.82:near),pick(.88,1.04),seat,k>.77?2.89:1.76,0)
      if(k>.77)this.sample('claps',at+.41,.217*loud*near,pick(.89,1.05),pick(-.55,.55),0,0)
    }else if(k>.24){
      this.lastCrowd=at
      this.sample('claps',at,(.096+.109*k)*loud*near,pick(.82,1.1),seat,1.22,0)
    }
    if(room.press&&room.fill>.38&&k>.43&&this.active.size<16){
      this.sample('cheer',at+pick(.23,.38),loud*k*(.066+.066*room.fill),
        pick(.779,.854),-Math.sign(seat||1)*pick(.37,.66),.69+k,0)
    }
    // Once the neighbourhood follows Vega, the two banks clap in
    // pairs. Leave the attack and the cue channel to the fighters.
    if(room.pairs&&k>.48&&this.active.size<17){
      const side=pick(.29,.55)
      for(const delay of [.101,.342]){
        this.material('clap',at+delay,.118*loud*k,pick(.92,1.08),-side,0,this.gallery)
        this.material('clap',at+delay+pick(.013,.029),.098*loud*k,pick(.76,.9),side,0,this.gallery)
      }
    }
  }
  bell(at){
    this.endPov()
    // Slow the metal strike down to the larger bell above the timekeeper.
    this.m.level(this.terrace,.52,.012)
    this.terrace.gain.setTargetAtTime(1,at+.31,.15)
    this.sample('gong',at,.36,pick(.61,.65),-.19,0,.91)
  }
  // All effects on this bus yield to the existing warning on the main bus,
  // including a crowd swell or throw that began before the warning.
  protectCue(at){
    const cue=this.m.lastCue??-1
    if(this.venue!=='fight'||at-cue>=.24)return false
    if(cue!==this.protected){
      this.protected=cue
      const attack=at<cue+.061
      this.m.level(this.out,attack?.14:.43,.0012)
      if(attack)this.out.gain.setTargetAtTime(.43,cue+.061,.021)
      this.out.gain.setTargetAtTime(1,cue+.24,.053)
    }
    return true
  }
  recorded(at,volume,rate,pos,tail,wet,group=null){
    this.take=(this.take+1+Math.floor(Math.random()*3))%4
    return this.sample('hit'+this.take,at,volume,rate,pos,tail,wet,group)
  }
  contact(kind,x,event,hit){
    if(this.disposed||document.hidden||this.venue==='pause'||this.venue==='menu')return
    const m=this.m,at=this.ctx.currentTime
    if(kind==='leather')return this.bag(at,x,hit)
    const energy=clamp((hit.impulse??hit.force*14)/18)
    const slide=clamp(hit.slip??1-(hit.square??.95))
    const pos=position(x,hit.side,.059)
    const body=hit.zone?hit.zone==='body':!hit.high
    const clash=hit.contact==='clash',parry=hit.contact==='parry'||hit.deflect
    const covered=clash||parry||hit.contact==='guard'||hit.blocked||event==='block'||event==='parry'
    const incoming=event==='hurt'||event==='block'
    const brush=hit.contact==='glance'||hit.contact==='guard'&&hit.speed<1.6&&
      hit.normalSpeed<1&&hit.tangentSpeed>hit.normalSpeed
    const rub=clamp((hit.tangentSpeed??slide*5)/5)
    const closing=clamp((hit.normalSpeed??Math.sqrt(energy)*4.5)/6)
    const cue=this.protectCue(at)
    // Tangential speed feeds a moving scrape. A brush spends very little
    // energy on compression and never opens a combination or a crowd cue.
    if(brush||parry||slide>.16){
      const drift=clamp(hit.direction?.[0]??hit.side??0,-1,1)
      const pressure=.29+.71*Math.sqrt(energy)
      const friction=(brush?.30:parry?.167:.15)*Math.sqrt(rub)*(.65+.35*slide)*pressure
      if(friction>0){
        const speed=((body?.61:.71)+.28*rub)*(parry?1.49:1)
        this.material('skid',at+.001,friction,speed,pan(pos+drift*.17),.21)
        if(brush)this.material('brush',at+.026,.49*friction,speed*.84,pan(pos+drift*.274),.21)
      }
    }
    if(!(energy>0))return
    const k=Math.sqrt(energy)*(brush?.14+.31*closing:1-.35*slide)
    const type=clash?'clash':parry?'parry':covered?(hit.zone==='arm'?'arm':'guard'):body?'body':'head'
    const s=surfaces[type],rate=pick(.951,1.058)*(1.085-.13*energy)
    const close=incoming&&!covered
    const played=this.recorded(at,k*s.gain*(close?.72:1),s.rate*rate*(close?.87:1),
      pos,brush?.068:covered?.132:.26,close?.24:covered?.47:.65)
    const snap=k*(.11+.14*closing)*(close?.52:covered?1:.93+closing*.34)
    m.noise(at,s.snap*(close?.68:1),covered?1010:510,covered?.033:.052,snap,pos,this.out,.001,.71)
    const soft=type==='arm'||type==='body'
    // The seam is close and dry; the load reaches an arm or torso later.
    // A skim has no second attack and cannot be mistaken for a clean hit.
    if(!brush)this.material(soft?'cushion':'seam',at,k*s.hide*(.68+.44*closing),
      rate*(close?.84:parry?1.18:1),pos,.11)
    // A hand that turns the punch away catches it in the palm first.
    if(parry&&!brush)this.material('palm',at+.0027,k*.378,rate*.936,pan(pos*.94),.115)
    this.material(s.pressure,at+(soft?.009:.004),k*(s.amount+(played?0:.28)),rate,pos,.34)
    if(brush)return
    if(covered){
      // The second glove springs back on the opposing side. It is not
      // another scored hit and it does not get a second recorded punch.
      if(clash){
        const rebound=pos-.14*Math.sign(pos||hit.side||1)
        this.material('pad',at+.022,.35*k,rate*.81,rebound,.64)
        m.noise(at+.019,3400,790,.056,.31*k,rebound,this.out,.002,.81)
      }
      return
    }
    m.noise(at+.006,body?472:824,192,.141,k*.19,pos,this.out,.005)
    // A square strike transfers momentum into the compliant target.
    // A steep, fast hit releases the seam first. On a heavy body shot
    // the padding gives before the lower response reaches its peak.
    const carry=k*k*(.23+.77*closing)*(1-.74*slide)
    if(carry>.093){
      const tail=body?weightResponse.body:weightResponse.head
      this.material('load',at+tail[0],carry*tail[1]*(close&&!body?1.206:1),
        rate*tail[2]*(close?.88:1),pos*.79,.24)
    }
    if(close)this.material('bone',at+.009,.36*k,.72*rate,pos*.27,.05)
    if(body||close){
      const breath=k*clamp(hit.weight??(body?.74:.61),.2,1)
      m.noise(at+.056,927,383,.144+.108*breath,.32*breath,pos,this.out,.031,.87)
      m.noise(at+.073,2470,747,.164,.085*breath,pos,this.out,.025,.92)
    }
    if(!cue)m.duckMusic(at,.105,1-.55*k)
    this.combo=at-this.lastClean<1.05?Math.min(3,this.combo+1):0
    this.lastClean=at
    const score=energy*(event==='counter'?1.22:.74)+.094*this.combo
    if(!cue)this.cheer(at+.155,score,pos)
  }
  bag(at,x,hit){
    const m=this.m,energy=clamp(hit.power==null?hit.impulse/19:hit.power/1.55)
    // Bag slip is in m/s. The duel already supplies a normalised ratio.
    const slide=clamp((hit.slip??0)/5)
    const pos=position(x,hit.side,.127)
    if(slide>.14)this.material('brush',at,.22*slide*(.37+.63*Math.sqrt(energy)),.76+.34*slide,pos)
    if(!(energy>0))return
    const depth=clamp(hit.height??0,-.5,.5)
    const load=clamp((hit.compression??energy*.054)/.054)*(1-.34*slide)
    const k=Math.sqrt(energy)*(1-.49*slide)
    const ratio=pick(.957,1.052)*(1.084-.138*load)
    if(at-m.lastCue>.24)m.duckMusic(at,.105,1-.55*k)
    if(hit.dummy){
      const high=hit.zone?hit.zone==='head':depth>.1
      const rate=ratio*(high?1.23:.91)
      const played=this.recorded(at,.39*k,rate,pos,.137,.53)
      m.noise(at,high?2640:1780,436,.061,k*.28,pos,this.out,.001)
      this.material('foam',at+.003,k*(played?.35:.6),rate,pos)
      // A planted foam trainer flexes at its foot. There is no hanger.
      if(load>.25)this.material('land',at+.041,.18*k*load,.71,0,.31)
      return
    }
    const mass=Math.sqrt((hit.mass||40)/40)
    const pitch=ratio*(.93+depth*.46)/Math.sqrt(mass)
    const played=this.recorded(at,.61*k,pitch,pos,0,.84)
    m.noise(at,2580+660*depth+560*slide,519,.062,k*.38,pos,this.out,.001,.68)
    // The skin first takes the blow. Peak load is two simulation ticks
    // later (leatherLoad in bag-mechanics). Filling then releases the hide.
    const peak=at+2/60
    this.material('fill',at+.008,k*((played?.18:.46)+.33*load),ratio*(1+.41*depth)/mass,pos*.71)
    m.noise(peak-.013,464+178*depth,116,.139+.088*load,k*(.26+.23*load),pos,this.out,.013)
    if(load>.27)m.noise(peak+.041,1770,480,.106,.131*load,pos,this.out,.016)
    const lift=clamp((hit.impulse??energy*19)/24)
    const tension=k*lift*(.58+.3*load)/mass
    if(tension>.075)this.links(at+pick(.062,.094)-depth*.047,tension,pos)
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
    const cue=this.protectCue(now)
    if(this.flashes&&f.duel&&this.venue==='fight'&&this.press.tick(f,this.room)&&this.exposed!==this.press.frame){
      this.exposed=this.press.frame
      if(!cue&&!this.slow&&this.active.size<22){
        const side=this.press.side*(.37+.053*this.press.index)
        const rate=pick(.94,1.06)
        this.material('shutter',now+.017,.057,rate,side,.36,this.gallery)
        this.material('shutter',now+.067,.034,rate*.81,side,.43,this.gallery)
      }
    }
    if(f.bag&&!f.bag.dummy){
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
