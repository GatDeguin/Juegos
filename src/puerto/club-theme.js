// The club's original 16-bar instrumental. Use the same compressor,
// speech duck and user gain as the clock-driven fight score.
export function clubTheme(mixer,encoded){
  const ctx=mixer.ctx,low=ctx.createBiquadFilter()
  const level=mixer.bus(mixer.duck,0)
  low.type='lowpass'
  low.Q.value=.44
  low.frequency.value=14800
  low.connect(level)
  let mode,source,closed=false,pending=true
  function cue(next){
    mode=next
    if(!source||closed)return
    const mute=mode==='pause'||mode==='fight'
    mixer.level(level,mute?0:mode==='gym'?.48:mode==='end'?.56:mode==='film'?.77:.87,
      mode==='pause'?.017:mute?.052:.13)
    low.frequency.setTargetAtTime(mode==='gym'?4050:mode==='film'?6800:15800,ctx.currentTime,.17)
  }
  const ready=Promise.resolve().then(()=>{
    const bytes=Uint8Array.from(atob(encoded),s=>s.charCodeAt(0))
    return ctx.decodeAudioData(bytes.buffer)
  }).then(track=>{
    if(closed||ctx.state==='closed')return false
    source=ctx.createBufferSource()
    source.buffer=track
    source.loop=true
    source.loopEnd=track.duration
    source.connect(low)
    source.start()
    cue(mode)
    if(mode!=='fight')mixer.level(mixer.score,0,.14)
    return true
  }).catch(()=>{
    // WebViews without Ogg support keep the original live arrangement.
    source=null
    return false
  }).finally(()=>{pending=false})
  return {cue,ready,get pending(){return pending},get playing(){return !!source&&!closed&&mode!=='fight'},
    stop(){closed=true;source?.stop();source?.disconnect();low.disconnect();level.disconnect()}}
}
