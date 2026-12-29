// Pulso shares this graph with its films, the coach, gym, ring and reprises.
// The close transient stays off look-ahead compression so defensive cues
// and contact retain their arrival times. Nothing feeds the output directly.
export function ringMaster(mixer){
  const a=mixer.ctx
  const filter=(type,f,q,g=0)=>{
    const n=a.createBiquadFilter()
    n.type=type
    n.frequency.value=Math.min(.45*a.sampleRate,f)
    n.Q.value=q
    n.gain.value=g
    return n
  }
  function compress(threshold,knee,ratio,attack,release){
    const n=a.createDynamicsCompressor()
    n.threshold.value=threshold;n.knee.value=knee;n.ratio.value=ratio
    n.attack.value=attack;n.release.value=release
    return n
  }
  const bus=(dest,value=1)=>mixer.bus(dest,value)
  // 6 dB of input headroom before the curve. Unity slope to within the
  // gain of the previous mix, a smooth, monotone knee and no hard ceiling
  // at 0 dBFS. The transfer is odd, with exact silence at the centre.
  const safety=a.createWaveShaper()
  const slope=1.084,knee=.32,ceiling=.882,bend=ceiling-slope*knee
  safety.curve=Float32Array.from({length:8193},(_,i)=>{
    const x=(i-4096)/2048,d=Math.abs(x)-knee
    return d<0?slope*x:Math.sign(x)*(slope*knee+bend*Math.tanh(slope*d/bend))
  })
  safety.connect(a.destination)
  const master=bus(bus(safety,.5),0)

  // A separate effects strip avoids compressor pumping between the
  // sub-bass of a fall and the nearby scuff of a glove. The linked music
  // and commentary compressors use compensation after their detectors.
  // Static Butterworth high-pass. With a 24 Hz adjustable biquad at
  // 48 kHz, summing the same room in another order raised the off-side
  // null-test residual. Fixed double-precision coefficients avoid that.
  const k=Math.tan(Math.PI*24/a.sampleRate),s=Math.SQRT2*k
  const low=a.createIIRFilter?a.createIIRFilter([1,-2,1],[1+s+k*k,2*(k*k-1),1-s+k*k]):a.createGain()
  low.connect(filter('peaking',325,.82,-.65)).connect(master)
  const fx=bus(low)
  const musicVCA=bus(master)
  const bed=filter('lowshelf',146,.7,-1.15)
  const scoreDynamics=compress(-17,9,1.75,.031,.21)
  bed.connect(scoreDynamics).connect(bus(musicVCA,.70))
  const music=bus(bed)
  const speak=filter('highpass',69,-3.6)
  const words=compress(-22,14,2.45,.011,.145)
  const voiceLevel=bus(master)
  speak.connect(filter('peaking',268,.79,-1.36))
    .connect(filter('peaking',2670,1.08,1.25))
    .connect(filter('highshelf',7560,.7,-.84))
    .connect(words).connect(bus(voiceLevel,.625))
  let sidechain=false,stands
  function voiceFocus(on){
    if(on===sidechain)return
    sidechain=on
    const ramp=on?.016:.14
    mixer.level(musicVCA,on?.49:1,ramp)
    if(stands)mixer.level(stands,on?.60:1,ramp)
  }
  return {master,fx,music,speak,voiceLevel,voiceFocus,
    crowdBus(out){return stands=bus(out,sidechain?.60:1)}}
}
