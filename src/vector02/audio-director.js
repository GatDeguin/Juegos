// El compás corre entre sectores, sin reiniciar la entrada de las cuerdas.
// El plano de la vía y el del núcleo comparten frases de 16 compases.
// En el precinto y las entregas vuelve el motivo de la portada.
export function director(ctx,{stems,filter,gain,glide,duck}){
  const bed=filter('lowpass',7800,-2)
  bed.connect(duck)
  const strings=gain(0,bed),core=gain(0,bed),motive=gain(0,bed)
  const voices=[]
  let latest,loaded=false,closed=false,page='',next=0,former='',suspended=false
  let mission=-1
  function route(t,m,d,g,force=false){
    latest=[m,d,g]
    if(!loaded||m<0||closed)return
    if(t<next&&mission===m&&!force)return
    next=t+.145;mission=m
    const phase=g?.phase||'fight',boss=g?.units?.some(u=>u.kind==='boss'&&u.hp>0)
    const duty=phase==='task'||phase==='clear'||m===5
    const target=page==='result'||m===10?'end':duty&&m!==9?'quiet':
      boss||m===9||m===7||m===6&&g?.sector?.s===2?'siege':m===8&&phase==='fight'?'siege':'patrol'
    const change=target!==former||force
    if(change){
      former=target
      const fade=force?.28:target==='end'?.39:1.21
      for(const [bus,v] of [[strings,target==='patrol'?.405:0],[core,target==='siege'?.418:0],[motive,target==='quiet'?.311:0]])
        glide(bus.gain,v,t,fade)
    }
    const hz=phase==='travel'||phase==='clear'?3860:phase==='task'?6240:9400+4900*d
    bed.frequency.setTargetAtTime(hz,t,.24)
    // Con el cuerpo recogido en cobertura se cierran los agudos del mundo.
    // La partitura conserva su estéreo e indica que el peligro sigue activo.
    bed.Q.setTargetAtTime(-2+1.8*d,t,.27)
  }
  function pause(on){
    if(suspended===on)return
    suspended=on
    const t=ctx.currentTime
    for(const v of voices){
      v.playbackRate.cancelScheduledValues(t)
      v.playbackRate.setValueAtTime(on?0:1,t+(on?.032:0))
    }
  }
  const ready=stems.ready.then(()=>{
    if(closed||!stems.bank.patrol||!stems.bank.core)return
    const t=ctx.currentTime+.005
    for(const [name,out] of [['patrol',strings],['core',core],['overture',motive]]){
      if(!stems.bank[name])continue
      const src=ctx.createBufferSource()
      src.buffer=stems.bank[name];src.loop=true
      src.playbackRate.value=suspended?0:1
      src.connect(out);src.start(t)
      voices.push(src)
    }
    loaded=true
    if(latest)route(t,...latest,true)
  })
  return {ready,get live(){return loaded},pause,
    page(id){
      page=id
      if(id==='home'){
        latest=null;mission=-1;former='';next=0
        for(const bus of [strings,core,motive])glide(bus.gain,0,ctx.currentTime,.053)
      }else if(latest)route(ctx.currentTime,...latest,true)
    },
    update(m,d,g){route(ctx.currentTime,m,d,g)},
    dispose(){closed=true;latest=null;for(const v of voices){v.stop();v.disconnect()}bed.disconnect()}
  }
}
