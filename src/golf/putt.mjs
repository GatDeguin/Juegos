// Conserva la calibración de potencia del juego en plano. Da la velocidad
// inicial, que luego se integra sobre la superficie y la pendiente reales.
export function puttLaunch(a,power,path,distance,ground){
 const flat=Math.max(.5,power*Math.max(3.5,distance*1.3))
 const rolling=(ground[a.lie]||ground.green).mr*9.81
 const sliding=a.lie==='green'||a.lie==='fringe'?.22:.35
 const speed=Math.sqrt(flat/(25/49/(2*rolling)+24/49/(2*sliding*9.81)))
 const angle=a.aim+path*.02
 return {vel:[Math.sin(angle)*speed,0,Math.cos(angle)*speed],spin:[0,0,0],roll:true}
}

// La previsión usa el mismo solver del golpe, sin gastar números aleatorios
// de la partida. En pasto irregular se muestra la trayectoria media.
export function puttEstimate(a,power,distance,ground,world,simulate){
 const input=puttLaunch(a,power,0,distance,ground)
 const sim=simulate({...world,rng:()=>.5},a.ball.toArray(),input)
 return sim.total
}
