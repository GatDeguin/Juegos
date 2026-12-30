// Canales del traje, el mundo y la consola. Un solo limitador de salida y
// una única ganancia de usuario, incluso durante una transmisión de radio.
export function masterChain(ctx,gain,filter){
  function eq(type,f,q,db){
    const node=filter(type,Math.min(f,ctx.sampleRate*.44),q)
    node.gain.value=db
    return node
  }
  function compressor(threshold,knee,ratio,attack,release){
    const c=ctx.createDynamicsCompressor()
    c.threshold.value=threshold
    c.knee.value=knee;c.ratio.value=ratio;c.attack.value=attack;c.release.value=release
    return c
  }
  function saturate(knee,ceiling){
    const shaper=ctx.createWaveShaper(),table=new Float32Array(4097)
    // Tramo lineal para pasos y señales débiles. Curva continua de
    // pendiente unitaria en la unión, sin cambiar el centro estéreo.
    for(let i=0;i<table.length;i++){
      const v=i/2048-1,x=Math.abs(v)
      table[i]=x<=knee?v:Math.sign(v)*(knee+(ceiling-knee)*Math.tanh((x-knee)/(ceiling-knee)))
    }
    shaper.curve=table
    if(knee<.6)shaper.oversample='2x'
    return shaper
  }
  const master=gain(0,ctx.destination),sum=gain(1),game=gain(1,sum)
  const limiter=compressor(-7.3,5,13,.002,.107)
  sum.connect(eq('highpass',32,-3,0))
    .connect(eq('peaking',277,.89,-1.68))
    .connect(eq('peaking',3350,1.34,-1.05))
    .connect(eq('highshelf',8320,.7,1.25))
    .connect(limiter).connect(saturate(.69,.883)).connect(master)
  // El grave gana armónicos en altavoces chicos. El retorno de las salas
  // no recircula por esta etapa de color.
  const program=gain(1,game)
  const force=gain(.94)
  force.connect(eq('lowshelf',128,.7,1.47)).connect(eq('peaking',685,.89,-1.36))
    .connect(saturate(.51,.92)).connect(program)
  const score=gain(.59)
  score.connect(eq('highpass',41,-2,0)).connect(eq('peaking',1980,.64,-2.4))
    .connect(compressor(-19,10,2.3,.022,.33)).connect(program)
  // Radio del casco. Un retorno corto del auricular aporta distancia sin
  // perder la consonante al reducir la mezcla a un solo parlante.
  const voice=gain(.88)
  const receiver=voice.connect(eq('highpass',164,-2,0)).connect(eq('peaking',427,.8,-1.95))
    .connect(eq('peaking',2250,.97,1.85)).connect(eq('lowpass',6920,-2,0))
    .connect(compressor(-20,11,3.3,.005,.138)).connect(saturate(.49,.84))
  receiver.connect(gain(.694,game))
  const shell=ctx.createDelay(.06)
  shell.delayTime.value=.019
  receiver.connect(shell).connect(eq('bandpass',1140,.93,0)).connect(gain(.071,game))
  const panel=gain(.86)
  panel.connect(eq('highpass',64,-3,0)).connect(eq('peaking',1590,.96,-1.7)).connect(game)
  const ui=gain(.91,sum)
  return {master,program,force,panel,voice,score,game,ui,limiter}
}
