// Rutina optativa. El avance se mide en muestras consecutivas del detector.
export function lesson(){
  const exercises=[
    ['Mové la cabeza a la izquierda',p=>p.x<-.4],
    ['Movela a la derecha',p=>p.x>.4],
    ['Acercate para galopar',p=>p.fast],
    ['Alejate para ir al paso',p=>p.slow],
    ['Bajá la cabeza como ante una rama',p=>p.down]
  ]
  let stage=0,settle=false,held=0,last=null
  const neutral=p=>Math.abs(p.x)<.085&&!p.down&&!p.fast&&!p.slow
  function follow(p,t){
    if(!p){held=0;last=null;return}
    if(stage===exercises.length)return
    const match=settle?neutral(p):exercises[stage][1](p)
    held=match?held+(last===null?0:Math.min(110,t-last)):0
    last=t
    if(held>=(settle?250:360)){
      if(settle)stage++
      settle=!settle;held=0
    }
  }
  return {follow,read:()=>({stage,settle,text:stage===5?'5 de 5 · Listo para cabalgar':settle?'Gesto reconocido · Volvé al centro':
    (stage+1)+' de 5 · '+exercises[stage][0],progress:stage===5?1:(stage+(settle?.76:0)+held/(settle?1050:480))/5})}
}
