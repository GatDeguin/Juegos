// El pie trasero empuja y frena. Los tiempos están en segundos de carrera,
// compartidos por simulación, sonido y repetición, incluso a media velocidad.
const clamp=x=>Math.max(0,Math.min(1,x))
function ramp(a,b,t){
  const u=clamp((t-a)/(b-a))
  return u*u*(3-2*u)
}
export const pushEnd=1.08
export function pushForce(t){
  return Math.sin(Math.PI*clamp((t-.23)/.41))*(t<.64?1:0)
}
export const brakeForce=pressure=>ramp(.64,1,pressure)

// Lateral recoil for a glancing blow. The fall rig takes over on a crash.
// Read the recorded time and side, also when scrubbing a replay backwards.
export function coneRecoil(r){
  const hit=r.impacts?.get(r.cone-1)
  if(!hit||r.fall)return 0
  const age=r.t-hit.t
  if(age<0||age>=.43)return 0
  return -hit.side*hit.power*Math.sin(age*20)*Math.exp(-7*age)*(1-ramp(.27,.43,age))
}

export function stance(r){
  const t=r.launch??pushEnd,pressure=r.pressure??r.brake
  const stride=ramp(0,.23,t)*(1-ramp(.64,pushEnd,t))
  const sweep=ramp(.23,.64,t)
  const plant=ramp(0,.64,pressure)
  const kick=stride*(1-plant)
  const exposure=plant+kick
  const push=pushForce(t)*(1-plant)
  // La suela queda plana contra el piso durante toda la fase de carga.
  // El pie se recoge por detrás de la cámara cuando vuelve al tablón.
  const across=.047+.192*exposure
  const ahead=.19+plant*.58+kick*(.79-.5*sweep)
  const gap=(1-exposure)*.09+.061*Math.sin(Math.PI*exposure)
  return {across,ahead,gap,exposure,push}
}
