import {stairs,deck,bank,clamp,ramps,split,catchAt} from './race.mjs'
import {fallSpeed} from './fall.mjs'

// Mismos materiales y límites laterales que lane() en city.js.
export function ridingSurface(s,x=0){
  if(stairs(s))return 'steps'
  if(s>=736&&s<catchAt)return x<split?'stone':'wood'
  if(s>=catchAt&&s<795)return s<772&&Math.abs(x-(772-s)*.069)<1.68?'wood':'stone'
  return deck(s)||bank(s,x)>0||ramps.some(end=>s>=end-5&&s<end)?'wood':'stone'
}

// Un bucle de impulsos por mecanismo. La frecuencia sigue a la rueda y
// no a requestAnimationFrame, incluso si pasan varios escalones por cuadro.
function mechanism(ctx,kind){
  const hub=kind==='hub',wood=kind==='wood'
  const count=hub?96:wood?48:32,rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,rate,rate),data=buffer.getChannelData(0)
  for(let j=0;j<count;j++){
    const start=Math.round((j+.13*Math.random())*rate/count)
    const f=(hub?3300:wood?203:109)*(.92+Math.random()*.16)
    const gain=(.54+.46*Math.random())*(j%4===0?1:.77)
    for(let i=0;i<rate*(hub?.005:.058);i++){
      const t=i/rate,phase=2*Math.PI*f*t
      const click=(Math.random()*2-1)*Math.exp(-t*(hub?1500:740))
      const body=Math.sin(phase)*Math.exp(-t*(hub?880:wood?107:80))
      const ring=Math.sin(phase*2.37)*Math.exp(-t*(hub?1550:185))
      data[(start+i)%rate]+=gain*(.78*click+.52*body+.22*ring)
    }
  }
  return buffer
}

export class RideAudio{
  constructor(samples={}){
    this.samples=samples
    this.voices=new Set()
  }
  enable(){
    clearTimeout(this.sleep)
    if(!this.ctx){
      const a=this.ctx=new AudioContext()
      const noise=a.createBuffer(1,a.sampleRate*3,a.sampleRate)
      const vals=noise.getChannelData(0)
      for(let i=0;i<vals.length;i++)vals[i]=Math.random()*2-1
      this.volume=a.createGain();this.volume.gain.value=.46
      this.bus=a.createDynamicsCompressor()
      this.bus.threshold.value=-12;this.bus.ratio.value=6;this.bus.knee.value=7
      this.bus.attack.value=.003;this.bus.release.value=.14
      this.volume.connect(this.bus).connect(a.destination)
      this.noise=noise
      this.room=a.createGain();this.room.gain.value=0
      this.room.connect(this.bus)
      for(const [delay,pan,hz] of [[.042,-.65,2700],[.094,.65,1750]]){
        const echo=a.createDelay(.15),diffuse=a.createBiquadFilter(),p=a.createStereoPanner()
        echo.delayTime.value=delay;diffuse.frequency.value=hz;p.pan.value=pan
        this.volume.connect(echo).connect(diffuse).connect(p).connect(this.room)
      }
      this.wind=this.layer(noise,440)
      this.road=this.layer(noise,150)
      this.rumble=this.layer(noise,115)
      this.rotor=this.layer(noise,2400,'bandpass')
      this.tram=this.layer(noise,315,'bandpass')
      this.hub=this.layer(mechanism(a,'hub'),6500)
      this.steps=this.layer(mechanism(a,'steps'),1400)
      this.wood=this.layer(mechanism(a,'wood'),2300)
      this.ready=Promise.all(Object.entries(this.samples).map(async([key,bytes])=>{
        try{
          const buffer=await a.decodeAudioData(bytes.slice().buffer)
          this[key]=this.layer(buffer,12500)
        }catch{
          // En navegadores sin este códec sigue funcionando la síntesis.
          return false
        }
        return true
      }))
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
    return this.ready
  }
  disable(){
    this.silence()
    // Dejar que se apaguen las colas antes de detener el reloj del contexto.
    this.sleep=setTimeout(()=>this.ctx?.suspend().catch(()=>{}),300)
  }
  layer(buffer,hz,type='lowpass'){
    const a=this.ctx,n=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
    gain.gain.value=0;filter.type=type;filter.frequency.value=hz
    const pan=a.createStereoPanner()
    n.buffer=buffer;n.loop=true;n.connect(filter).connect(gain).connect(pan).connect(this.volume)
    n.start(0,Math.random()*buffer.duration)
    return {gain:gain.gain,hz:filter.frequency,pan:pan.pan,rate:n.playbackRate}
  }
  drive(r,mode='pov',speed=1){
    if(!this.ctx)return
    const now=this.ctx.currentTime,v=r?clamp(fallSpeed(r)/20):0
    const s=r?.s||0,x=r?.x||0,lean=r?.lean||0,brake=r?.brake||0
    const rolling=r&&!r.air&&!r.fall?v:0
    const surface=ridingSurface(s,x),steps=surface==='steps',wood=surface==='wood'
    const tunnel=clamp(Math.min(s-896,1028-s)/8)
    const close=mode==='pov',side=mode==='side',pitch=Math.sqrt(speed)
    const pan=side?-.28:lean*.35
    const air=v*(r?.air?1.2:1)*(1-.44*tunnel)*(close?1-.19*(r?.tuck||0):side?.37:.66)
    this.wind.gain.setTargetAtTime(air*(this.air ? .17 : .38),now,.06)
    this.wind.hz.setTargetAtTime(240+v*970,now,.05)
    this.road.gain.setTargetAtTime(rolling*(steps?.28:wood?.18:.31),now,.03)
    this.road.hz.setTargetAtTime(brake>.1?1160:steps?650:wood?190:370,now,.025)
    this.rumble.gain.setTargetAtTime(rolling*(steps?.64:wood?.51:.39),now,.025)
    this.rumble.hz.setTargetAtTime((steps?135:wood?95:68)+v*57,now,.02)
    if(!this.room)return
    this.road.pan.setTargetAtTime(pan,now,.05)
    // Las reflexiones entran gradualmente bajo los arcos y entre fachadas.
    this.room.gain.setTargetAtTime(r ? .025+.25*tunnel+.11*clamp(Math.min(s-374,490-s)/14) : 0,now,.08)
    const mix=(layer,gain,hz,rate,balance=pan,fade=.032)=>{
      if(!layer)return
      layer.gain.setTargetAtTime(gain,now,fade)
      if(!gain)return
      layer.hz.setTargetAtTime(hz,now,.046)
      layer.rate.setTargetAtTime(Math.max(.04,rate),now,.034)
      layer.pan.setTargetAtTime(balance,now,.054)
    }
    mix(this.air,air*.69,1700+v*6500,(.72+.57*v)*pitch,-lean*.22,.075)
    const grit=steps?.65:wood?.29:1
    mix(this.tire,rolling*grit*(close?1.36:1.08),2700+v*4700,(.47+.97*v)*pitch)
    mix(this.steps,steps?rolling*.82:0,1250+v*2300,v*1.25*speed)
    mix(this.wood,wood?rolling*.44:0,950+v*1600,v*1.24*speed)
    mix(this.hub,v*(r?.air ? .68 : .12+.4*brake)*(side ? .55 : 1),close?6500:4100,v*1.86*speed,-pan-.09)
    mix(this.rotor,rolling*brake*.205,1000+v*1850,.8+.4*v)
    const dx=s-756.68,pass=Math.tanh(dx/6)
    const tramX=3.06+(s-750)*.195-x
    mix(this.tram,r ? .57/(1+(dx/9)**2) : 0,370-83*v*pass,.88-.14*pass,Math.tanh(tramX/5),.06)
    const crowd=clamp((s-1192)/64)
    mix(this.crowd,crowd*(close?.87:1.08),2400+crowd*7000,pitch,.23*Math.sin(s*.21),.085)
  }
  // Solo se graba la mezcla después del compresor. No hay entrada de micrófono.
  tap(duration){
    const dest=this.ctx.createMediaStreamDestination(),fade=this.ctx.createGain()
    const start=this.ctx.currentTime,end=start+duration
    fade.gain.setValueAtTime(0,start)
    fade.gain.linearRampToValueAtTime(1,start+.045)
    fade.gain.setValueAtTime(1,end-.19)
    fade.gain.linearRampToValueAtTime(0,end-.015)
    this.bus.connect(fade).connect(dest)
    return {track:dest.stream.getAudioTracks()[0],release:()=>this.bus.disconnect(fade)}
  }
  silence(){
    this.drive(null)
    for(const {source,gain} of this.voices){
      const now=this.ctx.currentTime
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(0,now,.006)
      source.stop(now+.03)
    }
    this.voices.clear()
  }
  voice(source,out,t,len,volume,side,attack=.002){
    const a=this.ctx,g=a.createGain(),pan=a.createStereoPanner()
    pan.pan.value=side
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+attack)
    g.gain.exponentialRampToValueAtTime(.00001,t+len)
    out.connect(g).connect(pan).connect(this.volume)
    const voice={source,gain:g.gain}
    this.voices.add(voice)
    source.onended=()=>this.voices.delete(voice)
    if(source.buffer)source.start(t,Math.random()*(source.buffer.duration-len))
    else source.start(t)
    source.stop(t+len)
  }
  hit(hz,duration,strength,side=0,wait=0){
    const a=this.ctx
    if(!a)return
    const n=a.createBufferSource(),filter=a.createBiquadFilter()
    filter.type='bandpass';filter.frequency.value=hz
    n.buffer=this.noise;n.connect(filter)
    this.voice(n,filter,a.currentTime+wait,duration,strength,side)
  }
  note(hz,len,wait=0,volume=.19,side=0,end=hz){
    const a=this.ctx
    if(!a)return
    const n=a.createOscillator(),t=a.currentTime+wait
    n.frequency.setValueAtTime(hz,t)
    if(end!==hz)n.frequency.exponentialRampToValueAtTime(end,t+len*.42)
    this.voice(n,n,t,len,volume,side,.003)
  }
  cue(event,r={},speed=1){
    if(!this.ctx)return
    const pan=clamp(r.lean||0,-1,1)*.45,pitch=Math.sqrt(speed)
    const wood=ridingSurface(r.s||0,r.x)==='wood'
    if(event==='tram'){
      // Dos golpes del badajo, con parciales inarmónicos y colas distintas.
      for(const wait of [0,.235]){
        const side=wait?.17:-.28
        this.hit(3100,.05,.2,side,wait)
        for(const [hz,len,gain] of [[813,1.3,.125],[1214,.86,.056],[1902,.54,.043],[3241,.26,.021]])
          this.note(hz*pitch,len,wait,gain,side,hz*pitch*.991)
      }
    }
    if(event==='slide'||event==='graze'){
      const scrape=event==='graze',side=scrape?Math.sign(r.x)*.71:(r.fall?.side||0)*.52
      // Graze is rail contact. Slide is the second hit, on the ground at fall.hit.
      const plank=wood&&!scrape
      const force=scrape?.23+.32*Math.abs(r.graze.force):.52+.48*clamp((r.v??16)/19.8)
      if(!scrape)this.note((plank?132:109)*pitch,.28,0,.41*force,side,47*pitch)
      this.hit((plank?284:330)*pitch,.28,1.16*force,side)
      this.hit((plank?1170:1950)*pitch,.67,.87*force,side)
      for(let i=0;i<4;i++)this.hit((3300-i*425)*pitch*(plank?.72:1),.19,.49*force*(1-i*.17),side,(.035+i*.048)/speed)
    }
    if(event==='preload'||event==='jump'){
      const jump=event==='jump'
      this.hit(jump?770:330,.27,.55,pan)
      this.hit(jump?1920:830,.12,.23,-pan,.04)
      this.note(jump?92:130,.15,0,.15,pan,jump?137:72)
    }
    if(event==='fall'&&r.fall?.kind==='drop'){
      this.hit(540,.27,.66);this.hit(303,.62,.71)
      return
    }
    if(event==='land'||event==='fall'){
      const crash=event==='fall',force=crash?.55+.45*clamp((r.v??16)/19.8):.19+.78*(r.impact??.75)
      const side=crash?-(r.fall?.side||0)*.58:pan
      // Contacto de las dos ruedas y rebote del cuadro.
      const delay=clamp(1.17/(r.v||16),.042,.105)/speed
      for(const [wait,k] of [[0,force],[delay,.68*force]]){
        this.note((wood?137:109)*pitch,.32,wait,.47*k,side,(crash?38:54)*pitch)
        this.hit(wood?320:218,.23,1.62*k,side,wait)
        this.hit(wood?1080:2160,.16,.82*k,side,wait)
      }
      this.hit(2840,.115,.29*force,-side,delay+.063)
      if(crash){
        this.note(618,.37,.04,.102,side,490)
        this.hit(3680*pitch,.21,.47*force,side,.108/speed)
      }
    }
    if(event==='gate')this.note(880,.29,0,.085)
    if(event==='finish')this.note(880,.36)
  }
}
