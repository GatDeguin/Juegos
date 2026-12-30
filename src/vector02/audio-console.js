// El sonido nace en el lado del mando pulsado. Los movimientos de una
// mano o del mouse dentro del mismo control no vuelven a pulsar el relé.
const signatures={
  home:[167,498],archive:[222,590],select:[184,553],settings:[245,730],
  controls:[198,660],pair:[335,833],editor:[278,697],confirm:[138,309],
  pause:[179,350],result:[245,985],play:[108,308]
}
export function consoleSound(ctx,{ui,stems,air,tone,report,volume}){
  let last=-1,screen='home',pressed=-1
  function cue(kind,x=.5){
    if(!volume()||ctx.state==='closed')return
    const t=ctx.currentTime+.002,p=Math.min(.56,Math.max(-.56,(x-.5)*1.31))
    const [low,high]=signatures[screen]||signatures.home
    if(kind==='focus'||kind==='slider'){
      if(t-last<.102||t-pressed<.118)return
      last=t
      const level=kind==='slider'?.028:.021
      air(ui,t,4130,1380,.042,level*2.2,.001,p)
      tone(ui,t,'bell',high*1.78,.064,level,high*1.74,.001,p)
      report('polymer',t,p,level,1.84,3920,ui)
    }else if(kind==='open'){
      const direction=screen==='pause'||screen==='confirm'?-1:1
      air(ui,t,direction>0?570:2230,direction>0?3850:235,.33,.084,.033,-p)
      tone(ui,t+.016,'sub',low,.256,.058,low*.5,.009,p)
      if(screen==='pair'||screen==='result')tone(ui,t+.11,'bell',high,.34,.044,high*.999,.018,p)
    }else{
      if(t-pressed<.058)return
      pressed=t
      const back=kind==='back',toggle=kind==='toggle'
      report('panel',t,p,toggle?.081:.105,back?.87:1.57,5420,ui)
      stems.one(back?'latch':'slide',ui,t,p,.12,toggle?1.56:1.25,7240,.118)
      tone(ui,t+.015,'bell',back?high:low*2,.131,.033,back?high*.91:low*2.01,.006,p)
      if(!toggle)tone(ui,t+.056,'bell',back?low*2:high,.178,.029,back?low*1.91:high,.002,p)
    }
  }
  function page(id){
    if(id===screen)return
    screen=id
    cue('open')
  }
  return {cue,page}
}
