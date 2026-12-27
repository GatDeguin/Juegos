import {clamp} from './route.js'
import {coneRecoil} from './stance.js'

// Dimensiones en metros. d crece hacia la nariz. La lija sobre el eje
// delantero es la referencia vertical para el montaje de los trucks.
export const LENGTH=.98, AXLE=.85, TRACK=.224, RADIUS=.0375, FLOOR=-.096
function ease(t){
  const u=clamp(t)
  return u*u*(3-2*u)
}
export function width(d){
  const t=Math.min(d,LENGTH-d)
  // Radio del extremo y pasos de rueda fresados a ambos lados del eje.
  if(t<.075)return .079*Math.sqrt(Math.max(0,1-(1-t/.075)**2))
  if(t<.174)return .079-.007*ease((t-.075)/.067)
  if(t<.254)return .072+.054*ease((t-.174)/.08)
  return .126-.006*ease((t-.254)/.236)
}
export function top(d,x){
  const t=Math.min(d,LENGTH-d)
  const deck=ease((t-.155)/.095)
  const rail=clamp(Math.abs(x)/.126)
  return .012*ease(1-t/.084)-.009*deck+.013*deck*rail**2.25
}

// El conjunto sigue la trayectoria. La inclinación comprime los bujes y
// cambia el ángulo de los ejes en sentidos opuestos. La rueda apoya siempre
// en la calzada, independientemente de la inclinación del tablón.
export function boardPose(r,motion=1){
  const load=r.load??r.steer,slip=r.slide||0
  const course=Math.atan2(r.vx,r.v+1)
  const recoil=coneRecoil(r)
  const lean=r.roll*(1-.31*slip)+recoil*.119
  // Ángulo de cada eje para un radio de giro v²/a con reparto simétrico.
  const steering=Math.atan((AXLE-LENGTH/2)*r.turn/Math.max(16,r.v*r.v))
  const yaw=course*.66+load*slip*.40+recoil*.102
  const angle=r.travel/RADIUS
  const vibration=(.0007+.0015*(r.edge?1:0))*Math.sin(r.s*4.1)*clamp(r.v/20)
  return {lean,steering,yaw,angle,settle:motion*(vibration+r.shake*.003*Math.sin(51*r.t))}
}
