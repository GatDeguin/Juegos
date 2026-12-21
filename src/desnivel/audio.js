import {stairs} from './race.mjs'
export class RideAudio{
  enable(){
    if(!this.ctx){
      const a=this.ctx=new AudioContext()
      const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
      const vals=noise.getChannelData(0)
      for(let i=0;i<vals.length;i++)vals[i]=Math.random()*2-1
      this.volume=a.createGain();this.volume.gain.value=.32;this.volume.connect(a.destination)
      this.wind=this.layer(noise,440)
      this.road=this.layer(noise,150)
    }
    this.ctx.resume().catch(()=>{})
  }
  layer(buffer,hz){
    const a=this.ctx,n=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
    gain.gain.value=0;filter.type='lowpass';filter.frequency.value=hz
    n.buffer=buffer;n.loop=true;n.connect(filter).connect(gain).connect(this.volume);n.start()
    return {gain:gain.gain,hz:filter.frequency}
  }
  drive(r){
    if(!this.ctx)return
    const now=this.ctx.currentTime,v=r?r.v/20:0
    this.wind.gain.setTargetAtTime(v*.41,now,.06)
    this.wind.hz.setTargetAtTime(240+v*1250,now,.04)
    this.road.gain.setTargetAtTime(r&&!r.air?v*(stairs(r.s)?.96:.5)*(.75+.25*Math.sin(13*r.s)):0,now,.03)
    this.road.hz.setTargetAtTime(r?.brake>.1?3100:210,now,.025)
  }
  note(hz,len,wait=0,volume=.36){
    const a=this.ctx
    if(!a||a.state==='suspended')return
    const n=a.createOscillator(),g=a.createGain(),t=a.currentTime+wait
    n.frequency.value=hz;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+len)
    n.connect(g).connect(this.volume);n.start(t);n.stop(t+len)
  }
  cue(event){
    if(event==='preload'){this.note(121,.17,0,.4);this.note(190,.11,.043,.12)}
    if(event==='land'||event==='fall')this.note(event==='land'?83:49,.43,0,1)
    if(event==='gate'||event==='finish'||event==='tram')this.note(880,.36)
    if(event==='tram')this.note(880,.47,.15)
    if(event==='jump')this.note(295,.24,0,.12)
    if(event==='finish')[988,1175,1480].forEach((f,i)=>this.note(f,.72,.13*(i+1)))
  }
}
