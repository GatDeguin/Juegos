// Filtered gusts, granular edge, low contact and a short canyon reflection.
export function sound(){
 let a,out,wind,slide,metal,echo,pan,grain,rumble
 function loop(kind,q,grainy=false){
  const source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
  const n=a.sampleRate*3,b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0)
  // Grains of different duration are spaced in the buffer. Playback
  // speed changes with the distance travelled, never the rendering rate.
  let grit=0,pressure=0
  const decay=Math.exp(-1/(.008*a.sampleRate)),attack=1-Math.exp(-1/(.0025*a.sampleRate))
  for(let i=0;i<n;i++){
   const noise=Math.random()*2-1
   if(grainy){
    grit=Math.abs(noise)>1-102/a.sampleRate?1:grit*decay
    pressure+=(grit-pressure)*attack
   }
   x[i]=noise*(grainy?.56+pressure*.84:1)
  }
  source.buffer=b;source.loop=true;filter.type=kind;filter.Q.value=q;gain.gain.value=0
  source.connect(filter).connect(gain).connect(kind==='lowpass'?out:pan);source.start()
  return [filter.frequency,gain.gain,source.playbackRate]
 }
 function init(enabled){
  if(!window.AudioContext)return
  if(!a){
   a=new AudioContext()
   out=a.createGain();out.gain.value=enabled?.56:0;out.connect(a.destination);pan=a.createStereoPanner();pan.connect(out)
   const delay=a.createDelay();delay.delayTime.value=.197;echo=a.createGain();echo.gain.value=.05
   const stone=a.createBiquadFilter()
   stone.type='lowpass';stone.frequency.value=3100
   pan.connect(delay).connect(stone).connect(echo).connect(out);echo.connect(delay)
   grain=a.createBuffer(1,Math.ceil(a.sampleRate*.45),a.sampleRate)
   const samples=grain.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(.57+.43*Math.sin(i*.003)**2)
   wind=loop('lowpass',.54);slide=loop('bandpass',1.04,true);metal=loop('bandpass',7);rumble=loop('bandpass',1.9)
  }
  a.resume().catch(()=>{});out.gain.setTargetAtTime(enabled?.56:0,a.currentTime,.02)
 }
 function contact(hz,end,level,duration,delay=0,q=1){
  const t=a.currentTime+delay,src=a.createBufferSource(),filter=a.createBiquadFilter(),env=a.createGain()
  src.buffer=grain;filter.type='bandpass';filter.Q.value=q
  filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration)
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.005)
  env.gain.exponentialRampToValueAtTime(.0001,t+duration)
  src.connect(filter).connect(env).connect(pan)
  src.start(t);src.stop(t+duration+.01)
 }
 function ping(code,impact=4.5){
  if(!a)return
  if(code==='jump'){contact(1900,4200,.68,.21);contact(590,145,.8,.14,.02);return}
  if(code==='rail'){contact(3560,1190,.79,.18,0,8);contact(1120,910,1.06,.3,.011,12);return}
  if(code==='land'||code==='fall'||code==='hit'){
   // Vertical closing speed relative to the landing slope, in m/s.
   const weight=Math.min(1,Math.max(0,impact/8)),k=.38+.75*weight
   contact(258,65,2.36*k,.32,0,.69)
   contact(134,62,1.49*k,.26,.009,.96)
   contact(3040,750,.67*k,.3,.012,.83)
   contact(1540,350,.63*k,.26,.065)
   contact(4730,1840,.26*k,.09,.032,1.2)
   if(code==='land')return
  }
  const notes=({start:[220,330,440,660],gate:[658,986],hit:[85,59],fall:[155,115,72],end:[294,370,440,587,740,880],miss:[160],tick:[492],go:[987]})[code]||[498]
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
  if(!s){for(const p of [wind,slide,metal,rumble])set(p[1],0);return}
  set(pan.pan,s.lean*.58);set(echo.gain,.05+w.ice*.49)
  const v=s.v/23
  set(wind[0],180+v*480+120*Math.sin(s.t*1.83))
  set(wind[1],(.061+.414*v+w.storm*.41)*(1-w.ice*.69))
  set(slide[2],.44+.62*v+.22*s.brake)
  set(slide[0],820+v*833+s.edge*877+w.ice*900)
  set(slide[1],s.airTime||s.rail?0:(.087+s.edge*.33+s.land*.38)*v*(.88+.12*Math.sin(s.d*3)))
  const contact=s.airTime||s.rail?0:v*(.12+.42*s.edge+.92*s.land)
  set(rumble[0],126+v*64+37*Math.sin(s.d*.83))
  set(rumble[1],contact*(1-.61*w.ice))
  set(metal[0],790+Math.sin(s.d*4)*52+v*145)
  set(metal[1],s.rail?.76+.17*Math.sin(s.d*6.28):0)
 }
 return {init,ping,play}
}
