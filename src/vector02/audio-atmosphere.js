// Cantidad de puerto, riel, paso de graves, resonancia industrial y aire.
const places=[
  [.24,.038,7200,56,.91],[.061,.293,11100,72,1.19],[.016,.238,1930,61,.91],
  [0,.178,1170,71,.76],[.179,.023,6760,59,1.03],[.026,0,789,51,.64],
  [.206,0,8300,57,.81],[0,.026,1580,74,.97],[0,0,740,68,.89],
  [0,0,600,45,1.2],[0,0,441,55,.39]
]
const rooms={
  home:[.40,.156,0,11800],select:[.33,.023,.132,4020],archive:[.32,.017,0,3510],
  controls:[.25,.038,.012,4870],pair:[.22,0,0,3170],editor:[.32,0,.071,6350],
  settings:[.27,0,.008,7510],confirm:[.21,.049,0,2430],result:[.42,.064,0,15670],
  pause:[.128,.022,0,1320]
}
export function atmosphere(ctx,{ambient,ui,stems,filter,gain,glide,tone,air,random}){
  let dead=false,mission=10,page=null,loaded=false,take=0,detailAt=0,rolling=0,roof=false,phase=''
  const loops=[],airspace=filter('lowpass',10200,-4),glass=filter('lowpass',14500,-3)
  airspace.connect(ambient);glass.connect(ui)
  function loop(key,bus,offset,rate){
    const volume=gain(0,bus)
    loops.push(()=>{
      if(!stems.bank[key])return
      const src=ctx.createBufferSource()
      src.buffer=stems.bank[key];src.loop=true;src.playbackRate.value=rate
      src.connect(volume);src.start(ctx.currentTime,offset)
      return src
    })
    return volume.gain
  }
  const pier=loop('pier',airspace,1.2,.966),rail=loop('rail',airspace,3.76,1.01)
  const title=loop('overture',glass,0,1),port=loop('pier',glass,.21,1),yard=loop('rail',glass,1.04,.887)
  const active=[]
  function backdrop(id){
    page=id
    if(!loaded)return
    const [song,rain,line,cutoff]=rooms[id]||[0,0,0,13000]
    const t=ctx.currentTime,d=id==='play'?.22:.46
    glide(glass.frequency,cutoff,t,d)
    glide(title,song,t,d);glide(port,rain,t,d);glide(yard,line,t,d)
  }
  function place(m,g){
    const upper=m===6&&g?.file?.route===2
    const state=g?.phase==='task'?'still':'moving'
    if(mission===m&&roof===upper&&phase===state)return
    mission=m;roof=upper;phase=state
    const [wet,track,hz]=places[m],t=ctx.currentTime
    glide(pier,roof?.044:wet,t,.55)
    glide(rail,track*(state==='still'?.73:1),t,.73)
    glide(airspace.frequency,roof?3600:hz,t,.46)
  }
  // El tren se oye desde ambos lados, con golpes alternos de los bogies.
  // En comisaría y en la base se oye el ciclo de motores y ventilación.
  function update(t){
    if(t<detailAt)return
    const [,,,rpm,power]=places[mission]
    const x=(take++%2?1:-1)*(.34+random()*.42)
    const period=1.54+1.71*random(),moving=mission>0&&mission<4
    const v=.046*power*(phase==='still'?.71:1)
    if(moving){
      const pitch=rpm*(.96+.12*random())
      for(const d of [0,.104,.535,.638]){
        tone(ambient,t+d,'sine',pitch*1.64,.228,v,pitch*.77,.003,x)
        air(ambient,t+d+.009,1410,225,.13,v*1.65,.004,x*.67)
      }
      if(++rolling%3===0){
        air(ambient,t+.26,2850,1460,.88,.036,.17,-x)
        tone(ambient,t+.3,'bell',1610,.75,.006,1265,.13,-x)
      }
      detailAt=t+.956+random()*.078
    }else{
      const harbor=(mission===0||mission===4||mission===6)&&!roof
      const fundamental=rpm*(.97+.053*random())
      tone(ambient,t,'sine',fundamental,period*1.35,v*.59,fundamental*.985,.37,x*.42)
      tone(ambient,t+.059,'sub',fundamental*2.01,period,v*.18,fundamental*2.05,.26,-x)
      air(ambient,t+.16,harbor?1180:530,harbor?440:1640,period,.083*power,.49,x)
      if(harbor&&take%4===1){
        for(const f of [108,162.9,216.3])tone(ambient,t+.24,'reed',f,2.6,.0085,f*.984,.63,-x)
      }else if(!harbor&&take%3===2){
        air(ambient,t+.37,4920,790,.47,.058,.067,-x)
        tone(ambient,t+.44,'sine',370,.26,.021,291,.025,x)
      }
      detailAt=t+period*.92
    }
  }
  const ready=stems.ready.then(()=>{
    if(dead)return
    for(const start of loops){const source=start();if(source)active.push(source)}
    loaded=true;backdrop(page)
  })
  return {ready,backdrop,place,update,dispose(){
    dead=true
    for(const s of active){s.stop();s.disconnect()}
    airspace.disconnect();glass.disconnect()
  }}
}
