// Filtered gusts, granular edge, low contact and a short canyon reflection.
export function sound(){
 let a,out,wind,slide,metal,echo,pan
 function loop(kind,q){
  const source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
  const n=a.sampleRate*3,b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0)
  for(let i=0;i<n;i++)x[i]=Math.random()*2-1
  source.buffer=b;source.loop=true;filter.type=kind;filter.Q.value=q;gain.gain.value=0
  source.connect(filter).connect(gain).connect(pan);source.start()
  return [filter.frequency,gain.gain]
 }
 function init(enabled){
  if(!window.AudioContext)return
  if(!a){
   a=new AudioContext()
   out=a.createGain();out.connect(a.destination);pan=a.createStereoPanner();pan.connect(out)
   const delay=a.createDelay();delay.delayTime.value=.197;echo=a.createGain();echo.gain.value=.05
   pan.connect(delay).connect(echo).connect(out);echo.connect(delay)
   wind=loop('lowpass',.54);slide=loop('bandpass',1.27);metal=loop('bandpass',5)
  }
  a.resume().catch(()=>{});out.gain.setTargetAtTime(enabled?.56:0,a.currentTime,.02)
 }
 function ping(code){
  if(!a)return
  const notes=({start:[220,330,440,660],gate:[658,986],jump:[215,430],land:[100,62],hit:[85,59],fall:[155,115,72],end:[294,370,440,587,740,880],miss:[160],rail:[364],tick:[492],go:[987]})[code]||[498]
  notes.forEach((v,i)=>{
   const t=a.currentTime+i*(code==='end'?.133:.062),o=a.createOscillator(),g=a.createGain()
   o.type=v<200?'triangle':'sine';o.frequency.value=v
   o.frequency.exponentialRampToValueAtTime(v*(v<200?.44:1.008),t+.17)
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v<200?.42:.105,t+.009)
   g.gain.exponentialRampToValueAtTime(.0001,t+.35)
   o.connect(g).connect(pan);o.start(t);o.stop(t+.36)
  })
 }
 function play(s,w){
  if(!a)return
  const t=a.currentTime
  const set=(param,x)=>param.setTargetAtTime(x,t,.075)
  if(!s){for(const p of [wind,slide,metal])set(p[1],0);return}
  set(pan.pan,s.lean*.46);set(echo.gain,.05+w.ice*.49)
  const v=s.v/23
  set(wind[0],180+v*480+120*Math.sin(s.t*1.83))
  set(wind[1],(.12+.78*v+w.storm*.46)*(1-w.ice*.69))
  set(slide[0],820+v*833+s.edge*877+w.ice*900)
  set(slide[1],s.airTime||s.rail?0:(.075+s.edge*.35+s.land*.6)*v*(.9+.1*Math.sin(s.d*3)))
  set(metal[0],677+Math.sin(s.t*12)*68);set(metal[1],s.rail?.62:0)
 }
 return {init,ping,play}
}
